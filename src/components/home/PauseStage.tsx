"use client";

import { motion, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform } from "framer-motion";
import { Fragment, useEffect, useRef, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { Magnetic } from "@/components/motion/Magnetic";
import { useEntrance } from "@/components/motion/use-entrance";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { useSanctuaryStore } from "@/store/useSanctuaryStore";
import { ListenToValley } from "./ListenToValley";
import { WATER_TOP, cover, createMist, createShimmer, waterEdge } from "./pause-atmosphere";

interface PauseStageProps {
  /** The full-bleed `fill` plate (server-rendered). */
  plate: ReactNode;
  /** The deck line in two beats: "The joy of doing nothing" · "and feeling everything." */
  beats: readonly [string, string];
  footnote: string;
}

const noSubscribe = () => () => {};
/** False in the server HTML and during hydration; true once the client has taken over. */
const useHydrated = () => useSyncExternalStore(noSubscribe, () => true, () => false);

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Pointer breath, px at full deflection: photograph, mist, words (nearer planes travel further). */
const BREATH = { photo: [8, 5], mist: [11, 7], fg: [14, 8] } as const;
const BREATH_SPRING = { stiffness: 36, damping: 16, mass: 1.2 };
/** How long the cursor must rest over the settled band before the horizon breathes. */
const STILL_MS = 1500;

/** The brackets have reached their stations: the band is settled (halo breathing, stillness armed). */
function markOpen(frame: HTMLElement | null, o: number) {
  if (!frame) return;
  if (o > 0.98) frame.setAttribute("data-open", "");
  else frame.removeAttribute("data-open");
}

/** Left and right halves of the pause device: long hairline curves, mirrored. */
const BRACKET = { l: "M36 0 C 6 40, 6 160, 36 200", r: "M4 0 C 34 40, 34 160, 4 200" } as const;

function Bracket({ side }: { side: "l" | "r" }) {
  const d = BRACKET[side];
  return (
    <svg viewBox="-4 0 48 200" preserveAspectRatio="none" className="block h-full w-full overflow-visible">
      <g className="pause-arc-halo">
        <path d={d} style={{ strokeWidth: 7 }} />
        <path d={d} style={{ strokeWidth: 3 }} />
      </g>
      <path className="pause-arc-line" d={d} />
      <path className="pause-arc-lit" d={d} />
    </svg>
  );
}

/**
 * The client half of Band 04 (#pause). Three depth planes ride one permanently mounted
 * scroll timeline: the courtyard photograph (slowest; its zoom settles 1.16 → 1 while
 * the glints stay locked to its pool), the valley mist (medium) and the words with the
 * ( ) device (foreground, counter-drifting). On large screens with motion allowed the
 * band pins for half a viewport so scrolling opens the brackets; elsewhere it is one
 * plain viewport. A desktop mouse adds a few px of breath parallax and a warm response
 * at the pool's horizon; resting it over the open band lets that horizon breathe. The
 * soundscape (shared with the header toggle) slows the mist, lifts the brackets and
 * warms the vignette. Nothing moves under reduced motion: one still frame, all copy in
 * place. Loops, observers, timers and listeners are released on cleanup (<Activity>-safe).
 */
export function PauseStage({ plate, beats, footnote }: PauseStageProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const photoRef = useRef<HTMLDivElement>(null);
  const shimmerRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const mistLayerRef = useRef<HTMLDivElement>(null);
  const mistRef = useRef<HTMLCanvasElement>(null);
  const fgRef = useRef<HTMLDivElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const soundRef = useRef(false);

  const reduced = usePrefersReducedMotion();
  const hydrated = useHydrated();
  const live = hydrated && !reduced;
  const soundOn = useSanctuaryStore((s) => s.preferences.audioEnabled);
  useEntrance(copyRef);

  // Entry runs from the band's top meeting the viewport's foot to its foot meeting it
  // (on pinned screens that includes the half-viewport hold); exit carries it away.
  const { scrollYProgress: enter } = useScroll({ target: sectionRef, offset: ["start end", "end end"] });
  const { scrollYProgress: leave } = useScroll({ target: sectionRef, offset: ["end end", "end start"] });

  const photoScale = useTransform(enter, [0, 1], [1.16, 1]);
  const photoY = useTransform([enter, leave], ([e, l]: number[]) => `${(-9 + 5 * e + 6 * l).toFixed(3)}%`);
  const mistScale = useTransform(enter, [0, 1], [1.08, 1]);
  const mistY = useTransform([enter, leave], ([e, l]: number[]) => `${(-6 + 2 * e + 3.5 * l).toFixed(3)}%`);
  const open = useTransform(enter, (p) => easeInOut(clamp01((p - 0.3) / 0.48)));

  // The brackets travel from near the centre to their open stations, growing from their midpoints.
  const travel = useMotionValue(0);
  const leftX = useTransform([open, travel], ([o, t]: number[]) => (1 - o) * t);
  const rightX = useTransform([open, travel], ([o, t]: number[]) => -(1 - o) * t);
  const bracketClip = useTransform(open, (o) => {
    const inset = ((1 - o) * 46).toFixed(2);
    return `inset(${inset}% 0 ${inset}% 0)`;
  });
  // Faint while they sweep across the words, full strength only as they reach their stations.
  const bracketOpacity = useTransform(open, [0, 0.2, 0.7], [0, 0.35, 1]);

  // Pointer breath (desktop mouse only), sprung slow.
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, BREATH_SPRING);
  const sy = useSpring(py, BREATH_SPRING);
  const photoPX = useTransform(sx, (v) => -v * BREATH.photo[0]);
  const photoPY = useTransform(sy, (v) => -v * BREATH.photo[1]);
  const mistPX = useTransform(sx, (v) => -v * BREATH.mist[0]);
  const mistPY = useTransform(sy, (v) => -v * BREATH.mist[1]);
  const fgX = useTransform(sx, (v) => -v * BREATH.fg[0]);
  const fgY = useTransform([enter, leave, sy], ([e, l, v]: number[]) => 40 * (1 - e) - 56 * l - v * BREATH.fg[1]);
  const glowX = useTransform(sx, (v) => v * 64);

  useMotionValueEvent(open, "change", (o) => {
    if (live) markOpen(frameRef.current, o);
  });

  useEffect(() => {
    soundRef.current = soundOn;
  }, [soundOn]);

  // Canvas atmosphere, bracket stations and the cover registration of glints and glow.
  useEffect(() => {
    const frame = frameRef.current;
    const photo = photoRef.current;
    const shimmerCanvas = shimmerRef.current;
    const glow = glowRef.current;
    const mistLayer = mistLayerRef.current;
    const mistCanvas = mistRef.current;
    const fg = fgRef.current;
    const left = leftRef.current;
    const sctx = shimmerCanvas?.getContext("2d");
    const mctx = mistCanvas?.getContext("2d");
    if (!frame || !photo || !shimmerCanvas || !glow || !mistLayer || !mistCanvas || !fg || !left || !sctx || !mctx) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const shimmer = createShimmer();
    const mist = createMist();
    let mistClock = 40;
    let mistSpeed = 1;
    const paint = (now: number) => {
      shimmer.draw(sctx, now / 1000);
      mist.draw(mctx, mistClock);
    };

    const layout = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const lw = photo.clientWidth;
      const lh = photo.clientHeight;
      const c = cover(lw, lh);
      const top = c.oy + WATER_TOP * c.ih;
      const k = dpr * 0.75;
      shimmerCanvas.style.top = `${top.toFixed(1)}px`;
      shimmerCanvas.style.height = `${Math.max(1, lh - top).toFixed(1)}px`;
      shimmerCanvas.width = Math.max(1, Math.round(lw * k));
      shimmerCanvas.height = Math.max(1, Math.round((lh - top) * k));
      shimmer.layout(lw, c, top, k);

      // The warm horizon sits on the lip below the frame's centre line.
      const glowH = lh * 0.3;
      glow.style.top = `${(c.oy + waterEdge(0.5) * c.ih - glowH / 2).toFixed(1)}px`;
      glow.style.height = `${glowH.toFixed(1)}px`;

      const mw = mistLayer.clientWidth;
      const mh = mistLayer.clientHeight;
      const mk = 0.4;
      mistCanvas.width = Math.max(1, Math.round(mw * mk));
      mistCanvas.height = Math.max(1, Math.round(mh * mk));
      mist.layout(mw, cover(mw, mh), mk);

      // Closed, the brackets wait just either side of the centre line.
      const station = fg.clientWidth / 2 - (left.offsetLeft + left.offsetWidth / 2);
      const closed = Math.max(28, fg.clientWidth * 0.03);
      travel.set(Math.max(0, station - closed));
      paint(performance.now());
    };

    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(photo);
    ro.observe(fg);

    if (still) {
      frame.setAttribute("data-open", "");
      return () => ro.disconnect();
    }
    markOpen(frame, open.get());

    // About 30 fps, only while the band is on screen and the tab is visible.
    let raf = 0;
    let last = 0;
    let prev = performance.now();
    let visible = false;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 33) return;
      last = now;
      const dt = Math.min(0.1, (now - prev) / 1000);
      prev = now;
      mistSpeed += ((soundRef.current ? 0.55 : 1) - mistSpeed) * Math.min(1, dt * 0.8);
      mistClock += dt * mistSpeed;
      paint(now);
    };
    const start = () => {
      if (raf || !visible || document.hidden) return;
      prev = performance.now();
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
      else stop();
    });
    io.observe(frame);
    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVisibility);

    // Desktop mouse: breath parallax, the warm horizon response and the stillness glow.
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    let inside = false;
    let stillTimer = 0;
    const restart = () => {
      window.clearTimeout(stillTimer);
      frame.removeAttribute("data-still");
      if (!inside) return;
      stillTimer = window.setTimeout(() => {
        if (inside && frame.hasAttribute("data-open")) frame.setAttribute("data-still", "");
      }, STILL_MS);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = frame.getBoundingClientRect();
      px.set(clamp01((e.clientX - r.left) / r.width) * 2 - 1);
      py.set(clamp01((e.clientY - r.top) / r.height) * 2 - 1);
      if (!inside) frame.setAttribute("data-pointer", "");
      inside = true;
      restart();
    };
    const onLeave = () => {
      inside = false;
      px.set(0);
      py.set(0);
      frame.removeAttribute("data-pointer");
      restart();
    };
    if (fine) {
      frame.addEventListener("pointermove", onMove, { passive: true });
      frame.addEventListener("pointerleave", onLeave);
      window.addEventListener("scroll", restart, { passive: true });
    }

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearTimeout(stillTimer);
      frame.removeEventListener("pointermove", onMove);
      frame.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("scroll", restart);
      frame.removeAttribute("data-still");
      frame.removeAttribute("data-pointer");
    };
  }, [open, travel, px, py]);

  const [first, second] = beats;
  const words = first.split(" ");

  return (
    <section ref={sectionRef} id="pause" data-tone="navy" aria-labelledby="pause-title" className="pause-band">
      <div ref={frameRef} className="pause-frame" data-sound={soundOn ? "on" : undefined}>
        {/* Plane 1: the photograph, its pool glints and the warm horizon (slowest). */}
        <motion.div aria-hidden="true" className="pause-layer" style={live ? { x: photoPX, y: photoPY } : undefined}>
          <motion.div ref={photoRef} className="absolute inset-0" style={live ? { scale: photoScale, y: photoY } : undefined}>
            {plate}
            <canvas ref={shimmerRef} className="pause-shimmer" />
            <motion.div ref={glowRef} className="pause-glow" style={live ? { x: glowX } : undefined}>
              <span className="pause-glow-core" />
              <span className="pause-glow-breath">
                <span />
              </span>
            </motion.div>
          </motion.div>
        </motion.div>

        {/* Plane 2: valley mist along the foot of the walls (medium). */}
        <motion.div aria-hidden="true" className="pause-layer" style={live ? { x: mistPX, y: mistPY } : undefined}>
          <motion.div ref={mistLayerRef} className="absolute inset-0" style={live ? { scale: mistScale, y: mistY } : undefined}>
            <canvas ref={mistRef} className="absolute inset-0 h-full w-full" />
          </motion.div>
        </motion.div>

        {/* The dusk grade (multiply), then the sculpted scrim: valley deepened under the words, both seams feathered to navy. */}
        <div aria-hidden="true" className="pause-grade" />
        <div aria-hidden="true" className="pause-scrim" />
        <div aria-hidden="true" className="pause-vignette" />
        <div aria-hidden="true" className="pause-vignette-warm" />

        {/* Plane 3: the ( ) device and the words (foreground). */}
        <motion.div ref={fgRef} className="pause-fg" style={live ? { x: fgX, y: fgY } : undefined}>
          <motion.div ref={leftRef} aria-hidden="true" className="pause-arc pause-arc-l" style={live ? { x: leftX, clipPath: bracketClip, opacity: bracketOpacity } : undefined}>
            <Bracket side="l" />
          </motion.div>
          <motion.div aria-hidden="true" className="pause-arc pause-arc-r" style={live ? { x: rightX, clipPath: bracketClip, opacity: bracketOpacity } : undefined}>
            <Bracket side="r" />
          </motion.div>

          <div ref={copyRef} className="pause-copy">
            <p className="pause-eyebrow pause-rise spec flex items-center justify-center gap-4 text-[11px] uppercase tracking-[0.28em] text-alabaster">
              <span>04</span>
              <span aria-hidden="true" className="h-px w-10 bg-bronze" />
              <span>Pause</span>
            </p>
            <h2 id="pause-title" className="pause-quote">
              <span className="pause-beat-1">
                {words.map((word, i) => (
                  <Fragment key={i}>
                    <span className="pause-mask">
                      <span className="pause-word" style={{ "--i": i } as CSSProperties}>
                        {word}
                      </span>
                    </span>
                    {i < words.length - 1 ? " " : null}
                  </Fragment>
                ))}
              </span>{" "}
              {second ? (
                <span className="pause-beat-2">
                  <span className="pause-line">{second}</span>
                </span>
              ) : null}
            </h2>
            <div className="pause-rise mt-12 flex justify-center md:mt-14" style={{ "--pause-delay": "2500ms" } as CSSProperties}>
              <Magnetic>
                <ListenToValley />
              </Magnetic>
            </div>
          </div>
        </motion.div>

        <p className="pause-footnote">{footnote}</p>
      </div>
    </section>
  );
}
