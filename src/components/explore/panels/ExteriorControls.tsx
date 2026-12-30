"use client";

import { ArrowUpRight, House, X } from "lucide-react";
import { exteriorHomeShot, exteriorHotspots, exteriorMoods, isolationZones, type HotspotAction } from "@/data/tours";
import { getLevel } from "@/data/residences";
import { WEATHER_OPTIONS } from "@/data/weather-options";
import { cx } from "@/lib/cx";
import { cta } from "@/components/ui/cta";
import { useExploreStore } from "../explore-store";
import { chip, eyebrow, iconButton, panel, type Go } from "../ui/styles";

/** Lighting mood, weather + floor isolation, bottom-left over the exterior. */
export function ExteriorControls() {
  const mood = useExploreStore((s) => s.mood);
  const setMood = useExploreStore((s) => s.setMood);
  const weather = useExploreStore((s) => s.weather);
  const setWeather = useExploreStore((s) => s.setWeather);
  const zone = useExploreStore((s) => s.zone);
  const setZone = useExploreStore((s) => s.setZone);
  const flyTo = useExploreStore((s) => s.flyTo);
  const setHotspot = useExploreStore((s) => s.setHotspot);
  const current = exteriorMoods.find((m) => m.id === mood) ?? exteriorMoods[0];

  return (
    <div className={cx(panel, "pointer-events-auto w-full max-w-[25rem] p-4")}>
      <div className="flex items-center justify-between gap-3">
        <p className={eyebrow} id="mood-label">
          Light
        </p>
        <p className="spec text-[10px] text-stone-muted" aria-live="polite">
          {current.caption}
        </p>
      </div>
      <div role="group" aria-labelledby="mood-label" className="mt-2 grid grid-cols-4 gap-1">
        {exteriorMoods.map((m) => (
          <button key={m.id} type="button" className={cx(chip, "px-1.5")} aria-pressed={mood === m.id} onClick={() => setMood(m.id)}>
            {m.label}
          </button>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <p className={eyebrow} id="weather-label">
          Weather
        </p>
        <div role="group" aria-labelledby="weather-label" className="grid flex-1 grid-cols-3 gap-1">
          {WEATHER_OPTIONS.map((w) => (
            <button key={w.id} type="button" className={cx(chip, "px-1.5")} aria-pressed={weather === w.id} onClick={() => setWeather(w.id)}>
              {w.label}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3">
        <p className={eyebrow} id="zone-label">
          Isolate
        </p>
        <button
          type="button"
          className="spec inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-alabaster/80 hover:text-alabaster"
          onClick={() => {
            setZone("all");
            setHotspot(null);
            flyTo(exteriorHomeShot);
          }}
        >
          <House className="size-3.5" strokeWidth={1.25} aria-hidden="true" /> Reset view
        </button>
      </div>
      <div role="group" aria-labelledby="zone-label" className="mt-2 flex flex-wrap gap-1">
        {isolationZones.map((z) => (
          <button key={z.id} type="button" className={chip} aria-pressed={zone === z.id} onClick={() => setZone(z.id)}>
            {z.label}
          </button>
        ))}
      </div>
      <p className="spec mt-4 hidden text-[10px] text-stone-muted sm:block">Drag to orbit · Scroll or pinch to zoom · Right-drag to pan</p>
    </div>
  );
}

function actionLabel(action: HotspotAction): string | null {
  switch (action.kind) {
    case "scene":
      return "Enter 360° Tour";
    case "level":
      return `View ${action.level} · ${getLevel(action.level).label} floor plate`;
    case "cutaway":
      return "Open the cutaway";
    case "info":
      return null;
  }
}

/** Card for the selected exterior hotspot, with its action. */
export function HotspotCard({ go }: { go: Go }) {
  const id = useExploreStore((s) => s.hotspot);
  const setHotspot = useExploreStore((s) => s.setHotspot);
  const setZone = useExploreStore((s) => s.setZone);
  const hotspot = exteriorHotspots.find((h) => h.id === id);
  if (!hotspot) return null;
  const label = actionLabel(hotspot.action);

  const act = () => {
    const a = hotspot.action;
    setHotspot(null);
    if (a.kind === "scene") go({ view: "scene", scene: a.scene });
    else if (a.kind === "level") go({ view: "level", level: a.level });
    else if (a.kind === "cutaway") go({ view: "cutaway", level: a.level });
  };

  return (
    <section aria-labelledby="hotspot-title" className={cx(panel, "pointer-events-auto w-full max-w-[22rem] p-5")}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className={eyebrow}>
            Point {String(hotspot.index).padStart(2, "0")} · {isolationZones.find((z) => z.id === hotspot.zone)?.label}
          </p>
          <h2 id="hotspot-title" className="mt-2 font-display text-[1.7rem] leading-tight font-light">
            {hotspot.label}
          </h2>
        </div>
        <button type="button" className={iconButton} onClick={() => setHotspot(null)} aria-label="Close">
          <X className="size-4" strokeWidth={1.25} aria-hidden="true" />
        </button>
      </div>
      <p className="mt-3 text-[14px] leading-relaxed text-alabaster/85">{hotspot.caption}</p>
      <div className="mt-5 flex flex-wrap gap-2">
        {label ? (
          <button type="button" className={cta.light} onClick={act}>
            {label} <ArrowUpRight className="size-4" strokeWidth={1.25} aria-hidden="true" />
          </button>
        ) : (
          <button type="button" className={cta.ghostLight} onClick={() => setZone(hotspot.zone)}>
            Isolate {isolationZones.find((z) => z.id === hotspot.zone)?.label}
          </button>
        )}
      </div>
    </section>
  );
}
