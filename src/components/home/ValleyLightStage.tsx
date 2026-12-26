"use client";

import { animate, AnimatePresence, motion, useMotionValue, useMotionValueEvent, useTransform, type AnimationPlaybackControls, type MotionValue } from "framer-motion";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from "react";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { easeArchitectural } from "@/lib/tokens";
import { cx } from "@/lib/cx";

export interface ValleyHour {
  id: string;
  /** "05:45". */
  time: string;
  /** Minutes after midnight, for the 24-hour track. */
  minutes: number;
  label: string;
  /** One-line observation. */
  body: string;
  /** Indicative colour temperature of the ambient light, K. */
  kelvin: number;
  /** Swatch colour for that temperature. */
  swatch: string;
  credit: { author: string; source: string; license: string; url: string; licenceUrl: string };
}

const DAY = 24 * 60;
const TICKS = Array.from({ length: 9 }, (_, i) => i * 3);
const kelvinFmt = new Intl.NumberFormat("en-IN");

/** Track position (0–1 of the day) → position between stops (0 … n-1), piecewise linear. */
function toStopSpace(v: number, stops: readonly number[]): number {
  if (v <= stops[0]) return 0;
  for (let i = 0; i < stops.length - 1; i++) {
    if (v <= stops[i + 1]) return i + (v - stops[i]) / (stops[i + 1] - stops[i]);
  }
  return stops.length - 1;
}

/** Layer `index` crossfades in as the track passes from the previous stop to its own. */
function Crossfade({ t, index, className, children, hidden }: { t: MotionValue<number>; index: number; className?: string; children?: ReactNode; hidden?: boolean }) {
  const opacity = useTransform(t, (v) => (index === 0 ? 1 : Math.min(1, Math.max(0, v - (index - 1)))));
  return (
    <motion.div aria-hidden={hidden || undefined} className={className} style={{ opacity }}>
      {children}
    </motion.div>
  );
}

/**
 * "24-Hour Valley Light": one full-bleed stage holding the four view photographs, layered
 * and crossfaded by opacity as a daylight scrubber moves along a 24-hour track. Drag the
 * thumb (or anywhere on the track), click an hour, or use the arrow keys on the slider;
 * release snaps to the nearest hour. The bronze underline, the ambient-light swatch and
 * the observation line follow. Pointer drags keep vertical page scrolling on touch.
 */
