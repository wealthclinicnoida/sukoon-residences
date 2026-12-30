"use client";

import { animate, AnimatePresence, motion, useMotionValue, useScroll, useTransform, type AnimationPlaybackControls, type MotionValue } from "framer-motion";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { CurtainImage } from "@/components/motion/CurtainImage";
import { useMediaQuery, usePrefersReducedMotion } from "@/lib/hooks";
import { easeArchitectural } from "@/lib/tokens";
import { cx } from "@/lib/cx";

export interface SpreadPillar {
  id: string;
  name: string;
  summary: string;
  spec: string;
  where: string;
  /** Server-rendered fill plate. */
  plate: ReactNode;
}

export interface SpreadMoment {
  time: string;
  title: string;
  detail: string;
  pillars: readonly string[];
}

type PillarState = "rest" | "lit" | "dim";

const idx = (i: number) => String(i + 1).padStart(2, "0");

/** The lookbook below the hero: column span, start, offset and drift speed (px each way) per card. */
const LAYOUT = [
  { cls: "lg:col-span-4 lg:col-start-1", aspect: "aspect-[4/5]", speed: 28 },
  { cls: "lg:col-span-3 lg:col-start-6 lg:mt-48", aspect: "aspect-[3/4]", speed: 96 },
  { cls: "lg:col-span-3 lg:col-start-10 lg:mt-14", aspect: "aspect-[4/5]", speed: 58 },
  { cls: "lg:col-span-5 lg:col-start-2 lg:mt-6", aspect: "aspect-[5/6]", speed: 72 },
  { cls: "lg:col-span-4 lg:col-start-8 lg:mt-44", aspect: "aspect-[4/5]", speed: 40 },
] as const;

/**
 * Band 7's lookbook and Daily Rhythm, on pine.
 *
 * - 01, the Hydrotherapy Infinity Terrace, opens edge to edge: a curtain wipe, a settling
 *   zoom and a slow drift, captioned on the image.
 * - 02–06 follow as an airy, asymmetric spread; each card drifts at its own speed as the
 *   band passes (desktop, motion allowed; transform only) and opens with a curtain wipe.
 * - The Daily Rhythm is a sun-path arc from 06:00 to 21:00: a hairline curve, a bronze
 *   sun that wanders the day until a stop is chosen, then travels to it. Stops are
 *   buttons (click, or arrow keys along the arc); the chosen moment frames the pillars it
 *   uses in bronze, dims the rest, and reads out as an editorial note. "Show all day"
 *   clears it.
 * Every scroll and animation ref stays mounted, so progress stays in step with Lenis.
 */
export function WellnessSpread({ pillars, rhythm }: { pillars: readonly SpreadPillar[]; rhythm: readonly SpreadMoment[] }) {
  const gridRef = useRef<HTMLDivElement>(null);
  const desktop = useMediaQuery("(min-width: 1024px)");
  const reduced = usePrefersReducedMotion();
  const drift = desktop && !reduced;
  const { scrollYProgress } = useScroll({ target: gridRef, offset: ["start end", "end start"] });

  const [pinned, setPinned] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const moment = rhythm.find((m) => m.time === (hover ?? pinned)) ?? null;
  const lit = moment?.pillars ?? null;
  const stateOf = (id: string): PillarState => (!lit ? "rest" : lit.includes(id) ? "lit" : "dim");

  const [hero, ...rest] = pillars;

  return (
    <>
      <HeroPillar pillar={hero} state={stateOf(hero.id)} />

      <div ref={gridRef} className="mx-auto mt-24 grid max-w-[1600px] gap-x-8 gap-y-16 px-5 sm:grid-cols-2 md:mt-32 md:px-10 lg:grid-cols-12 lg:gap-y-20">
        {rest.map((p, i) => {
          const l = LAYOUT[i % LAYOUT.length];
          return (
            <Drift key={p.id} progress={scrollYProgress} speed={l.speed} on={drift} className={l.cls}>
              <Pillar pillar={p} index={i + 1} aspect={l.aspect} state={stateOf(p.id)} />
            </Drift>
          );
        })}
      </div>

      <div className="mx-auto mt-32 max-w-[1600px] px-5 md:mt-44 md:px-10">
        <SunPath rhythm={rhythm} pillars={pillars} moment={moment} pinned={pinned} setPinned={setPinned} setHover={setHover} reduced={reduced} />
      </div>
    </>
  );
}

