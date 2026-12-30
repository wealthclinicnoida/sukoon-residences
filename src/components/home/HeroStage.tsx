"use client";

import {
  motion,
  useMotionValueEvent,
  useScroll,
  useTransform,
} from "framer-motion";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { easeArchitectural } from "@/lib/tokens";
import { cx } from "@/lib/cx";

/** Serializable art direction for one lighting mood (computed on the server from data/tours.ts). */
export interface HeroMood {
  id: string;
  label: string;
  caption: string;
  zenith: string;
  horizon: string;
  /** 0–1 strength of the soft-light tint laid over the plate. */
  tint: number;
  /** 0–1 strength of the navy shade (night only). */
  shade: number;
  sun: { color: string; x: number; y: number; strength: number };
  /** 0–1 mist opacity. */
  mist: number;
  kelvinHex: string;
  stars: boolean;
}

interface HeroStageProps {
  moods: HeroMood[];
  defaultMood: string;
  stars: { x: number; y: number; s: number }[];
  /** The ArchitecturalPlate (server-rendered). */
  plate: ReactNode;
  /** Location chip and headline (server-rendered). */
  heading: ReactNode;
  /** Intro copy and CTAs (server-rendered). */
  body: ReactNode;
  /** Left edge of the dock: location and configuration. */
  dockLine: string;
}

/**
 * Hero stage: the plate, a light per-mood grade crossfaded by opacity, a drifting mist
 * canvas, a gentle pointer parallax and a scroll-linked exit (Framer Motion useScroll on
 * the section, whose ref is always attached): the plate drifts slower and settles a little
 * larger, the headline lifts away faster than the copy below it, and the mood switcher
 * glides out. Everything visual here is progressive: the server HTML already contains
 * the plate, the headline and the default grade, all at rest.
 *
 * The moods auto-cycle every 6 s behind a hairline progress bar in the bottom dock, and
 * stop for good the moment the visitor picks a mood, hovers or focuses the switcher, or
 * scrolls the hero away. Nothing cycles, drifts or parallaxes under reduced motion. The animation loop
 * runs only while the hero is on screen and the tab is visible, and stops in effect
 * cleanup (so <Activity> hiding pauses it).
 */