export function ValleyLightStage({ hours, plates, note }: { hours: readonly ValleyHour[]; plates: readonly ReactNode[]; note: string }) {
  const reduced = usePrefersReducedMotion();
  const stops = hours.map((h) => h.minutes / DAY);
  const [active, setActive] = useState(0);
  const p = useMotionValue(stops[0]);
  const t = useTransform(p, (v) => toStopSpace(v, stops));
  const thumbX = useTransform(p, (v) => `${v * 100}%`);
  const trackRef = useRef<HTMLDivElement>(null);
  const anim = useRef<AnimationPlaybackControls | null>(null);
  const gliding = useRef(false);
  const dragging = useRef(false);

  // While dragging, the nearest hour follows the thumb; a click-glide sets it up front.
  useMotionValueEvent(t, "change", (v) => {
    if (gliding.current) return;
    const nearest = Math.round(v);
    setActive((a) => (a === nearest ? a : nearest));
  });

  useEffect(() => () => anim.current?.stop(), []);

  const go = (i: number) => {
    const index = Math.max(0, Math.min(hours.length - 1, i));
    anim.current?.stop();
    setActive(index);
    if (reduced) {
      p.set(stops[index]);
      return;
    }
    gliding.current = true;
    anim.current = animate(p, stops[index], {
      duration: 1.3,
      ease: easeArchitectural,
      onComplete: () => {
        gliding.current = false;
      },
    });
  };

  const fromPointer = (clientX: number) => {
    const box = trackRef.current?.getBoundingClientRect();
    if (!box) return;
    p.set(Math.min(1, Math.max(0, (clientX - box.left) / Math.max(1, box.width))));
  };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    anim.current?.stop();
    gliding.current = false;
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    fromPointer(e.clientX);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging.current) fromPointer(e.clientX);
  };
  const onPointerUp = () => {
    if (!dragging.current) return;
    dragging.current = false;
    const v = p.get();
    let nearest = 0;
    stops.forEach((s, i) => {
      if (Math.abs(s - v) < Math.abs(stops[nearest] - v)) nearest = i;
    });
    go(nearest);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const next: Record<string, number> = { ArrowRight: active + 1, ArrowUp: active + 1, PageUp: active + 1, ArrowLeft: active - 1, ArrowDown: active - 1, PageDown: active - 1, Home: 0, End: hours.length - 1 };
    if (!(e.key in next)) return;
    e.preventDefault();
    go(next[e.key]);
  };

  const hour = hours[active];

  return (
    <div>
      {/* One control bar: overlaid on the stage on desktops, stacked below it on tablets and phones. */}
      <div className="relative">
      <div className="relative aspect-[4/3] overflow-hidden bg-navy-panel sm:aspect-[16/9] lg:aspect-[21/9]">
        {plates.map((plate, i) => (
          <Crossfade key={hours[i]?.id ?? i} t={t} index={i} hidden={i !== active} className="absolute inset-0">
            {plate}
          </Crossfade>
        ))}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-2/5 bg-linear-to-b from-navy-deep/70 to-transparent" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-navy-deep/80 to-transparent" />

        <div aria-hidden="true" className="absolute top-5 left-5 md:top-8 md:left-10">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p key={hour.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.5, ease: easeArchitectural }} className="flex items-baseline gap-4">
              <span className="spec text-[clamp(1.75rem,4vw,3.5rem)] leading-none font-light text-alabaster">{hour.time}</span>
              <span className="font-display text-[clamp(1.25rem,2.4vw,2rem)] font-light italic text-alabaster/90">{hour.label}</span>
            </motion.p>
          </AnimatePresence>
        </div>

        <p className="spec absolute top-5 right-5 hidden max-w-[16rem] text-right text-[10px] leading-relaxed text-alabaster/80 md:top-8 md:right-10 md:block">
          Photograph:{" "}
          <a href={hour.credit.url} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:text-alabaster hover:underline">
            {hour.credit.author}
          </a>
          ,{" "}
          <a href={hour.credit.licenceUrl} target="_blank" rel="noopener noreferrer license" className="underline-offset-2 hover:text-alabaster hover:underline">
            {hour.credit.license}
          </a>
        </p>

      </div>
      <div className="lg:absolute lg:inset-x-0 lg:bottom-0">
        <Controls hours={hours} active={active} go={go} p={p} t={t} thumbX={thumbX} trackRef={trackRef} handlers={{ onPointerDown, onPointerMove, onPointerUp, onKeyDown }} />
      </div>
      </div>

      <div className="mx-auto mt-6 flex max-w-[1600px] flex-col gap-3 px-5 md:flex-row md:items-start md:justify-between md:px-10">
        <p className="max-w-md text-xs leading-relaxed text-stone-muted">{note}</p>
        <ul className="spec flex flex-wrap gap-x-5 gap-y-1 text-[10px] text-stone-muted md:justify-end" aria-label="Photograph credits">
          {hours.map((h) => (
            <li key={h.id}>
              {h.time}{" "}
              <a href={h.credit.url} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:text-alabaster hover:underline">
                {h.credit.author}
              </a>{" "}
              ·{" "}
              <a href={h.credit.licenceUrl} target="_blank" rel="noopener noreferrer license" className="underline-offset-2 hover:text-alabaster hover:underline">
                {h.credit.license}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

interface ControlsProps {
  hours: readonly ValleyHour[];
  active: number;
  go: (i: number) => void;
  p: MotionValue<number>;
  t: MotionValue<number>;
  thumbX: MotionValue<string>;
  trackRef: RefObject<HTMLDivElement | null>;
  handlers: {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => void;
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => void;
    onPointerUp: () => void;
    onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => void;
  };
}

/** The frosted navy control bar: ambient-light swatch, 24-hour track and thumb, hour stops, observation. */
function Controls({ hours, active, go, p, t, thumbX, trackRef, handlers }: ControlsProps) {
  const hour = hours[active];
  return (
    <div data-tone="navy" className="border-t border-hairline-dark bg-navy-deep/75 px-5 pt-5 pb-4 backdrop-blur-md md:px-10 md:pt-6">
      <div className="mx-auto max-w-[1600px]">
        <div className="flex items-center gap-5">
          <div className="flex shrink-0 items-center gap-3" aria-hidden="true">
            <span className="relative block size-3 border border-alabaster/40">
              {hours.map((h, i) => (
                <Crossfade key={h.id} t={t} index={i} className="absolute inset-0">
                  <span className="block size-full" style={{ backgroundColor: h.swatch }} />
                </Crossfade>
              ))}
            </span>
            <span className="spec hidden w-[7.5rem] text-[10px] uppercase tracking-[0.16em] text-stone-muted sm:block">≈ {kelvinFmt.format(hour.kelvin)} K · light</span>
          </div>

          <div
            ref={trackRef}
            className="relative h-10 flex-1 cursor-ew-resize touch-pan-y select-none"
            onPointerDown={handlers.onPointerDown}
            onPointerMove={handlers.onPointerMove}
            onPointerUp={handlers.onPointerUp}
            onPointerCancel={handlers.onPointerUp}
            data-cursor="drag"
          >
            <span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-px bg-alabaster/25" />
            <motion.span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-px origin-left bg-bronze" style={{ scaleX: p }} />
            {TICKS.map((h) => (
              <span key={h} aria-hidden="true" className="absolute top-1/2 h-2 w-px -translate-y-1/2 bg-alabaster/30" style={{ left: `${(h / 24) * 100}%` }} />
            ))}
            {hours.map((h, i) => (
              <span key={h.id} aria-hidden="true" className={cx("absolute top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 transition-colors duration-500", i === active ? "bg-bronze" : "bg-alabaster/60")} style={{ left: `${(h.minutes / DAY) * 100}%` }} />
            ))}
            <motion.div className="pointer-events-none absolute inset-0" style={{ x: thumbX }}>
              <div
                role="slider"
                tabIndex={0}
                aria-label="Time of day"
                aria-orientation="horizontal"
                aria-valuemin={0}
                aria-valuemax={hours.length - 1}
                aria-valuenow={active}
                aria-valuetext={`${hour.time}, ${hour.label}`}
                onKeyDown={handlers.onKeyDown}
                className="pointer-events-auto absolute top-1/2 left-0 grid size-6 -translate-x-1/2 -translate-y-1/2 cursor-grab place-items-center border border-alabaster bg-navy-deep active:cursor-grabbing"
              >
                <span aria-hidden="true" className="h-3 w-px bg-bronze" />
              </div>
            </motion.div>
          </div>
        </div>

        <div aria-hidden="true" className="spec relative mt-1 ml-[calc(0.75rem+1.25rem)] h-3 text-[9px] text-stone-muted sm:ml-[calc(0.75rem+1.25rem+7.5rem+0.75rem)]">
          {[0, 6, 12, 18, 24].map((h) => (
            <span key={h} className="absolute -translate-x-1/2" style={{ left: `${(h / 24) * 100}%` }}>
              {String(h).padStart(2, "0")}:00
            </span>
          ))}
        </div>

        <div role="group" aria-label="Hours" className="mt-4 grid grid-cols-4 border-t border-hairline-dark">
          {hours.map((h, i) => {
            const on = i === active;
            return (
              <button key={h.id} type="button" aria-pressed={on} onClick={() => go(i)} className={cx("relative py-3 pr-2 text-left transition-colors duration-500", on ? "text-alabaster" : "text-alabaster/60 hover:text-alabaster")}>
                {on && <motion.span layoutId="valley-hour-underline" aria-hidden="true" className="absolute inset-x-0 -top-px h-[2px] bg-bronze" transition={{ duration: 0.7, ease: easeArchitectural }} />}
                <span className="spec block text-[11px]">{h.time}</span>
                <span className="mt-0.5 block truncate text-[11px] uppercase tracking-[0.16em] max-sm:hidden">{h.label}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-2 min-h-[2.5rem]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p key={hour.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.45, ease: easeArchitectural }} className="font-display text-lg leading-snug font-light italic text-alabaster/90 md:text-xl">
              {hour.body}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
