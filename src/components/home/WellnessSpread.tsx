"use client";

import { AnimatePresence, motion, useScroll, useTransform, type MotionValue } from "framer-motion";
import { useRef, useState, type PointerEvent, type ReactNode } from "react";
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

const idx = (i: number) => String(i + 1).padStart(2, "0");

/**
 * Band 7's spread and Daily Rhythm. The two columns of the magazine spread drift at
 * different speeds as the band passes (desktop, motion allowed; transform only), every
 * pillar photograph opens with a curtain wipe, and the Daily Rhythm is a controller:
 * hover or choose a moment and the pillars it uses take a bronze frame while the rest
 * step back; "All day" clears it. The container ref is always mounted, so the scroll
 * progress stays in step with Lenis.
 */
export function WellnessSpread({ pillars, rhythm }: { pillars: readonly SpreadPillar[]; rhythm: readonly SpreadMoment[] }) {
  const spreadRef = useRef<HTMLDivElement>(null);
  const desktop = useMediaQuery("(min-width: 1024px)");
  const reduced = usePrefersReducedMotion();
  const drift = desktop && !reduced;
  const { scrollYProgress } = useScroll({ target: spreadRef, offset: ["start end", "end start"] });
  const slow = useTransform(scrollYProgress, [0, 1], [36, -36]);
  const fast = useTransform(scrollYProgress, [0, 1], [96, -96]);

  const [pinned, setPinned] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const moment = rhythm.find((m) => m.time === (hover ?? pinned)) ?? null;
  const lit = moment?.pillars ?? null;
  const chosen = rhythm.find((m) => m.time === pinned) ?? null;

  const [lead, a, b, c, d, feature] = pillars;
  const card = (p: SpreadPillar, i: number, large = false, className?: string) => (
    <Pillar key={p.id} pillar={p} index={i} large={large} state={!lit ? "rest" : lit.includes(p.id) ? "lit" : "dim"} className={className} />
  );
  const column = (y: MotionValue<number>, className: string, children: ReactNode) => (
    <motion.div className={className} style={drift ? { y } : undefined}>
      {children}
    </motion.div>
  );

  const hoverOn = (time: string) => (e: PointerEvent) => {
    if (e.pointerType === "mouse") setHover(time);
  };
  const hoverOff = (e: PointerEvent) => {
    if (e.pointerType === "mouse") setHover(null);
  };

  return (
    <>
      <div ref={spreadRef}>
        {/* Spread one: the lead pillar, and a staggered pair */}
        <div className="mt-20 grid gap-x-8 gap-y-14 lg:grid-cols-12">
          {column(slow, "lg:col-span-6", card(lead, 0, true))}
          {column(
            fast,
            "grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:col-span-5 lg:col-start-8 lg:self-end",
            <>
              {card(a, 1)}
              {card(b, 2, false, "sm:mt-24")}
            </>,
          )}
        </div>

        {/* Spread two, mirrored: a pair, then the feature */}
        <div className="mt-24 grid gap-x-8 gap-y-14 lg:grid-cols-12">
          {column(
            slow,
            "grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:col-span-5",
            <>
              {card(c, 3, false, "sm:mt-24")}
              {card(d, 4)}
            </>,
          )}
          {column(fast, "lg:col-span-6 lg:col-start-7", card(feature, 5, true))}
        </div>
      </div>

      {/* The daily rhythm, as a controller */}
      <div className="mt-36">
        <div className="flex items-baseline justify-between gap-6">
          <h3 className="spec text-[11px] uppercase tracking-[0.24em] text-stone-muted">Daily Rhythm · A day at Sukoon</h3>
          <button type="button" onClick={() => setPinned(null)} disabled={!pinned} className="spec text-[11px] uppercase tracking-[0.2em] text-stone-muted transition-colors enabled:hover:text-alabaster disabled:opacity-50">
            {pinned ? "Show all day" : "06:00 → 21:00"}
          </button>
        </div>
        <ol aria-label="Daily rhythm" className="mt-6 grid snap-x snap-mandatory auto-cols-[78%] grid-flow-col overflow-x-auto border-y border-alabaster/15 sm:auto-cols-[45%] lg:auto-cols-fr lg:overflow-visible" onPointerLeave={hoverOff}>
          {rhythm.map((m) => {
            const on = moment?.time === m.time;
            return (
              <li key={m.time} className="relative snap-start border-l border-alabaster/15 first:border-l-0">
                {on && <motion.span layoutId="rhythm-indicator" aria-hidden="true" className="absolute inset-x-0 -top-px h-[2px] bg-bronze" transition={{ duration: 0.6, ease: easeArchitectural }} />}
                <button
                  type="button"
                  aria-pressed={pinned === m.time}
                  onClick={() => setPinned((p) => (p === m.time ? null : m.time))}
                  onPointerEnter={hoverOn(m.time)}
                  onFocus={() => setHover(m.time)}
                  onBlur={() => setHover(null)}
                  className={cx("block h-full w-full px-5 py-7 text-left transition-opacity duration-500 lg:px-6", moment && !on && "opacity-55")}
                >
                  <span className="spec flex items-center gap-3 text-sm">
                    <span aria-hidden="true" className={cx("h-px bg-bronze transition-[width] duration-500", on ? "w-8" : "w-4")} />
                    {m.time}
                  </span>
                  <span className="mt-3 block font-display text-xl font-light">{m.title}</span>
                  <span className="mt-2 block text-xs leading-relaxed text-alabaster/70">{m.detail}</span>
                </button>
              </li>
            );
          })}
        </ol>
        <div className="mt-5 min-h-[1.5rem]" aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p key={moment?.time ?? "all"} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.4, ease: easeArchitectural }} className="spec text-[11px] uppercase tracking-[0.18em] text-stone-muted">
              {moment ? (
                <>
                  <span className="text-bronze">{moment.time}</span> · {moment.title} · uses {moment.pillars.map((id) => pillars.find((p) => p.id === id)?.name).filter(Boolean).join(" + ")}
                </>
              ) : (
                "All day · choose a moment to see the pillars it uses"
              )}
            </motion.p>
          </AnimatePresence>
          {chosen && <span className="sr-only">Pinned: {chosen.title}</span>}
        </div>
      </div>
    </>
  );
}

