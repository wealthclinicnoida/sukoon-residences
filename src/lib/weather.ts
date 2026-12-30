/**
 * Live town-level weather for Narendra Nagar (Tehri Garhwal, Uttarakhand), for Band 01.
 *
 * Source: the Open-Meteo Forecast API (https://open-meteo.com/en/docs), keyless, called from
 * the browser (CORS `*`) so the homepage stays a static prerender under Cache Components.
 *
 * Licence and terms (checked December 2026):
 * - Data are CC BY 4.0: show "Weather data by Open-Meteo.com", linked, next to the reading.
 * - The free API is for NON-COMMERCIAL use only, under 10,000 calls a day (5,000 an hour,
 *   600 a minute). A marketing site for a real-estate project is commercial use, so before
 *   launch move to an Open-Meteo commercial plan (or OpenWeather, WeatherAPI, ...) behind a
 *   server Route Handler that holds the key. Only `fetchTownWeather()` has to change.
 *
 * Honesty rules: the reading is the town's, never the plot's (the plot's micro-climate may
 * differ); if the request fails, times out or the visitor is offline nothing is invented, and
 * the UI says the live weather is unavailable. The `?weather=` preview states exist only
 * outside production builds and are always labelled PREVIEW.
 */

/**
 * Town-level placeholder location. GeoNames' point for Narendranagar (via Open-Meteo's
 * geocoding API: 30.16173 N, 78.28712 E), cross-checked against Wikipedia (30.17 N, 78.30 E).
 * NOT the project plot: replace with the surveyed plot coordinates once they exist.
 */
export const WEATHER_LOCATION = {
  label: "Narendra Nagar · Rishikesh",
  latitude: 30.1617,
  longitude: 78.2871,
  timezone: "Asia/Kolkata",
  placeholder: true,
  note: "Town-level coordinates for Narendra Nagar, not the plot. Replace with surveyed plot coordinates.",
} as const;

export const WEATHER_ATTRIBUTION = {
  text: "Weather data by Open-Meteo.com",
  url: "https://open-meteo.com/",
} as const;

const ENDPOINT = "https://api.open-meteo.com/v1/forecast";
const CURRENT = [
  "temperature_2m",
  "apparent_temperature",
  "relative_humidity_2m",
  "cloud_cover",
  "weather_code",
  "wind_speed_10m",
  "is_day",
  "visibility",
] as const;
const TIMEOUT_MS = 7000;
/** A reading is reused (and the API left alone) for ten minutes. */
const FRESH_MS = 10 * 60 * 1000;
/** After a failure, quietly try again no sooner than this. */
const RETRY_MS = 3 * 60 * 1000;
/** The refresh button never hits the API more than once a minute. */
const MIN_GAP_MS = 60 * 1000;
const CACHE_KEY = "sukoon.weather.v1";

export interface WeatherReading {
  /** °C. */
  temperature: number;
  apparent: number;
  /** %. */
  humidity: number;
  cloudCover: number;
  /** km/h at 10 m. */
  windSpeed: number;
  /** Metres, when the model provides it. */
  visibility: number | null;
  /** WMO weather interpretation code. */
  code: number;
  isDay: boolean;
  /** Local (IST) time of the reading, "HH:MM", and minutes after midnight. */
  observed: string;
  observedMin: number;
  sunrise: string;
  sunriseMin: number;
  sunset: string;
  sunsetMin: number;
  /** Epoch ms when this browser received it. */
  fetchedAt: number;
}

export type WeatherFailure = "offline" | "timeout" | "http" | "invalid" | "network";

export interface WeatherSnapshot {
  status: "idle" | "loading" | "ready" | "error";
  reading: WeatherReading | null;
  /** Set when the last attempt failed (a reading may still be shown, with its own time). */
  failure: WeatherFailure | null;
  /** Dev-only `?weather=` state; the reading then holds sample values. */
  preview: WeatherPreview | null;
}

class WeatherError extends Error {
  constructor(readonly reason: WeatherFailure) {
    super(`weather: ${reason}`);
  }
}

/** Open-Meteo request URL for the town. */
export function weatherUrl(): string {
  const q = new URLSearchParams({
    latitude: String(WEATHER_LOCATION.latitude),
    longitude: String(WEATHER_LOCATION.longitude),
    current: CURRENT.join(","),
    daily: "sunrise,sunset",
    timezone: WEATHER_LOCATION.timezone,
    forecast_days: "1",
    wind_speed_unit: "kmh",
  });
  return `${ENDPOINT}?${q}`;
}

