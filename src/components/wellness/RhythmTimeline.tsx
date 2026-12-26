"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp } from "lucide-react";
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { easeArchitectural } from "@/lib/tokens";
import { cx } from "@/lib/cx";

export interface RhythmPillar {
  id: string;
  name: string;
  where: string;
  spec: string;
  /** Server-rendered decorative thumbnail (fill). */
  thumb: ReactNode;
}

export interface RhythmStop {
  time: string;
  title: string;
  detail: string;
  pillars: readonly string[];
}

/** The axis runs 05:00 to 22:00. */
const START = 5;
const SPAN = 17;
const hours = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h + m / 60;
};
const xOf = (time: string) => ((hours(time) - START) / SPAN) * 100;

/** Schematic sun path: a half-arc between about 06:00 and 18:30, under the horizon outside it. */
const W = 1000;
const H = 220;
const HORIZON = 168;
function sunY(h: number) {
  const t = (h - 6) / 12.5;
  if (t <= 0 || t >= 1) return HORIZON + 26;
  return HORIZON - Math.sin(Math.PI * t) * 132;
}
const arc = Array.from({ length: 61 }, (_, i) => {
  const h = 6 + (12.5 * i) / 60;
  return `${i ? "L" : "M"}${(((h - START) / SPAN) * W).toFixed(1)} ${sunY(h).toFixed(1)}`;
}).join(" ");

/**
 * The Daily Rhythm as a timeline: a schematic sun path over a 05:00–22:00 axis, one stop
 * per moment. Choosing a stop (click, or arrow keys along the row) moves the sun, sets
 * the moment beside it and lists the pillars it uses, each linked to its card above.
 */
export function RhythmTimeline({ stops, pillars }: { stops: readonly RhythmStop[]; pillars: readonly RhythmPillar[] }) {
  const reduced = usePrefersReducedMotion();
  const [active, setActive] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const stop = stops[active];
  const used = stop.pillars.map((id) => pillars.find((p) => p.id === id)).filter((p): p is RhythmPillar => !!p);
  const h = hours(stop.time);
  const sun = { x: xOf(stop.time), y: (sunY(h) / H) * 100 };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const next = e.key === "Home" ? 0 : e.key === "End" ? stops.length - 1 : (active + step + stops.length) % stops.length;
    setActive(next);
    buttons.current[next]?.focus();
  };

  return (
    <div className="grid gap-14 lg:grid-cols-12 lg:gap-10">
      <div className="lg:col-span-4">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={stop.time}
            initial={reduced ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: -10 }}
            transition={{ duration: 0.5, ease: easeArchitectural }}
            aria-live="polite"
          >
            <p className="spec text-[2.75rem] leading-none font-light text-bronze">{stop.time}</p>
            <h3 className="mt-4 font-display text-[2.4rem] leading-none font-light">{stop.title}</h3>
            <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-alabaster/80">{stop.detail}</p>
            <p className="spec mt-8 text-[10px] uppercase tracking-[0.22em] text-stone-muted">Uses</p>
            <ul className="mt-3 border-t border-alabaster/15">
              {used.map((p) => (
                <li key={p.id} className="border-b border-alabaster/15">
                  <a href={`#pillar-${p.id}`} className="group flex items-center gap-4 py-3">
                    <span className="relative size-14 shrink-0 overflow-hidden bg-alabaster/10">{p.thumb}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm group-hover:underline group-hover:underline-offset-4">{p.name}</span>
                      <span className="spec mt-1 block text-[10.5px] text-stone-muted">
                        {p.where} · {p.spec}
                      </span>
                    </span>
                    <ArrowUp className="size-3.5 shrink-0 text-stone-muted" strokeWidth={1.25} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="lg:col-span-7 lg:col-start-6">
        <div className="relative aspect-[1000/220] w-full max-md:hidden" aria-hidden="true">
          <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full overflow-visible">
            <line x1={0} y1={HORIZON} x2={W} y2={HORIZON} stroke="#F4F1EA" strokeOpacity={0.25} />
            <path d={arc} fill="none" stroke="#F4F1EA" strokeOpacity={0.35} strokeDasharray="2 6" />
            {Array.from({ length: SPAN + 1 }, (_, i) => (
              <line key={i} x1={(i / SPAN) * W} y1={HORIZON - 4} x2={(i / SPAN) * W} y2={HORIZON + 4} stroke="#F4F1EA" strokeOpacity={0.3} />
            ))}
            {stops.map((s, i) => (
              <line key={s.time} x1={(xOf(s.time) / 100) * W} y1={HORIZON} x2={(xOf(s.time) / 100) * W} y2={H} stroke={i === active ? "#A88B5D" : "#F4F1EA"} strokeOpacity={i === active ? 1 : 0.3} />
            ))}
          </svg>
          {/* The sun (round marks are kept for light sources, radar and beacons) */}
          <span
            className={cx("rhythm-sun absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full", h >= 6 && h <= 18.5 ? "bg-bronze" : "border border-bronze bg-pine")}
            style={{ left: `${sun.x}%`, top: `${sun.y}%` }}
          />
        </div>

        <div role="group" aria-label="Daily rhythm, 05:00 to 22:00" onKeyDown={onKey} className="relative -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 md:mx-0 md:block md:h-24 md:overflow-visible md:p-0">
          {stops.map((s, i) => (
            <button
              key={s.time}
              ref={(el) => {
                buttons.current[i] = el;
              }}
              type="button"
              aria-pressed={i === active}
              tabIndex={i === active ? 0 : -1}
              onClick={() => setActive(i)}
              style={{ left: `${xOf(s.time)}%` }}
              className={cx(
                "group shrink-0 border border-alabaster/20 px-3 py-2.5 text-left transition-colors duration-500 md:absolute md:top-3 md:-translate-x-1/2 md:border-0 md:px-2 md:text-center",
                i === active ? "border-bronze bg-alabaster/5 md:bg-transparent" : "hover:border-alabaster/45",
              )}
            >
              <span className={cx("spec block text-sm", i === active ? "text-bronze" : "text-alabaster/85")}>{s.time}</span>
              <span className={cx("mt-1 block whitespace-nowrap text-[12px]", i === active ? "text-alabaster" : "text-alabaster/60 group-hover:text-alabaster/85")}>{s.title}</span>
            </button>
          ))}
        </div>
        <p className="spec mt-6 flex justify-between text-[10px] uppercase tracking-[0.2em] text-stone-muted max-md:hidden" aria-hidden="true">
          <span>05:00</span>
          <span>Schematic sun path</span>
          <span>22:00</span>
        </p>
      </div>
    </div>
  );
}
