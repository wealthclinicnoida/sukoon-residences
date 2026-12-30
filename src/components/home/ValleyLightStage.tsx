"use client";

import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useTransform,
  type AnimationPlaybackControls,
  type MotionValue,
} from "framer-motion";
import { Undo2 } from "lucide-react";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { easeArchitectural } from "@/lib/tokens";
import { cx } from "@/lib/cx";
import { LiveWeatherStrip } from "./LiveWeatherStrip";
import { useTownWeather } from "./useTownWeather";
import { WeatherAtmosphere } from "./WeatherAtmosphere";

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
  credit: {
    author: string;
    source: string;
    license: string;
    url: string;
    licenceUrl: string;
  };
}

const DAY = 24 * 60;
const TICKS = Array.from({ length: 9 }, (_, i) => i * 3);
const kelvinFmt = new Intl.NumberFormat("en-IN");

/** Track position (0–1 of the day) → position between stops (0 … n-1), piecewise linear. */
function toStopSpace(v: number, stops: readonly number[]): number {
  if (v <= stops[0]) return 0;
  for (let i = 0; i < stops.length - 1; i++) {
    if (v <= stops[i + 1])
      return i + (v - stops[i]) / (stops[i + 1] - stops[i]);
  }
  return stops.length - 1;
}

/** Layer `index` crossfades in as the track passes from the previous stop to its own. */
function Crossfade({
  t,
  index,
  className,
  children,
  hidden,
}: {
  t: MotionValue<number>;
  index: number;
  className?: string;
  children?: ReactNode;
  hidden?: boolean;
}) {
  const opacity = useTransform(t, (v) =>
    index === 0 ? 1 : Math.min(1, Math.max(0, v - (index - 1))),
  );
  return (
    <motion.div
      aria-hidden={hidden || undefined}
      className={className}
      style={{ opacity }}
    >
      {children}
    </motion.div>
  );
}

interface ValleyLightStageProps {
  hours: readonly ValleyHour[];
  plates: readonly ReactNode[];
  note: string;
  /** Server-rendered eyebrow, title and line, laid over the top of the stage. */
  intro: ReactNode;
}

/**
 * "24-Hour Valley Light": one full-bleed stage holding the four view photographs, layered
 * and crossfaded by opacity as a minimal floating scrubber moves along a 24-hour track.
 * Drag the thumb (or anywhere on the track), click an hour, or use the arrow keys on the
 * slider; release snaps to the nearest hour. The large time, the Kelvin swatch, the bronze
 * underline and the observation line follow. Pointer drags keep vertical page scrolling on
 * touch. Credits and the placeholder note run along its foot.
 *
 * Live weather: a town-level readout runs across the top; when the first reading arrives
 * (and until the visitor touches the scrubber) the stage glides to the photograph closest
 * to the live sky, a light tone grade and an atmosphere layer follow the conditions, and
 * once the visitor scrubs away a hairline "Back to live" returns to it. Manual always wins.
 */