const LOCAL_TIME = /^\d{4}-\d{2}-\d{2}T(\d{2}):(\d{2})$/;

function num(v: unknown, min: number, max: number): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max)
    throw new WeatherError("invalid");
  return v;
}

function clock(v: unknown): { hhmm: string; min: number } {
  const m = typeof v === "string" ? LOCAL_TIME.exec(v) : null;
  if (!m) throw new WeatherError("invalid");
  const h = Number(m[1]);
  const mm = Number(m[2]);
  if (h > 23 || mm > 59) throw new WeatherError("invalid");
  return { hhmm: `${m[1]}:${m[2]}`, min: h * 60 + mm };
}

const record = (v: unknown): Record<string, unknown> => {
  if (!v || typeof v !== "object") throw new WeatherError("invalid");
  return v as Record<string, unknown>;
};

/** Strictly validates an Open-Meteo forecast response; throws on anything unexpected. */
export function parseForecast(json: unknown, fetchedAt: number): WeatherReading {
  const root = record(json);
  const c = record(root.current);
  const daily = record(root.daily);
  const sunrise = clock(Array.isArray(daily.sunrise) ? daily.sunrise[0] : null);
  const sunset = clock(Array.isArray(daily.sunset) ? daily.sunset[0] : null);
  const observed = clock(c.time);
  const code = num(c.weather_code, 0, 99);
  if (!Number.isInteger(code)) throw new WeatherError("invalid");
  const isDay = num(c.is_day, 0, 1);
  return {
    temperature: num(c.temperature_2m, -60, 60),
    apparent: num(c.apparent_temperature, -80, 70),
    humidity: num(c.relative_humidity_2m, 0, 100),
    cloudCover: num(c.cloud_cover, 0, 100),
    windSpeed: num(c.wind_speed_10m, 0, 400),
    visibility: c.visibility == null ? null : num(c.visibility, 0, 200_000),
    code,
    isDay: isDay === 1,
    observed: observed.hhmm,
    observedMin: observed.min,
    sunrise: sunrise.hhmm,
    sunriseMin: sunrise.min,
    sunset: sunset.hhmm,
    sunsetMin: sunset.min,
    fetchedAt,
  };
}

/**
 * The one adapter to swap for a commercial provider: fetch and validate the town's
 * current weather. Times out after 7 s; honours the caller's abort signal.
 */
export async function fetchTownWeather(signal?: AbortSignal): Promise<WeatherReading> {
  if (typeof navigator !== "undefined" && navigator.onLine === false)
    throw new WeatherError("offline");
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, TIMEOUT_MS);
  const relay = () => ctrl.abort();
  signal?.addEventListener("abort", relay, { once: true });
  try {
    let res: Response;
    try {
      res = await fetch(weatherUrl(), {
        signal: ctrl.signal,
        headers: { Accept: "application/json" },
      });
    } catch (e) {
      if (timedOut) throw new WeatherError("timeout");
      if (signal?.aborted) throw e;
      throw new WeatherError(navigator.onLine === false ? "offline" : "network");
    }
    if (!res.ok) throw new WeatherError("http");
    let json: unknown;
    try {
      json = await res.json();
    } catch {
      if (timedOut) throw new WeatherError("timeout");
      throw new WeatherError("invalid");
    }
    return parseForecast(json, Date.now());
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", relay);
  }
}

/* ------------------------------------------------------------------ */
/* What the reading means for the view                                  */
/* ------------------------------------------------------------------ */

export type Sky =
  | "clear"
  | "partly"
  | "overcast"
  | "fog"
  | "drizzle"
  | "rain"
  | "heavy-rain"
  | "snow"
  | "thunder";

