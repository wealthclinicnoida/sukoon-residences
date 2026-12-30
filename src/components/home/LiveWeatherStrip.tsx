"use client";

import { RotateCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  formatTemp,
  formatVisibility,
  refreshWeather,
  WEATHER_ATTRIBUTION,
  WEATHER_LOCATION,
} from "@/lib/weather";
import { cx } from "@/lib/cx";
import { useTownWeather, type TownWeather } from "./useTownWeather";

type BadgeKind = "live" | "stale" | "preview" | "idle" | "off";

function badgeKind(w: TownWeather): BadgeKind {
  if (w.preview) return "preview";
  if (w.reading) return w.failure ? "stale" : "live";
  return w.status === "error" ? "off" : "idle";
}

const BADGE_LABEL: Record<BadgeKind, string> = {
  live: "Live",
  stale: "Last reading",
  preview: "Preview",
  idle: "Weather",
  off: "Weather",
};

function Badge({ weather }: { weather: TownWeather }) {
  const kind = badgeKind(weather);
  return (
    <span
      className="view-wx-badge spec"
      data-kind={kind}
      title={
        kind === "preview"
          ? "Development preview: sample values, not live weather"
          : undefined
      }
    >
      <span aria-hidden="true" className="view-wx-dot" />
      {BADGE_LABEL[kind]}
    </span>
  );
}