export function HeroStage({
  moods,
  defaultMood,
  stars,
  plate,
  heading,
  body,
  dockLine,
}: HeroStageProps) {
  const [moodId, setMoodId] = useState(defaultMood);
  const [auto, setAuto] = useState(true);
  const [cycles, setCycles] = useState(0);
  const reduced = usePrefersReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const plateRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mood = moods.find((m) => m.id === moodId) ?? moods[0];

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });
  const plateY = useTransform(scrollYProgress, [0, 1], ["0%", "16%"]);
  const plateScale = useTransform(scrollYProgress, [0, 1], [1, 1.06]);
  const headY = useTransform(scrollYProgress, [0, 0.7], [0, -120]);
  const headOpacity = useTransform(scrollYProgress, [0, 0.55], [1, 0]);
  const bodyY = useTransform(scrollYProgress, [0, 0.7], [0, -36]);
  const bodyOpacity = useTransform(scrollYProgress, [0, 0.42], [1, 0]);
  const bodyVisibility = useTransform(scrollYProgress, (v) =>
    v > 0.42 ? "hidden" : "visible",
  );
  const switchY = useTransform(scrollYProgress, [0, 0.36], [0, 36]);
  const switchOpacity = useTransform(scrollYProgress, [0, 0.3], [1, 0]);
  const switchVisibility = useTransform(scrollYProgress, (v) =>
    v > 0.3 ? "hidden" : "visible",
  );

  // Scrolling the hero away also ends the auto-cycle for good.
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    if (v > 0.12 && auto) setAuto(false);
  });

  // After the first intro has played, later mounts (and <Activity> re-shows) skip the entrance
  // delay and the preloader's hand-off zoom.
  useLayoutEffect(() => {
    if (document.documentElement.dataset.intro === "done") {
      sectionRef.current?.style.setProperty("--intro-delay", "0s");
      sectionRef.current?.setAttribute("data-intro-rest", "");
    }
  }, []);

  // Auto-cycle stops for good once the hero leaves the viewport.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section || !auto) return;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) setAuto(false);
    });
    io.observe(section);
    return () => io.disconnect();
  }, [auto]);

  useEffect(() => {
    const section = sectionRef.current;
    const layer = plateRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!section || !layer || !canvas || !ctx) return;

    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const finePointer = window.matchMedia(
      "(hover: hover) and (pointer: fine)",
    ).matches;

    // Mist bands: wide soft ellipses drifting at different speeds. Drawn at a third of the
    // display size and upscaled, which keeps them soft without a CSS blur on a live layer.
    const bands = Array.from({ length: 7 }, (_, i) => ({
      y: 0.42 + i * 0.075,
      h: 0.08 + (i % 3) * 0.035,
      w: 0.55 + ((i * 37) % 30) / 100,
      speed: 0.006 + (i % 4) * 0.0035,
      phase: (i * 0.37) % 1,
      alpha: 0.16 + (i % 3) * 0.07,
    }));

    let width = 0;
    let height = 0;
    const resize = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 1.5) * 0.34;
      width = Math.max(1, Math.round(section.clientWidth * scale));
      height = Math.max(1, Math.round(section.clientHeight * scale));
      canvas.width = width;
      canvas.height = height;
    };

    const drawMist = (t: number) => {
      ctx.clearRect(0, 0, width, height);
      for (const b of bands) {
        const span = width * (1 + b.w);
        const cx0 = ((b.phase + t * b.speed) % 1) * span - width * b.w * 0.5;
        const cy = height * b.y;
        const rx = width * b.w * 0.5;
        const ry = height * b.h;
        ctx.save();
        ctx.translate(cx0, cy);
        ctx.scale(rx, ry);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, `rgba(244, 241, 234, ${b.alpha})`);
        g.addColorStop(
          0.55,
          `rgba(244, 241, 234, ${(b.alpha * 0.45).toFixed(3)})`,
        );
        g.addColorStop(1, "rgba(244, 241, 234, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    resize();
    drawMist(0);
    const ro = new ResizeObserver(() => {
      resize();
      drawMist(performance.now() / 1000);
    });
    ro.observe(section);

    if (reduce) {
      return () => ro.disconnect();
    }

    // Pointer target, eased toward each frame (the scroll drift is Framer's, on the wrapper).
    const target = { x: 0, y: 0 };
    const current = { x: 0, y: 0 };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = section.getBoundingClientRect();
      target.x = ((e.clientX - r.left) / r.width - 0.5) * -18;
      target.y = ((e.clientY - r.top) / r.height - 0.5) * -10;
    };
    if (finePointer)
      section.addEventListener("pointermove", onPointer, { passive: true });

    let raf = 0;
    let inView = true;
    const frame = (now: number) => {
      raf = 0;
      if (!inView || document.hidden) return;
      current.x += (target.x - current.x) * 0.06;
      current.y += (target.y - current.y) * 0.06;
      layer.style.transform = `translate3d(${current.x.toFixed(2)}px, ${current.y.toFixed(2)}px, 0) scale(1.08)`;
      drawMist(now / 1000);
      raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (!raf && inView && !document.hidden)
        raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView) start();
      else stop();
    });
    io.observe(section);
    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVisibility);
    start();

    return () => {
      stop();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      section.removeEventListener("pointermove", onPointer);
    };
  }, []);

  const choose = (id: string) => {
    setAuto(false);
    setMoodId(id);
  };
  const advance = () => {
    const i = moods.findIndex((m) => m.id === moodId);
    setMoodId(moods[(i + 1) % moods.length].id);
    setCycles((c) => c + 1);
  };

  return (
    <section
      ref={sectionRef}
      id="hero"
      data-tone="navy"
      aria-labelledby="hero-title"
      className="relative isolate h-svh min-h-[40rem] overflow-hidden"
    >
      {/* Settles 1.07 → 1 as the preloader's velvet parts (globals.css, "Hero hand-off"). */}
      <div className="hero-intro-zoom absolute inset-0">
      <motion.div
        className="absolute inset-0"
        style={reduced ? undefined : { y: plateY, scale: plateScale }}
      >
        <div
          ref={plateRef}
          className="absolute -inset-[4%] will-change-transform"
          style={{ transform: "scale(1.08)" }}
        >
          <div className="hero-kenburns absolute inset-0">{plate}</div>

          {/* Light per-mood grades, crossfaded: a soft-light tint, a navy shade at night only, the sun's bloom. */}
          {moods.map((m) => (
            <div
              key={m.id}
              aria-hidden="true"
              className="absolute inset-0 mix-blend-soft-light transition-opacity duration-[1600ms] ease-architectural"
              style={{
                background: `linear-gradient(180deg, ${m.zenith} 0%, ${m.horizon} 70%)`,
                opacity: m.id === mood.id ? m.tint : 0,
              }}
            />
          ))}
          {moods
            .filter((m) => m.shade > 0)
            .map((m) => (
              <div
                key={`${m.id}-shade`}
                aria-hidden="true"
                className="absolute inset-0 transition-opacity duration-[1600ms] ease-architectural"
                style={{
                  background: `linear-gradient(180deg, ${m.zenith} 0%, transparent 85%)`,
                  opacity: m.id === mood.id ? m.shade : 0,
                }}
              />
            ))}
          {moods.map((m) => (
            <div
              key={`${m.id}-sun`}
              aria-hidden="true"
              className="absolute inset-0 mix-blend-screen transition-opacity duration-[1600ms] ease-architectural"
              style={{
                background: `radial-gradient(ellipse 34% 26% at ${m.sun.x * 100}% ${m.sun.y * 100}%, ${m.sun.color}, transparent 70%)`,
                opacity: m.id === mood.id ? m.sun.strength : 0,
              }}
            />
          ))}
          <div
            aria-hidden="true"
            className={cx(
              "absolute inset-0 transition-opacity duration-[1600ms] ease-architectural",
              mood.stars ? "opacity-100" : "opacity-0",
            )}
          >
            {stars.map((s, i) => (
              <span
                key={i}
                className="absolute h-px w-px bg-alabaster"
                style={{
                  left: `${s.x}%`,
                  top: `${s.y}%`,
                  opacity: Math.min(1, s.s / 2),
                }}
              />
            ))}
          </div>
        </div>
      </motion.div>
      </div>

      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-[1600ms] ease-architectural"
        style={{ opacity: mood.mist }}
      />

      {/* A faint veil under the header, and a bottom-only scrim for the headline. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-linear-to-b from-navy-deep/45 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[64%] bg-linear-to-t from-navy-deep/88 via-navy-deep/35 to-transparent"
      />

      <div className="relative z-10 mx-auto flex h-full max-w-[1600px] flex-col justify-end px-5 pb-32 md:px-10 md:pb-28">
        <motion.div
          style={reduced ? undefined : { y: headY, opacity: headOpacity }}
        >
          {heading}
        </motion.div>
        <motion.div
          style={
            reduced
              ? undefined
              : { y: bodyY, opacity: bodyOpacity, visibility: bodyVisibility }
          }
        >
          {body}
        </motion.div>
      </div>

      {/* The dock: a whisper-thin hairline band, edge to edge. */}
      <div
        className="intro-rise absolute inset-x-0 bottom-0 z-20"
        style={{ "--d": "760ms" } as CSSProperties}
      >
        <motion.div
          className="border-t border-alabaster/15 bg-navy-deep/30 backdrop-blur-[6px]"
          style={
            reduced
              ? undefined
              : {
                  y: switchY,
                  opacity: switchOpacity,
                  visibility: switchVisibility,
                }
          }
        >
          <div className="mx-auto flex max-w-[1600px] items-stretch justify-between gap-6 md:px-10">
            <p className="spec flex items-center gap-3 py-4 text-[10px] uppercase tracking-[0.26em] text-alabaster/80 max-md:hidden">
              <span aria-hidden="true" className="size-1.5 bg-bronze" />
              {dockLine}
            </p>
            <MoodSwitcher
              moods={moods}
              active={mood.id}
              onSelect={choose}
              onEngage={() => setAuto(false)}
              cycling={auto && !reduced}
              firstCycle={cycles === 0}
              onCycleEnd={advance}
            />
          </div>
        </motion.div>
      </div>
    </section>
  );
}

