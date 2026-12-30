"use client";

import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "framer-motion";
import { RotateCcw, RotateCw } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { Route } from "next";
import { Fragment, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { useMediaQuery, usePrefersReducedMotion } from "@/lib/hooks";
import { easeArchitectural } from "@/lib/tokens";
import { cx } from "@/lib/cx";
import { WEATHER_OPTIONS, type WeatherId } from "@/data/weather-options";
import { MASSING_SKY, MASSING_WEATHER } from "./massing-sky";
import type { MassingControl, MassingData, PortalHotspot } from "./PortalMassing";

const WEATHER_LABELS = WEATHER_OPTIONS.map((o) => o.label);

// WebGL is client-only and heavy: load the chunk only when the frame nears the viewport.
const PortalMassing = dynamic(() => import("./PortalMassing").then((m) => m.PortalMassing), { ssr: false, loading: () => null });

export interface PortalLegendItem {
  id: string;
  index: number;
  label: string;
  caption: string;
  href: Route;
  level: string;
}

export interface PortalStripItem {
  key: string;
  label: string;
  levels: readonly string[];
  detail: string;
}

interface PortalTeaserProps {
  massing: MassingData;
  hotspots: PortalHotspot[];
  legend: readonly PortalLegendItem[];
  strip: readonly PortalStripItem[];
  /** Server-rendered SVG elevation, shown until (or instead of) WebGL. */
  poster: ReactNode;
}

const YAW_LIMIT = 80;
const YAW_STEP = 20;
const DRAG_THRESHOLD = 6;
const clampYaw = (v: number) => Math.max(-YAW_LIMIT, Math.min(YAW_LIMIT, v));

/** A strip key ("F1-F4") or a legend key ("hs:residences") → the level ids it lights. */
function levelsFor(key: string | null, strip: readonly PortalStripItem[], legend: readonly PortalLegendItem[]): readonly string[] | null {
  if (!key) return null;
  const s = strip.find((x) => x.key === key);
  if (s) return s.levels;
  const h = legend.find((x) => `hs:${x.id}` === key);
  return h ? [h.level] : null;
}

/**
 * The 360° portal frame. An SVG section poster first; once the frame nears the viewport,
 * a live three.js massing model crossfades in, with:
 * - an Assembled / Exploded hairline toggle that opens the 2B + 5F stack level by level
 *   (revealing the B1 terrace and the F5 mezzanine loft); on desktops the stack eases open
 *   a touch as the frame crosses the viewport, until the visitor chooses;
 * - drag (or the rotate buttons and arrow keys) to orbit, keeping vertical page scroll;
 * - a B2 · B1 · F1–F4 · F5 strip and the hotspot legend below: hover or focus glows that
 *   level bronze and tilts the camera toward it; the strip also pins on click.
 * Controls render only once the model is live; the legend links work either way.
 */
export function PortalTeaser({ massing, hotspots, legend, strip, poster }: PortalTeaserProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const controlRef = useRef<MassingControl>({ explode: 0, nudge: 0, focus: null, yaw: 0, steered: false, dusk: 0, weather: "clear", wake: () => {} });
  const drag = useRef<{ id: number; x: number; yaw: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  const [exploded, setExploded] = useState(false);
  const [dusk, setDusk] = useState(false);
  const [weather, setWeather] = useState<WeatherId>("clear");
  const [chosen, setChosen] = useState(false);
  const [steered, setSteered] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const desktop = useMediaQuery("(min-width: 1024px)");
  const reduced = usePrefersReducedMotion();

  const focusKey = hover ?? pinned;
  const focusLevels = levelsFor(focusKey, strip, legend);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        io.disconnect();
      },
      { rootMargin: "600px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Push UI state into the render loop's steering.
  useEffect(() => {
    const c = controlRef.current;
    c.focus = levelsFor(focusKey, strip, legend);
    c.wake();
  }, [focusKey, strip, legend]);

  useEffect(() => {
    const c = controlRef.current;
    c.explode = exploded ? 1 : 0;
    c.wake();
  }, [exploded]);

  useEffect(() => {
    const c = controlRef.current;
    c.dusk = dusk ? 1 : 0;
    c.wake();
  }, [dusk]);

  useEffect(() => {
    const c = controlRef.current;
    c.weather = weather;
    c.wake();
  }, [weather]);

  // Desktop hint: the stack eases open a little as the frame crosses the viewport.
  const { scrollYProgress } = useScroll({ target: frameRef, offset: ["start end", "end start"] });
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    const c = controlRef.current;
    const nudge = desktop && !chosen && !reduced ? Math.sin(Math.PI * Math.min(1, Math.max(0, v))) * 0.3 : 0;
    if (Math.abs(nudge - c.nudge) < 1e-4) return;
    c.nudge = nudge;
    c.wake();
  });

  const choose = (open: boolean) => {
    setChosen(true);
    setExploded(open);
    controlRef.current.nudge = 0;
  };

  const orbit = (yaw: number) => {
    const c = controlRef.current;
    c.yaw = clampYaw(yaw);
    c.steered = true;
    setSteered(true);
    c.wake();
  };
  const resetView = () => {
    const c = controlRef.current;
    c.yaw = 0;
    c.steered = false;
    setSteered(false);
    c.wake();
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    suppressClick.current = false;
    if (!ready || e.button !== 0) return;
    drag.current = { id: e.pointerId, x: e.clientX, yaw: controlRef.current.yaw, moved: false };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    if (!d.moved) {
      if (Math.abs(dx) < DRAG_THRESHOLD) return;
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    orbit(d.yaw + dx * 0.3);
  };
  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (d.moved) suppressClick.current = true;
    drag.current = null;
  };
  // A drag that ends over a beacon must not follow its link.
  const onClickCapture = (e: MouseEvent<HTMLDivElement>) => {
    if (!suppressClick.current) return;
    suppressClick.current = false;
    e.preventDefault();
    e.stopPropagation();
  };
  const onToolbarKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    orbit(controlRef.current.yaw + (e.key === "ArrowLeft" ? -YAW_STEP : YAW_STEP));
  };

  const hoverOn = (key: string) => (e: PointerEvent) => {
    if (e.pointerType === "mouse") setHover(key);
  };
  const hoverOff = (e: PointerEvent) => {
    if (e.pointerType === "mouse") setHover(null);
  };

  const focusStrip = strip.find((x) => x.key === focusKey);
  const focusLegend = legend.find((x) => `hs:${x.id}` === focusKey);
  const caption = focusStrip ? `${focusStrip.label} · ${focusStrip.detail}` : focusLegend ? `${String(focusLegend.index).padStart(2, "0")} · ${focusLegend.label}` : null;

  return (
    <div>
      <div
        ref={frameRef}
        className={cx(
          "relative aspect-[4/5] w-full touch-pan-y overflow-hidden border border-hairline-dark bg-navy-panel select-none sm:aspect-[4/3] md:aspect-[16/9] xl:aspect-[2/1]",
          ready && "cursor-grab active:cursor-grabbing",
        )}
        data-cursor={ready ? "drag" : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClickCapture={onClickCapture}
      >
        {/* Sky behind the transparent canvas: overcast day, or dusk over the ridge. */}
        <div aria-hidden="true" className={cx("absolute inset-0 transition-opacity duration-1000", !ready && "opacity-0")}>
          <div className="absolute inset-0" style={{ backgroundImage: MASSING_SKY.day.backdrop }} />
          <div className={cx("absolute inset-0 transition-opacity duration-[1600ms] ease-architectural", !dusk && "opacity-0")} style={{ backgroundImage: MASSING_SKY.dusk.backdrop }} />
          {/* Mist and rain skies, matched to the scene's fog as it eases (about three seconds). */}
          {(["mist", "rain"] as const).map((w) =>
            (["day", "dusk"] as const).map((t) => (
              <div
                key={`${w}-${t}`}
                className={cx("absolute inset-0 transition-opacity duration-[2800ms] ease-architectural", (weather !== w || dusk !== (t === "dusk")) && "opacity-0")}
                style={{ backgroundImage: MASSING_WEATHER[w][t].backdrop }}
              />
            )),
          )}
        </div>
        <div aria-hidden={ready} className={cx("absolute inset-0 transition-opacity duration-1000 ease-architectural", ready && "pointer-events-none opacity-0")}>
          {poster}
        </div>
        {near && <PortalMassing massing={massing} hotspots={hotspots} onReady={setReady} controlRef={controlRef} />}

        <AnimatePresence>
          {ready && (
            <motion.div
              key="controls"
              className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-2 p-3 md:p-5"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.8, ease: easeArchitectural }}
            >
              <div className="flex flex-wrap gap-2">
                <Toggle label="Model view" options={["Assembled", "Exploded"]} value={exploded ? 1 : 0} onChange={(i) => choose(i === 1)} layoutId="portal-explode-indicator" />
                <Toggle label="Light" options={["Day", "Dusk"]} value={dusk ? 1 : 0} onChange={(i) => setDusk(i === 1)} layoutId="portal-light-indicator" />
                <Toggle
                  label="Weather"
                  options={WEATHER_LABELS}
                  value={WEATHER_OPTIONS.findIndex((o) => o.id === weather)}
                  onChange={(i) => setWeather(WEATHER_OPTIONS[i].id)}
                  layoutId="portal-weather-indicator"
                />
              </div>
              <div role="group" aria-label="Orbit the model (arrow keys rotate)" onKeyDown={onToolbarKey} className="pointer-events-auto flex border border-alabaster/15 bg-navy-deep/70 backdrop-blur-md">
                <button type="button" aria-label="Rotate left" onClick={() => orbit(controlRef.current.yaw - YAW_STEP)} className="grid size-9 place-items-center text-alabaster/70 transition-colors hover:text-alabaster">
                  <RotateCcw className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
                </button>
                <button type="button" aria-label="Rotate right" onClick={() => orbit(controlRef.current.yaw + YAW_STEP)} className="grid size-9 place-items-center border-l border-alabaster/15 text-alabaster/70 transition-colors hover:text-alabaster">
                  <RotateCw className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
                </button>
                <button type="button" onClick={resetView} disabled={!steered} className="spec border-l border-alabaster/15 px-3 text-[10px] uppercase tracking-[0.18em] text-alabaster/70 transition-colors enabled:hover:text-alabaster disabled:opacity-40">
                  Reset
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Level sync strip: B2 · B1 · F1–F4 · F5, with a live caption of what is lit. */}
        <div className="absolute inset-x-3 bottom-3 z-10 flex min-h-11 flex-wrap items-center justify-between gap-x-6 gap-y-1 border border-alabaster/15 bg-navy-deep/70 px-3 py-1.5 backdrop-blur-md md:inset-x-5 md:bottom-5 md:px-4">
          {ready ? (
            <div role="group" aria-label="Highlight a level" className="flex items-center">
              {strip.map((s, i) => {
                const on = focusKey === s.key || (!!focusLegend && s.levels.includes(focusLegend.level));
                return (
                  <Fragment key={s.key}>
                    {i > 0 && (
                      <span aria-hidden="true" className="spec px-0.5 text-[10px] text-bronze/60">
                        ·
                      </span>
                    )}
                    <button
                      type="button"
                      aria-pressed={pinned === s.key}
                      aria-label={`${s.label}: ${s.detail}`}
                      title={s.detail}
                      onPointerEnter={hoverOn(s.key)}
                      onPointerLeave={hoverOff}
                      onFocus={() => setHover(s.key)}
                      onBlur={() => setHover(null)}
                      onClick={() => setPinned((p) => (p === s.key ? null : s.key))}
                      className={cx("spec relative px-2 py-2 text-[11px] uppercase tracking-[0.18em] transition-colors duration-500", on ? "text-bronze" : "text-alabaster/75 hover:text-alabaster")}
                    >
                      {s.label}
                      <span aria-hidden="true" className={cx("absolute inset-x-2 bottom-1 h-px origin-left bg-bronze transition-transform duration-500 ease-architectural", on || pinned === s.key ? "scale-x-100" : "scale-x-0")} />
                    </button>
                  </Fragment>
                );
              })}
            </div>
          ) : (
            <span className="spec text-[10px] uppercase tracking-[0.2em] text-stone-muted">Massing study · North-west elevation</span>
          )}
          <span aria-live="polite" className="spec min-w-0 truncate text-right text-[10px] uppercase tracking-[0.2em] text-alabaster/60 max-sm:hidden">
            {ready ? (caption ?? "Live model · Drag to orbit") : "Elevation"}
          </span>
        </div>
      </div>

      {/* The six tour hotspots, as a hairline bar under the frame. */}
      <ol className="grid grid-cols-2 border-l border-hairline-dark sm:grid-cols-3 lg:grid-cols-6" aria-label="Tour hotspots">
        {legend.map((h) => {
          const lit = !!focusLevels?.includes(h.level);
          const key = `hs:${h.id}`;
          return (
            <li key={h.id} className="relative border-r border-b border-hairline-dark">
              <span aria-hidden="true" className={cx("absolute inset-x-0 top-0 h-[2px] origin-left bg-bronze transition-transform duration-700 ease-architectural", lit ? "scale-x-100" : "scale-x-0")} />
              <Link href={h.href} className="group flex h-full flex-col gap-2 px-4 py-4 md:py-5" data-cursor="360" onPointerEnter={hoverOn(key)} onPointerLeave={hoverOff} onFocus={() => setHover(key)} onBlur={() => setHover(null)}>
                <span className="spec text-[11px] text-bronze">{String(h.index).padStart(2, "0")}</span>
                <span className={cx("block text-sm leading-snug transition-colors duration-500 group-hover:text-bronze", lit && "text-bronze")}>{h.label}</span>
                <span className="line-clamp-2 text-xs leading-relaxed text-stone-muted">{h.caption}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Toggle({ label, options, value, onChange, layoutId }: { label: string; options: readonly string[]; value: number; onChange: (i: number) => void; layoutId: string }) {
  return (
    <div role="group" aria-label={label} className="pointer-events-auto flex border border-alabaster/15 bg-navy-deep/70 backdrop-blur-md">
      {options.map((option, i) => {
        const on = value === i;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(i)}
            className={cx("spec relative px-3 py-2.5 text-[10px] uppercase tracking-[0.18em] transition-colors duration-500", on ? "text-alabaster" : "text-alabaster/55 hover:text-alabaster")}
          >
            {on && <motion.span layoutId={layoutId} aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[2px] bg-bronze" transition={{ duration: 0.6, ease: easeArchitectural }} />}
            {option}
          </button>
        );
      })}
    </div>
  );
}