/** WMO interpretation codes, as Open-Meteo documents them, in plain English. */
const WMO: Record<number, readonly [string, Sky]> = {
  0: ["Clear sky", "clear"],
  1: ["Mostly clear", "clear"],
  2: ["Partly cloudy", "partly"],
  3: ["Overcast", "overcast"],
  45: ["Mist / Fog", "fog"],
  48: ["Freezing fog", "fog"],
  51: ["Light drizzle", "drizzle"],
  53: ["Drizzle", "drizzle"],
  55: ["Dense drizzle", "drizzle"],
  56: ["Freezing drizzle", "drizzle"],
  57: ["Freezing drizzle", "drizzle"],
  61: ["Light rain", "rain"],
  63: ["Rain", "rain"],
  65: ["Heavy rain", "heavy-rain"],
  66: ["Freezing rain", "rain"],
  67: ["Heavy freezing rain", "heavy-rain"],
  71: ["Light snow", "snow"],
  73: ["Snow", "snow"],
  75: ["Heavy snow", "snow"],
  77: ["Snow grains", "snow"],
  80: ["Light showers", "rain"],
  81: ["Rain showers", "rain"],
  82: ["Violent showers", "heavy-rain"],
  85: ["Light snow showers", "snow"],
  86: ["Snow showers", "snow"],
  95: ["Thunderstorm", "thunder"],
  96: ["Thunderstorm, hail", "thunder"],
  97: ["Heavy thunderstorm", "thunder"],
  99: ["Thunderstorm, heavy hail", "thunder"],
};

/** The four photographs, by asset slot id, in track order. */
export type ViewStopId =
  | "view-dawn-mist"
  | "view-clear-ridge"
  | "view-golden-valley"
  | "view-blue-hour";

export type Daypart = "dawn" | "day" | "golden" | "night";

export interface WeatherMeaning {
  /** Plain-English condition, or null for a code outside the WMO table. */
  condition: string | null;
  sky: Sky;
  daypart: Daypart;
  /** The photograph closest to the live sky. */
  stop: ViewStopId;
  /** Why that photograph, in a few words ("after dark", "mist in the valley"). */
  reason: string;
  wet: boolean;
}

const WET: readonly Sky[] = ["drizzle", "rain", "heavy-rain", "snow", "thunder"];

export function describeWeather(r: WeatherReading): WeatherMeaning {
  const entry: readonly [string | null, Sky] = WMO[r.code] ?? [
    null,
    r.cloudCover > 70 ? "overcast" : "clear",
  ];
  const [condition, sky] = entry;
  const t = r.observedMin;
  const wet = WET.includes(sky);
  // Golden light needs the sun to get through: not in rain, fog or a heavy overcast.
  const golden =
    t >= r.sunsetMin - 90 &&
    t <= r.sunsetMin + 30 &&
    !wet &&
    sky !== "fog" &&
    r.cloudCover < 80;
  const dawn = t >= r.sunriseMin - 45 && t <= r.sunriseMin + 120;
  const daypart: Daypart = golden ? "golden" : !r.isDay ? "night" : dawn ? "dawn" : "day";
  const vis = r.visibility ?? Infinity;
  const foggy = sky === "fog" || vis < 1000;
  const preDawn = !r.isDay && t < r.sunriseMin && t >= r.sunriseMin - 60;

  let stop: ViewStopId;
  let reason: string;
  if (wet) {
    stop = r.isDay ? "view-dawn-mist" : "view-blue-hour";
    reason = `${(condition ?? "rain").toLowerCase()} over the valley`;
  } else if (foggy && (r.isDay || preDawn)) {
    stop = "view-dawn-mist";
    reason = "mist in the valley";
  } else if (golden) {
    stop = "view-golden-valley";
    reason = "golden hour";
  } else if (!r.isDay) {
    stop = "view-blue-hour";
    reason = t < r.sunriseMin ? "before dawn" : "after dark";
  } else if (dawn && (r.humidity >= 85 || vis < 8000)) {
    stop = "view-dawn-mist";
    reason = "morning haze";
  } else {
    stop = "view-clear-ridge";
    reason = `${(condition ?? "daylight").toLowerCase()} by day`;
  }
  return { condition, sky, daypart, stop, reason, wet };
}

/** Strengths (0–1) of each atmospheric layer drawn over the photographs. */
export interface AtmosphereParams {
  mist: number;
  cloud: number;
  rain: number;
  snow: number;
  thunder: boolean;
  stars: number;
  /** km/h, for the slant of the rain. */
  wind: number;
}

export const CALM_ATMOSPHERE: AtmosphereParams = {
  mist: 0,
  cloud: 0,
  rain: 0,
  snow: 0,
  thunder: false,
  stars: 0,
  wind: 0,
};