function Pillar({ pillar, index, large, state, className }: { pillar: SpreadPillar; index: number; large?: boolean; state: "rest" | "lit" | "dim"; className?: string }) {
  return (
    <article className={cx("transition-opacity duration-700 ease-architectural", state === "dim" && "opacity-40", className)}>
      <div className="relative">
        <CurtainImage className="aspect-[4/5]" parallax={large ? 6 : 0} delay={large ? 0 : 120}>
          {pillar.plate}
        </CurtainImage>
        <span aria-hidden="true" className={cx("pointer-events-none absolute inset-0 border border-bronze transition-opacity duration-700", state === "lit" ? "opacity-100" : "opacity-0")} />
      </div>
      <div className={cx("mt-6 flex items-baseline justify-between gap-4 border-b pb-4 transition-colors duration-700", state === "lit" ? "border-bronze/70" : "border-alabaster/15")}>
        <h3 className={cx("flex items-baseline gap-4 font-display font-light", large ? "text-3xl md:text-4xl" : "text-2xl")}>
          <span className={cx("spec text-[11px] transition-colors duration-700", state === "lit" ? "text-bronze" : "text-stone-muted")}>{idx(index)}</span>
          {pillar.name}
        </h3>
        <span className="spec shrink-0 text-[10px] uppercase tracking-[0.18em] text-stone-muted">{pillar.where}</span>
      </div>
      <p className={cx("mt-4 leading-relaxed text-alabaster/80", large ? "max-w-xl text-[15px]" : "text-sm")}>{pillar.summary}</p>
      <p className="spec mt-3 text-[11px] text-stone-muted">{pillar.spec}</p>
    </article>
  );
}