interface MoodSwitcherProps {
  moods: HeroMood[];
  active: string;
  onSelect: (id: string) => void;
  /** Hover or focus inside the switcher: the visitor is choosing, so cycling stops. */
  onEngage: () => void;
  cycling: boolean;
  firstCycle: boolean;
  onCycleEnd: () => void;
}

function MoodSwitcher({
  moods,
  active,
  onSelect,
  onEngage,
  cycling,
  firstCycle,
  onCycleEnd,
}: MoodSwitcherProps) {
  // The first cycle waits for the preloader and the headline's entrance.
  const delay = {
    "--mood-delay": firstCycle ? "calc(var(--intro-delay) + 1.8s)" : "0s",
  } as CSSProperties;
  return (
    <div
      role="group"
      aria-label="Lighting mood"
      onPointerEnter={onEngage}
      onFocusCapture={onEngage}
      className="grid w-full grid-cols-4 md:flex md:w-auto"
    >
      {moods.map((m) => {
        const on = m.id === active;
        return (
          <button
            key={m.id}
            type="button"
            aria-pressed={on}
            onClick={() => onSelect(m.id)}
            className={cx(
              "group relative flex items-center justify-center gap-2.5 px-2 py-4 text-left transition-colors duration-500 ease-architectural md:justify-start md:px-5 md:not-first:border-l md:not-first:border-alabaster/10",
              on ? "text-alabaster" : "text-alabaster/60 hover:text-alabaster",
            )}
          >
            {on && (
              <motion.span
                layoutId="hero-mood-indicator"
                aria-hidden="true"
                className="absolute inset-x-0 -top-px h-[2px] bg-bronze"
                transition={{ duration: 0.7, ease: easeArchitectural }}
              />
            )}
            {on && cycling && (
              <span
                aria-hidden="true"
                className="mood-progress absolute inset-x-0 bottom-0 h-px bg-alabaster/55"
                style={delay}
                onAnimationEnd={onCycleEnd}
              />
            )}
            <span
              aria-hidden="true"
              className={cx(
                "size-1.5 shrink-0 transition-transform duration-500 max-sm:hidden",
                on ? "scale-100" : "scale-50",
              )}
              style={{ backgroundColor: m.kelvinHex }}
            />
            <span className="min-w-0">
              <span className="block text-center text-[10px] leading-tight font-medium uppercase tracking-[0.16em] md:text-left md:tracking-[0.2em] md:whitespace-nowrap">
                {m.label}
              </span>
              <span className="spec mt-1 hidden text-[10px] whitespace-nowrap text-stone-muted xl:block">
                {m.caption}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