const RAIN: Partial<Record<number, number>> = {
  51: 0.22, 53: 0.3, 55: 0.38, 56: 0.25, 57: 0.35,
  61: 0.45, 63: 0.65, 65: 0.95, 66: 0.45, 67: 0.9,
  80: 0.45, 81: 0.65, 82: 1, 95: 0.7, 96: 0.75, 97: 0.9, 99: 0.9,
};
const SNOW: Partial<Record<number, number>> = { 71: 0.35, 73: 0.6, 75: 0.9, 77: 0.3, 85: 0.4, 86: 0.7 };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function atmosphereFor(r: WeatherReading, m: WeatherMeaning): AtmosphereParams {
  const cover = r.cloudCover / 100;
  const vis = r.visibility ?? 20_000;
  const haze =
    vis < 1000
      ? 0.9
      : vis < 5000
        ? 0.2 + 0.5 * (1 - (vis - 1000) / 4000)
        : r.humidity >= 90 && vis < 10_000
          ? 0.16
          : 0;
  const mist =
    m.sky === "fog" ? 1 : m.wet ? Math.max(0.4, haze) : Math.max(haze, m.daypart === "dawn" && r.humidity >= 85 ? 0.3 : 0);
  const cloud =
    m.wet || m.sky === "overcast"
      ? 0.55 + 0.45 * cover
      : m.sky === "partly"
        ? 0.2 + 0.4 * cover
        : clamp01((cover - 0.3) * 0.6);
  const stars = m.daypart === "night" && !m.wet && m.sky !== "fog" ? clamp01(1 - cover * 1.15) : 0;
  return {
    mist,
    cloud,
    rain: RAIN[r.code] ?? 0,
    snow: SNOW[r.code] ?? 0,
    thunder: m.sky === "thunder",
    stars,
    wind: r.windSpeed,
  };
}

/* ------------------------------------------------------------------ */
/* Display helpers                                                      */
/* ------------------------------------------------------------------ */

export const formatTemp = (c: number) => `${Math.round(c)}°C`;
export const formatVisibility = (m: number | null) =>
  m == null ? null : m >= 10_000 ? `${Math.round(m / 1000)} km` : `${(m / 1000).toFixed(1)} km`;

/* ------------------------------------------------------------------ */
/* Dev-only preview states (?weather=...)                               */
/* ------------------------------------------------------------------ */

export const WEATHER_PREVIEWS = ["clear", "fog", "cloudy", "rain", "thunder", "night"] as const;
export type WeatherPreview = (typeof WEATHER_PREVIEWS)[number];

/** `?weather=` outside production builds; always null in production. */
export function readWeatherPreview(search: string): WeatherPreview | null {
  if (process.env.NODE_ENV === "production") return null;
  const v = new URLSearchParams(search).get("weather");
  return (WEATHER_PREVIEWS as readonly string[]).includes(v ?? "") ? (v as WeatherPreview) : null;
}

/** Sample values for each preview state, shown only with the PREVIEW badge. Dropped from production builds. */
const PREVIEW_SAMPLES =
  process.env.NODE_ENV === "production"
    ? null
    : ({
        clear: { temperature: 19, apparent: 18, humidity: 46, cloudCover: 6, windSpeed: 7, visibility: 24_000, code: 0, isDay: true, observed: "11:20" },
        fog: { temperature: 9, apparent: 8, humidity: 98, cloudCover: 100, windSpeed: 2, visibility: 320, code: 45, isDay: true, observed: "07:40" },
        cloudy: { temperature: 16, apparent: 15, humidity: 72, cloudCover: 94, windSpeed: 11, visibility: 16_000, code: 3, isDay: true, observed: "13:10" },
        rain: { temperature: 14, apparent: 13, humidity: 93, cloudCover: 100, windSpeed: 14, visibility: 6_000, code: 63, isDay: true, observed: "15:00" },
        thunder: { temperature: 18, apparent: 18, humidity: 88, cloudCover: 100, windSpeed: 22, visibility: 8_000, code: 95, isDay: true, observed: "16:10" },
        night: { temperature: 10, apparent: 9, humidity: 76, cloudCover: 10, windSpeed: 4, visibility: 20_000, code: 0, isDay: false, observed: "21:30" },
      } satisfies Record<WeatherPreview, Omit<WeatherReading, "observedMin" | "sunrise" | "sunriseMin" | "sunset" | "sunsetMin" | "fetchedAt">>);

const previewCache = new Map<WeatherPreview, WeatherSnapshot>();