export function ValleyLightStage({
  hours,
  plates,
  note,
  intro,
}: ValleyLightStageProps) {
  const reduced = usePrefersReducedMotion();
  const weather = useTownWeather();
  const stops = hours.map((h) => h.minutes / DAY);
  const [active, setActive] = useState(0);
  const [manual, setManual] = useState(false);
  const [announce, setAnnounce] = useState("");
  const p = useMotionValue(stops[0]);
  const t = useTransform(p, (v) => toStopSpace(v, stops));
  const thumbX = useTransform(p, (v) => `${v * 100}%`);
  const trackRef = useRef<HTMLDivElement>(null);
  const anim = useRef<AnimationPlaybackControls | null>(null);
  const gliding = useRef(false);
  const dragging = useRef(false);
  const target = useRef(0);

  const meaning = weather.meaning;
  const liveIndex = meaning ? hours.findIndex((h) => h.id === meaning.stop) : -1;
  const awayFromLive = liveIndex >= 0 && manual && active !== liveIndex;
  const mode = !weather.reading ? "static" : awayFromLive ? "manual" : "live";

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
    target.current = index;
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

  // Follow the live sky until the visitor takes over (and again after "Back to live").
  const followLive = useEffectEvent((index: number) => {
    if (target.current === index && (gliding.current || active === index)) return;
    go(index);
  });
  useEffect(() => {
    if (manual || liveIndex < 0) return;
    const id = requestAnimationFrame(() => followLive(liveIndex));
    return () => cancelAnimationFrame(id);
  }, [manual, liveIndex]);

  /** Any direct choice by the visitor. */
  const pick = (i: number) => {
    setManual(true);
    go(i);
  };
  const backToLive = (event: MouseEvent<HTMLButtonElement>) => {
    if (liveIndex < 0 || !meaning) return;
    // The button unmounts once we're live again: hand focus to the slider so a
    // keyboard visitor keeps their place instead of dropping to <body>.
    if (document.activeElement === event.currentTarget) {
      event.currentTarget
        .closest("[data-valley-stage]")
        ?.querySelector<HTMLElement>('[role="slider"]')
        ?.focus({ preventScroll: true });
    }
    setManual(false);
    go(liveIndex);
    const h = hours[liveIndex];
    setAnnounce(`Back to live: ${h.time}, ${h.label}, ${meaning.reason}.`);
  };

  const fromPointer = (clientX: number) => {
    const box = trackRef.current?.getBoundingClientRect();
    if (!box) return;
    p.set(
      Math.min(1, Math.max(0, (clientX - box.left) / Math.max(1, box.width))),
    );
  };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    anim.current?.stop();
    gliding.current = false;
    dragging.current = true;
    setManual(true);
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
    const next: Record<string, number> = {
      ArrowRight: active + 1,
      ArrowUp: active + 1,
      PageUp: active + 1,
      ArrowLeft: active - 1,
      ArrowDown: active - 1,
      PageDown: active - 1,
      Home: 0,
      End: hours.length - 1,
    };
    if (!(e.key in next)) return;
    e.preventDefault();
    pick(next[e.key]);
  };

  const hour = hours[active];
  const liveHour = liveIndex >= 0 ? hours[liveIndex] : null;

  return (
    <div>
      <div
        data-valley-stage=""
        data-mode={mode}
        data-sky={meaning?.sky}
        data-daypart={meaning?.daypart}
        data-haze={
          meaning && meaning.sky !== "fog" && (weather.atmosphere?.mist ?? 0) >= 0.3
            ? ""
            : undefined
        }
        data-live-stop={meaning?.stop}
        className="relative h-[max(82svh,48rem)] overflow-hidden bg-navy-panel md:h-[max(84svh,44rem)]"
      >
        {plates.map((plate, i) => (
          <Crossfade
            key={hours[i]?.id ?? i}
            t={t}
            index={i}
            hidden={i !== active}
            className="absolute inset-0"
          >
            {plate}
          </Crossfade>
        ))}
        {/* Tone grade for the live conditions: light veils, opacity only. */}
        <div aria-hidden="true" className="view-wx-veil view-wx-veil-slate" />
        <div aria-hidden="true" className="view-wx-veil view-wx-veil-fog" />
        <div aria-hidden="true" className="view-wx-veil view-wx-veil-golden" />
        <div aria-hidden="true" className="view-wx-veil view-wx-veil-night" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-3/5 bg-linear-to-b from-navy-deep via-navy-deep/50 to-transparent md:h-1/2"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-t from-navy-deep/90 via-navy-deep/45 to-transparent"
        />
        <WeatherAtmosphere variant="stage" timeOfDay={mode === "live"} />

        <div className="absolute inset-x-0 top-0">
          <div className="mx-auto max-w-[1600px] px-5 pt-24 md:px-10 md:pt-28">
            <LiveWeatherStrip weather={weather} />
            <div className="mt-6 [text-shadow:0_1px_14px_rgb(7_18_36/0.6)] md:mt-8">{intro}</div>
          </div>
        </div>

        <div className="absolute inset-x-0 bottom-0">
          <div className="mx-auto max-w-[1600px] px-5 pb-5 md:px-10 md:pb-8">
            <p className="sr-only" aria-live="polite">
              {announce}
            </p>
            <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
              <div>
                <div className="flex flex-wrap items-end gap-x-7 gap-y-3 md:gap-x-9">
                  <div aria-hidden="true">
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.p
                        key={hour.id}
                        initial={{ opacity: 0, y: 18 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -14 }}
                        transition={{ duration: 0.55, ease: easeArchitectural }}
                        className="flex flex-wrap items-baseline gap-x-5 gap-y-1 md:gap-x-7"
                      >
                        <span className="font-display text-[clamp(4rem,11vw,10rem)] leading-[0.8] font-light tracking-[-0.03em] text-alabaster [font-variant-numeric:lining-nums_tabular-nums]">
                          {hour.time}
                        </span>
                        <span className="font-display text-[clamp(1.4rem,2.8vw,2.5rem)] font-light italic text-alabaster/90">
                          {hour.label}
                        </span>
                      </motion.p>
                    </AnimatePresence>
                  </div>
                  {/* Beside the hour: the live match, or the way back to it. */}
                  {awayFromLive && liveHour ? (
                    <button
                      type="button"
                      data-back-to-live=""
                      onClick={backToLive}
                      className="view-wx-back spec md:mb-2"
                    >
                      <Undo2 aria-hidden="true" className="size-3.5" strokeWidth={1.25} />
                      Back to live
                      <span className="tracking-[0.1em] text-alabaster/60">
                        {liveHour.time}
                      </span>
                    </button>
                  ) : liveHour && meaning ? (
                    <p
                      className="view-wx-match spec md:mb-3"
                      title="The photograph closest to the live sky over Narendra Nagar"
                    >
                      <span aria-hidden="true" className="view-wx-match-mark" />
                      {weather.preview ? "Preview match" : "Live sky match"}
                      <span className="tracking-[0.12em] text-alabaster/60">
                        · {meaning.reason}
                      </span>
                    </p>
                  ) : null}
                </div>
                <div aria-hidden="true">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.p
                      key={hour.id}
                      initial={{ opacity: 0, y: 18 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -14 }}
                      transition={{ duration: 0.55, ease: easeArchitectural }}
                      className="mt-3 max-w-xl font-display text-lg leading-snug font-light italic text-alabaster/80 md:text-xl"
                    >
                      {hour.body}
                    </motion.p>
                  </AnimatePresence>
                </div>
              </div>
              <p className="spec hidden shrink-0 text-right text-[10px] leading-relaxed text-alabaster/75 md:block">
                Photograph:{" "}
                <a
                  href={hour.credit.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline-offset-2 hover:text-alabaster hover:underline"
                >
                  {hour.credit.author}
                </a>
                ,{" "}
                <a
                  href={hour.credit.licenceUrl}
                  target="_blank"
                  rel="noopener noreferrer license"
                  className="underline-offset-2 hover:text-alabaster hover:underline"
                >
                  {hour.credit.license}
                </a>
              </p>
            </div>
            <Controls
              hours={hours}
              active={active}
              go={pick}
              p={p}
              t={t}
              thumbX={thumbX}
              trackRef={trackRef}
              handlers={{
                onPointerDown,
                onPointerMove,
                onPointerUp,
                onKeyDown,
              }}
            />
          </div>
        </div>
      </div>

      <div className="mx-auto flex max-w-[1600px] flex-col gap-3 px-5 py-6 md:flex-row md:items-start md:justify-between md:px-10">
        <p className="max-w-md text-xs leading-relaxed text-stone-muted">
          {note}
        </p>
        <ul
          className="spec flex flex-wrap gap-x-5 gap-y-1 text-[10px] text-stone-muted md:justify-end"
          aria-label="Photograph credits"
        >
          {hours.map((h) => (
            <li key={h.id}>
              {h.time}{" "}
              <a
                href={h.credit.url}
                target="_blank"
                rel="noopener noreferrer"
                className="underline-offset-2 hover:text-alabaster hover:underline"
              >
                {h.credit.author}
              </a>{" "}
              ·{" "}
              <a
                href={h.credit.licenceUrl}
                target="_blank"
                rel="noopener noreferrer license"
                className="underline-offset-2 hover:text-alabaster hover:underline"
              >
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

/** The floating scrubber: Kelvin swatch, a hairline 24-hour track and thumb, and the four hour stops. */
function Controls({
  hours,
  active,
  go,
  p,
  t,
  thumbX,
  trackRef,
  handlers,
}: ControlsProps) {
  const hour = hours[active];
  return (
    <div className="mt-6 md:mt-8">
      <div className="flex items-center gap-4 md:gap-6">
        <div className="flex shrink-0 items-center gap-3" aria-hidden="true">
          <span className="relative block size-3 border border-alabaster/50">
            {hours.map((h, i) => (
              <Crossfade
                key={h.id}
                t={t}
                index={i}
                className="absolute inset-0"
              >
                <span
                  className="block size-full"
                  style={{ backgroundColor: h.swatch }}
                />
              </Crossfade>
            ))}
          </span>
          <span className="spec hidden w-[7.5rem] text-[10px] uppercase tracking-[0.16em] text-alabaster/75 sm:block">
            ≈ {kelvinFmt.format(hour.kelvin)} K · light
          </span>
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
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-1/2 h-px bg-alabaster/30"
          />
          <motion.span
            aria-hidden="true"
            className="absolute inset-x-0 top-1/2 h-px origin-left bg-bronze"
            style={{ scaleX: p }}
          />
          {TICKS.map((h) => (
            <span
              key={h}
              aria-hidden="true"
              className="absolute top-1/2 h-2 w-px -translate-y-1/2 bg-alabaster/35"
              style={{ left: `${(h / 24) * 100}%` }}
            />
          ))}
          {hours.map((h, i) => (
            <span
              key={h.id}
              aria-hidden="true"
              className={cx(
                "absolute top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 transition-colors duration-500",
                i === active ? "bg-bronze" : "bg-alabaster/70",
              )}
              style={{ left: `${(h.minutes / DAY) * 100}%` }}
            />
          ))}
          <motion.div
            className="pointer-events-none absolute inset-0"
            style={{ x: thumbX }}
          >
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
              className="pointer-events-auto absolute top-1/2 left-0 grid size-6 -translate-x-1/2 -translate-y-1/2 cursor-grab place-items-center border border-alabaster bg-navy-deep/80 active:cursor-grabbing"
            >
              <span aria-hidden="true" className="h-3 w-px bg-bronze" />
            </div>
          </motion.div>
        </div>
      </div>

      <div
        role="group"
        aria-label="Hours"
        className="mt-2 grid grid-cols-4 border-t border-alabaster/20 sm:ml-[calc(0.75rem+1.5rem+7.5rem+0.75rem)]"
      >
        {hours.map((h, i) => {
          const on = i === active;
          return (
            <button
              key={h.id}
              type="button"
              aria-pressed={on}
              onClick={() => go(i)}
              className={cx(
                "relative py-3 pr-2 text-left transition-colors duration-500",
                on
                  ? "text-alabaster"
                  : "text-alabaster/65 hover:text-alabaster",
              )}
            >
              {on && (
                <motion.span
                  layoutId="valley-hour-underline"
                  aria-hidden="true"
                  className="absolute inset-x-0 -top-px h-[2px] bg-bronze"
                  transition={{ duration: 0.7, ease: easeArchitectural }}
                />
              )}
              <span className="spec block text-[11px]">{h.time}</span>
              <span className="mt-0.5 block truncate text-[10px] uppercase tracking-[0.16em] max-sm:hidden">
                {h.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