function Attribution({ short = false }: { short?: boolean }) {
  return (
    <a
      href={WEATHER_ATTRIBUTION.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={short ? WEATHER_ATTRIBUTION.text : undefined}
      className="underline-offset-2 hover:text-alabaster hover:underline"
    >
      {short ? "Open-Meteo" : WEATHER_ATTRIBUTION.text}
    </a>
  );
}

const QUALIFIER = "Town-level reading · plot micro-climate may vary";

/**
 * The live readout across the top of "24-Hour Valley Light": a two-row hairline bar.
 * Row one: LIVE (or PREVIEW) with the town, temperature and plain-English condition, the
 * source and a polite refresh. Row two: feels like, humidity, wind, cloud cover, visibility,
 * sunrise, sunset and the reading's time, in IST. Dashes, never numbers, when there is no
 * reading; an honest line when the live weather cannot be reached.
 */
export function LiveWeatherStrip({ weather }: { weather: TownWeather }) {
  const r = weather.reading;
  const [cooling, setCooling] = useState(false);
  const [askedAt, setAskedAt] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const busy = weather.status === "loading";
  const onRefresh = () => {
    if (weather.preview) return;
    refreshWeather();
    setAskedAt(r?.fetchedAt ?? 0);
    setCooling(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCooling(false), 60_000);
  };

  const announcement =
    askedAt === null || busy
      ? ""
      : r && r.fetchedAt > askedAt
        ? `Live weather updated, ${r.observed} IST.`
        : weather.failure
          ? "Live weather could not be refreshed right now."
          : "";

  const dash = "—";
  const cells: [string, string][] = [
    ["Feels like", r ? formatTemp(r.apparent) : dash],
    ["Humidity", r ? `${Math.round(r.humidity)}%` : dash],
    ["Wind", r ? `${Math.round(r.windSpeed)} km/h` : dash],
    ["Cloud cover", r ? `${Math.round(r.cloudCover)}%` : dash],
    ["Visibility", (r && formatVisibility(r.visibility)) ?? dash],
    ["Sunrise", r ? `${r.sunrise} IST` : dash],
    ["Sunset", r ? `${r.sunset} IST` : dash],
    ["Updated", r ? `${r.observed} IST` : dash],
  ];

  return (
    <div
      role="group"
      aria-label={`Town-level live weather, ${WEATHER_LOCATION.label}`}
      data-weather-strip="stage"
      data-status={badgeKind(weather)}
      className="view-wx-strip"
    >
      <div className="flex min-h-12 items-center gap-x-4 border-t border-alabaster/30 py-2 md:gap-x-5">
        <Badge weather={weather} />
        <span className="spec hidden text-[10px] whitespace-nowrap uppercase tracking-[0.22em] text-alabaster/85 md:inline">
          {WEATHER_LOCATION.label}
        </span>
        <span aria-hidden="true" className="hidden h-4 w-px bg-alabaster/25 md:block" />
        {r ? (
          <p className="flex min-w-0 items-baseline gap-x-3">
            <span className="font-display text-[1.55rem] leading-none font-light text-alabaster [font-variant-numeric:lining-nums_tabular-nums] md:text-[1.75rem]">
              {formatTemp(r.temperature)}
            </span>
            <span className="truncate font-display text-[1.05rem] italic text-alabaster/90 md:text-lg">
              {weather.meaning?.condition ?? "Conditions unavailable"}
            </span>
          </p>
        ) : (
          <p className="font-display text-[1.05rem] italic text-alabaster/80 md:text-lg">
            {weather.status === "error"
              ? "Live weather unavailable right now"
              : "Checking the live weather…"}
          </p>
        )}
        <p className="spec ml-auto hidden text-right text-[10px] leading-relaxed text-stone-muted min-[1440px]:block">
          {weather.preview ? (
            <span className="text-bronze">Dev preview · sample values, not live · </span>
          ) : weather.failure && r ? (
            <span>Couldn&rsquo;t refresh · </span>
          ) : null}
          {QUALIFIER} · <Attribution />
        </p>
        <button
          type="button"
          onClick={onRefresh}
          disabled={busy || cooling || !!weather.preview}
          data-busy={busy || undefined}
          aria-label="Refresh the live weather"
          title={
            weather.preview
              ? "Preview: nothing to refresh"
              : cooling
                ? "Checked within the last minute"
                : "Refresh the live weather"
          }
          className="view-wx-refresh max-[1439px]:ml-auto"
        >
          <RotateCw aria-hidden="true" className="size-3.5" strokeWidth={1.25} />
        </button>
      </div>
      <dl className="view-wx-cells">
        {cells.map(([label, value]) => (
          <div key={label}>
            <dt className="spec text-[9px] uppercase tracking-[0.12em] text-stone-muted md:tracking-[0.18em]">
              {label}
            </dt>
            <dd className="spec mt-1 text-[11px] whitespace-nowrap text-alabaster md:text-[12px]">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <p className="spec mt-2 text-[10px] leading-relaxed text-alabaster/75 min-[1440px]:hidden">
        {weather.preview ? (
          <span className="text-bronze">Dev preview · sample values, not live · </span>
        ) : null}
        <span className="md:hidden">{WEATHER_LOCATION.label} · </span>
        {QUALIFIER} · <Attribution />
      </p>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}

/**
 * The opened view's whisper-quiet single line: LIVE, the town, temperature, condition and
 * the reading's time, with the source. Lives in the caption corner once the aperture opens.
 */
export function LiveWeatherLine({ className }: { className?: string }) {
  const weather = useTownWeather();
  const r = weather.reading;
  const sep = (
    <span aria-hidden="true" className="text-alabaster/40">
      ·
    </span>
  );
  return (
    <p
      data-weather-strip="aperture"
      data-status={badgeKind(weather)}
      className={cx(
        "spec flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] uppercase tracking-[0.16em] text-alabaster/80",
        className,
      )}
    >
      <Badge weather={weather} />
      <span>Narendra Nagar</span>
      {r ? (
        <>
          {sep}
          <span className="text-alabaster">{formatTemp(r.temperature)}</span>
          {sep}
          <span>{weather.meaning?.condition ?? "—"}</span>
          {sep}
          <span>{r.observed} IST</span>
        </>
      ) : weather.status === "error" ? (
        <>
          {sep}
          <span className="normal-case tracking-[0.04em]">Live weather unavailable right now</span>
        </>
      ) : null}
      {sep}
      <span className="text-stone-muted">
        <Attribution short />
      </span>
    </p>
  );
}