function Drift({ progress, speed, on, className, children }: { progress: MotionValue<number>; speed: number; on: boolean; className?: string; children: ReactNode }) {
  const y = useTransform(progress, [0, 1], [speed, -speed]);
  return (
    <motion.div className={className} style={on ? { y } : undefined}>
      {children}
    </motion.div>
  );
}

function HeroPillar({ pillar, state }: { pillar: SpreadPillar; state: PillarState }) {
  return (
    <article className={cx("relative mt-20 transition-opacity duration-700 ease-architectural md:mt-28", state === "dim" && "opacity-50")}>
      <div className="relative">
        <CurtainImage className="h-[min(92svh,62vw)] min-h-[26rem] w-full md:min-h-[30rem]" parallax={8}>
          {pillar.plate}
        </CurtainImage>
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-linear-to-t from-pine via-pine/25 to-transparent" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden bg-linear-to-r from-pine/55 via-transparent to-transparent md:block" />
        <span aria-hidden="true" className={cx("pointer-events-none absolute inset-3 border border-bronze transition-opacity duration-700 md:inset-5", state === "lit" ? "opacity-100" : "opacity-0")} />
      </div>
      {/* Phones: the caption sits under the photograph on pine; md+: it overlays the photograph's foot. */}
      <div className="relative -mt-10 md:absolute md:inset-x-0 md:bottom-0 md:mt-0">
        <div className="mx-auto grid max-w-[1600px] gap-6 px-5 pb-10 md:px-10 md:pb-14 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <p className="spec flex items-center gap-3 text-[11px] uppercase tracking-[0.2em] text-alabaster/85">
              <span className={cx("transition-colors duration-700", state === "lit" ? "text-bronze" : "text-alabaster")}>01</span>
              <span aria-hidden="true" className="h-px w-8 bg-bronze" />
              {pillar.where}
            </p>
            <h3 className="mt-5 font-display text-[clamp(2.6rem,6.2vw,6.75rem)] leading-[0.95] font-light tracking-display">{pillar.name}</h3>
          </div>
          <div className="lg:col-span-4">
            <p className="max-w-md text-[15px] leading-relaxed text-alabaster/85">{pillar.summary}</p>
            <p className="spec mt-3 text-[11px] text-alabaster/65">{pillar.spec}</p>
          </div>
        </div>
      </div>
    </article>
  );
}

