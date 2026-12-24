"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cx } from "@/lib/cx";

/** Serializable art direction for one lighting mood (computed on the server from data/tours.ts). */
export interface HeroMood {
  id: string;
  label: string;
  caption: string;
  zenith: string;
  horizon: string;
  /** 0–1 strength of the colour grade laid over the plate. */
  grade: number;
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
  /** Headline, copy and CTAs (server-rendered). */
  children: ReactNode;
}

/**
 * Hero stage: the plate, a per-mood colour grade crossfaded by opacity, a drifting mist
 * canvas and a gentle pointer / scroll parallax. Everything visual here is progressive:
 * the server HTML already contains the plate, the headline and the default grade.
 *
 * The animation loop runs only while the hero is on screen and the tab is visible, never
 * under reduced motion, and stops in effect cleanup (so <Activity> hiding pauses it).
 */
export function HeroStage({ moods, defaultMood, stars, plate, children }: HeroStageProps) {
  const [moodId, setMoodId] = useState(defaultMood);
  const sectionRef = useRef<HTMLElement>(null);
  const plateRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mood = moods.find((m) => m.id === moodId) ?? moods[0];

  // After the first intro has played, later mounts (and <Activity> re-shows) skip the entrance delay.
  useLayoutEffect(() => {
    if (document.documentElement.dataset.intro === "done") sectionRef.current?.style.setProperty("--intro-delay", "0s");
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    const layer = plateRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!section || !layer || !canvas || !ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    // Mist bands: wide soft ellipses drifting at different speeds.
    const bands = Array.from({ length: 7 }, (_, i) => ({
      y: 0.42 + i * 0.075,
      h: 0.08 + (i % 3) * 0.035,
      w: 0.55 + ((i * 37) % 30) / 100,
      speed: 0.006 + (i % 4) * 0.0035,
      phase: (i * 0.37) % 1,
      alpha: 0.18 + (i % 3) * 0.08,
    }));

    let width = 0;
    let height = 0;
    const resize = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 1.5) * 0.5;
      width = Math.max(1, Math.round(section.clientWidth * scale));
      height = Math.max(1, Math.round(section.clientHeight * scale));
      canvas.width = width;
      canvas.height = height;
    };

    const drawMist = (t: number) => {
      ctx.clearRect(0, 0, width, height);
      for (const b of bands) {
        const span = width * (1 + b.w);
        const cx0 = (((b.phase + t * b.speed) % 1) * span) - width * b.w * 0.5;
        const cy = height * b.y;
        const rx = width * b.w * 0.5;
        const ry = height * b.h;
        ctx.save();
        ctx.translate(cx0, cy);
        ctx.scale(rx, ry);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, `rgba(244, 241, 234, ${b.alpha})`);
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

    if (reduced) {
      return () => ro.disconnect();
    }

    // Pointer target, eased toward each frame.
    const target = { x: 0, y: 0 };
    const current = { x: 0, y: 0 };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = section.getBoundingClientRect();
      target.x = ((e.clientX - r.left) / r.width - 0.5) * -18;
      target.y = ((e.clientY - r.top) / r.height - 0.5) * -10;
    };
    if (finePointer) section.addEventListener("pointermove", onPointer, { passive: true });

    let raf = 0;
    let inView = true;
    const frame = (now: number) => {
      raf = 0;
      if (!inView || document.hidden) return;
      current.x += (target.x - current.x) * 0.06;
      current.y += (target.y - current.y) * 0.06;
      const scroll = Math.min(window.scrollY, section.clientHeight) * 0.22;
      layer.style.transform = `translate3d(${current.x.toFixed(2)}px, ${(current.y + scroll).toFixed(2)}px, 0) scale(1.08)`;
      drawMist(now / 1000);
      raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (!raf && inView && !document.hidden) raf = requestAnimationFrame(frame);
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

  return (
    <section ref={sectionRef} data-tone="navy" aria-labelledby="hero-title" className="relative isolate h-svh min-h-[40rem] overflow-hidden">
      <div ref={plateRef} className="absolute -inset-[4%] will-change-transform" style={{ transform: "scale(1.08)" }}>
        <div className="hero-kenburns absolute inset-0">{plate}</div>

        {/* Colour grades, one per mood, crossfaded. */}
        {moods.map((m) => (
          <div
            key={m.id}
            aria-hidden="true"
            className="absolute inset-0 mix-blend-multiply transition-opacity duration-[1600ms] ease-architectural"
            style={{ background: `linear-gradient(180deg, ${m.zenith} 0%, ${m.horizon} 62%, ${m.horizon} 100%)`, opacity: m.id === mood.id ? m.grade : 0 }}
          />
        ))}
        {moods.map((m) => (
          <div
            key={`${m.id}-sun`}
            aria-hidden="true"
            className="absolute inset-0 mix-blend-screen transition-opacity duration-[1600ms] ease-architectural"
            style={{ background: `radial-gradient(ellipse 38% 30% at ${m.sun.x * 100}% ${m.sun.y * 100}%, ${m.sun.color}, transparent 70%)`, opacity: m.id === mood.id ? m.sun.strength : 0 }}
          />
        ))}
        <div aria-hidden="true" className={cx("absolute inset-0 transition-opacity duration-[1600ms] ease-architectural", mood.stars ? "opacity-100" : "opacity-0")}>
          {stars.map((s, i) => (
            <span key={i} className="absolute h-px w-px bg-alabaster" style={{ left: `${s.x}%`, top: `${s.y}%`, opacity: Math.min(1, s.s / 2) }} />
          ))}
        </div>
      </div>

      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full blur-md transition-opacity duration-[1600ms] ease-architectural" style={{ opacity: mood.mist }} />

      {/* Legibility scrims: header at the top, headline at the bottom. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-linear-to-b from-navy-deep/65 to-transparent" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[72%] bg-linear-to-t from-navy-deep/92 via-navy-deep/40 to-transparent" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-[60%] bg-linear-to-r from-navy-deep/45 to-transparent max-md:hidden" />

      {children}

      <MoodSwitcher moods={moods} active={mood.id} onSelect={setMoodId} />
    </section>
  );
}

function MoodSwitcher({ moods, active, onSelect }: { moods: HeroMood[]; active: string; onSelect: (id: string) => void }) {
  return (
    <div role="group" aria-label="Lighting mood" className="absolute inset-x-5 bottom-5 z-20 grid grid-cols-4 border border-hairline-dark bg-navy-deep/40 backdrop-blur-md md:inset-x-auto md:bottom-10 md:right-10 md:w-[17rem] md:grid-cols-1">
      {moods.map((m) => {
        const on = m.id === active;
        return (
          <button
            key={m.id}
            type="button"
            aria-pressed={on}
            onClick={() => onSelect(m.id)}
            className={cx(
              "group flex items-center gap-3 px-3 py-3 text-left transition-colors duration-500 ease-architectural md:px-4 md:not-last:border-b md:not-last:border-hairline-dark",
              on ? "bg-alabaster/10 text-alabaster" : "text-alabaster/65 hover:text-alabaster",
            )}
          >
            <span aria-hidden="true" className={cx("size-2 shrink-0 transition-transform duration-500", on ? "scale-100" : "scale-50")} style={{ backgroundColor: m.kelvinHex } as CSSProperties} />
            <span className="min-w-0">
              <span className="block truncate text-[11px] font-medium uppercase tracking-[0.18em]">{m.label}</span>
              <span className="spec mt-1 hidden text-[10px] text-stone-muted md:block">{m.caption}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
