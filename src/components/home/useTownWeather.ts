"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  atmosphereFor,
  describeWeather,
  getServerWeatherSnapshot,
  getWeatherSnapshot,
  previewSnapshot,
  readWeatherPreview,
  retainWeather,
  subscribeWeather,
  type AtmosphereParams,
  type WeatherMeaning,
  type WeatherSnapshot,
} from "@/lib/weather";

const noopSubscribe = () => () => {};
const readSearch = () => window.location.search;
const serverSearch = () => "";

export interface TownWeather extends WeatherSnapshot {
  meaning: WeatherMeaning | null;
  atmosphere: AtmosphereParams | null;
}

const derived = new WeakMap<WeatherSnapshot, TownWeather>();

/** Adds what the reading means for the view; memoised per snapshot so renders stay cheap. */
function withMeaning(s: WeatherSnapshot): TownWeather {
  const hit = derived.get(s);
  if (hit) return hit;
  const meaning = s.reading ? describeWeather(s.reading) : null;
  const value: TownWeather = {
    ...s,
    meaning,
    atmosphere: s.reading && meaning ? atmosphereFor(s.reading, meaning) : null,
  };
  derived.set(s, value);
  return value;
}

/**
 * The town's live weather, shared by every reader on the page (one request, a 10-minute
 * session cache). The server render and hydration see an empty "idle" snapshot, so nothing
 * time-dependent reaches the HTML. Outside production, `?weather=clear|fog|cloudy|rain|
 * thunder|night` swaps in a labelled preview state and skips the network.
 */
export function useTownWeather(): TownWeather {
  const search = useSyncExternalStore(noopSubscribe, readSearch, serverSearch);
  const preview = readWeatherPreview(search);
  const live = useSyncExternalStore(
    subscribeWeather,
    getWeatherSnapshot,
    getServerWeatherSnapshot,
  );
  useEffect(() => {
    if (preview) return;
    return retainWeather();
  }, [preview]);
  return withMeaning(preview ? previewSnapshot(preview) : live);
}