function Pillar({ pillar, index, aspect, state }: { pillar: SpreadPillar; index: number; aspect: string; state: PillarState }) {
  return (
    <article className={cx("transition-opacity duration-700 ease-architectural", state === "dim" && "opacity-40")}>
      <div className="relative">
        <CurtainImage className={aspect} parallax={5} delay={index % 2 ? 120 : 0}>
          {pillar.plate}
        </CurtainImage>
        <span aria-hidden="true" className={cx("pointer-events-none absolute inset-0 border border-bronze transition-opacity duration-700", state === "lit" ? "opacity-100" : "opacity-0")} />
      </div>
      <div className={cx("mt-6 flex items-baseline justify-between gap-4 border-b pb-4 transition-colors duration-700", state === "lit" ? "border-bronze/70" : "border-alabaster/15")}>
        <h3 className="flex items-baseline gap-4 font-display text-2xl font-light md:text-[1.75rem]">
          <span className={cx("spec text-[11px] transition-colors duration-700", state === "lit" ? "text-bronze" : "text-stone-muted")}>{idx(index)}</span>
          {pillar.name}
        </h3>
        <span className="spec shrink-0 text-[10px] uppercase tracking-[0.18em] text-stone-muted">{pillar.where}</span>
      </div>
      <p className="mt-4 text-sm leading-relaxed text-alabaster/80">{pillar.summary}</p>
      <p className="spec mt-3 text-[11px] text-stone-muted">{pillar.spec}</p>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Sun-path arc                                                        */
/* ------------------------------------------------------------------ */

const ARC = { w: 1000, h: 250, x0: 30, x1: 970, base: 228, rise: 196 };
const START = 6;
const END = 21;
const hoursOf = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h + (m || 0) / 60;
};
const uOf = (time: string) => (hoursOf(time) - START) / (END - START);
const pointAt = (u: number) => {
  const rx = (ARC.x1 - ARC.x0) / 2;
  return { x: ARC.x0 + rx - rx * Math.cos(Math.PI * u), y: ARC.base - ARC.rise * Math.sin(Math.PI * u) };
};
const ARC_PATH = `M${ARC.x0},${ARC.base} A${(ARC.x1 - ARC.x0) / 2},${ARC.rise} 0 0 1 ${ARC.x1},${ARC.base}`;

/** Arc-length fraction for a parameter u, from a sampled table (for the bronze trail). */
const LENGTHS = (() => {
  const out = [0];
  let total = 0;
  let prev = pointAt(0);
  for (let i = 1; i <= 120; i++) {
    const p = pointAt(i / 120);
    total += Math.hypot(p.x - prev.x, p.y - prev.y);
    out.push(total);
    prev = p;
  }
  return out.map((l) => l / total);
})();
const fractionAt = (u: number) => {
  const f = Math.min(1, Math.max(0, u)) * 120;
  const i = Math.floor(f);
  const t = f - i;
  return i >= 120 ? 1 : LENGTHS[i] + (LENGTHS[i + 1] - LENGTHS[i]) * t;
};

function SunPath({
  rhythm,
  pillars,
  moment,
  pinned,
  setPinned,
  setHover,
  reduced,
}: {
  rhythm: readonly SpreadMoment[];
  pillars: readonly SpreadPillar[];
  moment: SpreadMoment | null;
  pinned: string | null;
  setPinned: (v: string | null | ((p: string | null) => string | null)) => void;
  setHover: (v: string | null) => void;
  reduced: boolean;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const stopRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const u = useMotionValue(uOf("13:00"));
  const sx = useTransform(u, (v) => pointAt(v).x);
  const sy = useTransform(u, (v) => pointAt(v).y);
  const trail = useTransform(u, fractionAt);
  const target = moment ? uOf(moment.time) : null;

  // The sun wanders the day while nothing is chosen (in view, motion allowed); a chosen
  // moment sends it there. Every animation is stopped on change and on cleanup.
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    let anim: AnimationPlaybackControls | null = null;
    let visible = false;
    const run = () => {
      anim?.stop();
      anim = null;
      if (target !== null) {
        if (reduced) u.set(target);
        else anim = animate(u, target, { duration: 1.1, ease: easeArchitectural });
        return;
      }
      if (reduced || !visible) return;
      const from = u.get();
      // Finish the current day, then loop dawn to night.
      anim = animate(u, [from, 1], {
        duration: (1 - from) * 18 + 0.01,
        ease: "linear",
        onComplete: () => {
          u.set(0);
          anim = animate(u, [0, 1], { duration: 18, ease: "linear", repeat: Infinity, repeatDelay: 0.6 });
        },
      });
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) run();
      else if (target === null) {
        anim?.stop();
        anim = null;
      }
    });
    io.observe(el);
    run();
    return () => {
      io.disconnect();
      anim?.stop();
    };
  }, [target, reduced, u]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const current = rhythm.findIndex((m) => m.time === (pinned ?? moment?.time));
    const last = rhythm.length - 1;
    const next = e.key === "Home" ? 0 : e.key === "End" ? last : e.key === "ArrowLeft" || e.key === "ArrowDown" ? (current <= 0 ? last : current - 1) : current >= last ? 0 : current + 1;
    setPinned(rhythm[next].time);
    stopRefs.current[next]?.focus();
  };

  const hoverOn = (time: string) => (e: PointerEvent) => {
    if (e.pointerType === "mouse") setHover(time);
  };
  const hoverOff = (e: PointerEvent) => {
    if (e.pointerType === "mouse") setHover(null);
  };
  const uses = moment ? moment.pillars.map((id) => ({ id, i: pillars.findIndex((p) => p.id === id), name: pillars.find((p) => p.id === id)?.name })).filter((x) => x.name) : [];

  return (
    <div>
      <div className="flex flex-col gap-4 border-t border-alabaster/20 pt-6 md:flex-row md:items-baseline md:justify-between">
        <h3 className="font-display text-[clamp(1.9rem,3vw,2.75rem)] leading-tight font-light">Daily Rhythm</h3>
        <div className="flex items-center gap-6">
          <span className="spec text-[10px] uppercase tracking-[0.2em] text-stone-muted">A day at Sukoon · 06:00 → 21:00</span>
          <button
            type="button"
            onClick={() => setPinned(null)}
            disabled={!pinned}
            className="spec border border-alabaster/25 px-3 py-2 text-[10px] uppercase tracking-[0.18em] text-alabaster transition-colors enabled:hover:border-bronze disabled:opacity-40"
          >
            Show all day
          </button>
        </div>
      </div>

      <div ref={frameRef} className="relative mt-12 md:mt-16" onPointerLeave={hoverOff}>
        <svg viewBox={`0 0 ${ARC.w} ${ARC.h}`} className="block h-auto w-full overflow-visible" aria-hidden="true">
          <line x1={0} x2={ARC.w} y1={ARC.base} y2={ARC.base} stroke="currentColor" strokeOpacity={0.22} vectorEffect="non-scaling-stroke" />
          {Array.from({ length: END - START + 1 }, (_, i) => {
            const p = pointAt(i / (END - START));
            return <line key={i} x1={p.x} x2={p.x} y1={ARC.base} y2={ARC.base + (i % 3 === 0 ? 10 : 5)} stroke="currentColor" strokeOpacity={0.3} vectorEffect="non-scaling-stroke" />;
          })}
          <path d={ARC_PATH} fill="none" stroke="currentColor" strokeOpacity={0.3} strokeDasharray="2 5" vectorEffect="non-scaling-stroke" />
          <motion.path d={ARC_PATH} fill="none" stroke="#A88B5D" strokeWidth={1} vectorEffect="non-scaling-stroke" style={{ pathLength: trail }} />
          <motion.g style={{ x: sx, y: sy }}>
            <circle r={18} fill="#A88B5D" fillOpacity={0.14} />
            <circle r={7} fill="#A88B5D" />
          </motion.g>
        </svg>

        <div role="group" aria-label="Daily rhythm: choose a moment (arrow keys move along the day)" className="absolute inset-0" onKeyDown={onKeyDown}>
          {rhythm.map((m, i) => {
            const p = pointAt(uOf(m.time));
            const on = moment?.time === m.time;
            const edge = i === 0 ? "translate-x-0" : i === rhythm.length - 1 ? "-translate-x-full" : "-translate-x-1/2";
            return (
              <button
                key={m.time}
                ref={(el) => {
                  stopRefs.current[i] = el;
                }}
                type="button"
                aria-pressed={pinned === m.time}
                aria-label={`${m.time}, ${m.title}: ${m.detail}`}
                onClick={() => setPinned((v) => (v === m.time ? null : m.time))}
                onPointerEnter={hoverOn(m.time)}
                onFocus={() => setHover(m.time)}
                onBlur={() => setHover(null)}
                className={cx("group absolute flex -translate-y-full flex-col gap-2 pb-1", edge, i === 0 ? "items-start" : i === rhythm.length - 1 ? "items-end" : "items-center")}
                style={{ left: `${(p.x / ARC.w) * 100}%`, top: `${(p.y / ARC.h) * 100}%` }}
              >
                <span className={cx("spec text-[10px] tracking-[0.14em] transition-colors duration-500 md:text-[11px]", on ? "text-bronze" : "text-alabaster/75 group-hover:text-alabaster")}>{m.time}</span>
                <span className={cx("hidden text-[11px] whitespace-nowrap transition-colors duration-500 md:block", on ? "text-alabaster" : "text-alabaster/55")}>{m.title}</span>
                <span aria-hidden="true" className={cx("size-2 border transition-colors duration-500", on ? "border-bronze bg-bronze" : "border-alabaster/70 bg-pine group-hover:border-bronze")} />
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-12 grid min-h-[9rem] gap-8 md:mt-16 lg:grid-cols-12" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={moment?.time ?? "all"}
            className="lg:col-span-8"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.45, ease: easeArchitectural }}
          >
            {moment ? (
              <>
                <p className="spec text-[11px] uppercase tracking-[0.2em] text-bronze">
                  {moment.time} · {moment.title}
                </p>
                <p className="mt-4 max-w-3xl font-display text-[clamp(1.6rem,2.8vw,2.6rem)] leading-[1.15] font-light italic">{moment.detail}</p>
              </>
            ) : (
              <>
                <p className="spec text-[11px] uppercase tracking-[0.2em] text-stone-muted">All day</p>
                <p className="mt-4 max-w-3xl font-display text-[clamp(1.6rem,2.8vw,2.6rem)] leading-[1.15] font-light italic text-alabaster/85">
                  The day moves with the sun, from breath at first light to silence after dark. Choose a moment to see the spaces it uses.
                </p>
              </>
            )}
          </motion.div>
        </AnimatePresence>
        <div className="lg:col-span-4 lg:pt-8">
          {uses.length > 0 && (
            <ul className="border-t border-alabaster/15" aria-label="Spaces this moment uses">
              {uses.map((x) => (
                <li key={x.id} className="flex items-baseline gap-4 border-b border-alabaster/15 py-3">
                  <span className="spec text-[11px] text-bronze">{idx(x.i)}</span>
                  <span className="text-sm">{x.name}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