export function previewSnapshot(kind: WeatherPreview): WeatherSnapshot {
  const hit = previewCache.get(kind);
  if (hit || !PREVIEW_SAMPLES) return hit ?? IDLE;
  const s = PREVIEW_SAMPLES[kind];
  const [h, m] = s.observed.split(":").map(Number);
  const snap: WeatherSnapshot = {
    status: "ready",
    failure: null,
    preview: kind,
    reading: { ...s, observedMin: h * 60 + m, sunrise: "07:11", sunriseMin: 431, sunset: "17:24", sunsetMin: 1044, fetchedAt: 0 },
  };
  previewCache.set(kind, snap);
  return snap;
}

/* ------------------------------------------------------------------ */
/* Shared store: one request for every reader, cached in the session    */
/* ------------------------------------------------------------------ */

const IDLE: WeatherSnapshot = { status: "idle", reading: null, failure: null, preview: null };

let snapshot: WeatherSnapshot = IDLE;
const listeners = new Set<() => void>();
let holders = 0;
let inflight: AbortController | null = null;
let lastAttempt = 0;
let ticker: ReturnType<typeof setInterval> | null = null;

function emit(next: Partial<WeatherSnapshot>) {
  snapshot = { ...snapshot, ...next };
  for (const l of listeners) l();
}

export function subscribeWeather(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export const getWeatherSnapshot = (): WeatherSnapshot => snapshot;
/** Server render and hydration: no reading, nothing time-dependent. */
export const getServerWeatherSnapshot = (): WeatherSnapshot => IDLE;

function readCache(): WeatherReading | null {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const { v, reading } = JSON.parse(raw) as { v: number; reading: WeatherReading };
    if (v !== 1 || !reading || typeof reading.fetchedAt !== "number") return null;
    return reading;
  } catch {
    return null;
  }
}
function writeCache(reading: WeatherReading) {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ v: 1, reading }));
  } catch {
    /* Storage full or disabled: the reading still shows, it just is not reused. */
  }
}

const stale = (r: WeatherReading | null) => !r || Date.now() - r.fetchedAt > FRESH_MS;

async function load() {
  const ctrl = new AbortController();
  inflight = ctrl;
  lastAttempt = Date.now();
  emit({ status: "loading" });
  try {
    const reading = await fetchTownWeather(ctrl.signal);
    if (inflight !== ctrl) return;
    writeCache(reading);
    emit({ status: "ready", reading, failure: null });
  } catch (e) {
    if (inflight !== ctrl) return; // Released (unmounted or hidden): stay quiet.
    const failure = e instanceof WeatherError ? e.reason : "network";
    emit({ status: snapshot.reading ? "ready" : "error", failure });
  } finally {
    if (inflight === ctrl) inflight = null;
  }
}

function tick() {
  if (document.hidden || inflight) return;
  const due = snapshot.reading ? stale(snapshot.reading) : Date.now() - lastAttempt > RETRY_MS;
  if (due) void load();
}
const onOnline = () => {
  if (!inflight && (snapshot.failure || stale(snapshot.reading))) void load();
};

function start() {
  if (!snapshot.reading) {
    const cached = readCache();
    if (cached && !stale(cached)) emit({ status: "ready", reading: cached, failure: null });
  }
  if (stale(snapshot.reading)) void load();
  ticker = setInterval(tick, 60_000);
  document.addEventListener("visibilitychange", tick);
  window.addEventListener("online", onOnline);
}

function stop() {
  inflight?.abort();
  inflight = null;
  if (ticker) clearInterval(ticker);
  ticker = null;
  document.removeEventListener("visibilitychange", tick);
  window.removeEventListener("online", onOnline);
  if (snapshot.status === "loading") emit({ status: snapshot.reading ? "ready" : "idle" });
}

/**
 * Starts (or joins) the live reading; call from an effect and return the release function.
 * The last release aborts any request in flight (unmount, or a hidden `<Activity>`).
 */
export function retainWeather(): () => void {
  holders += 1;
  if (holders === 1) start();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holders -= 1;
    if (holders === 0) stop();
  };
}

/** Visitor-requested refresh, at most once a minute. Returns false when throttled. */
export function refreshWeather(): boolean {
  if (inflight || Date.now() - lastAttempt < MIN_GAP_MS) return false;
  void load();
  return true;
}
