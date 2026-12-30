"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import { NO_REFLECT_LAYER } from "./post-state";
import { liveWeather, publishWeather, stepWeather, type WeatherId } from "./weather-state";

/**
 * Eases the shared weather (weather-state.ts) toward the visitor's choice and publishes
 * it to the wetness, wind and water uniforms once per frame. Mount one per canvas.
 * `still` (reduced motion) freezes the animated clock; the look still changes.
 */
export function WeatherRig({ weather, still = false }: { weather: WeatherId; still?: boolean }) {
  const first = useRef(true);
  const get = useThree((s) => s.get);
  useLayoutEffect(() => {
    liveWeather.target = weather;
  }, [weather]);
  // The main camera sees the layer mirrors skip (rain, grass, ferns).
  useLayoutEffect(() => {
    get().camera.layers.enable(NO_REFLECT_LAYER);
  }, [get]);
  useFrame((_, delta) => {
    stepWeather(liveWeather, delta, { snap: first.current || still, still });
    first.current = false;
    publishWeather(liveWeather);
  }, -1);
  return null;
}
