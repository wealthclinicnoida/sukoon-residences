"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { duskOf, liveMoodFor } from "./mood";
import { useMoodScope } from "./mood-context";
import { quality } from "./post-state";
import { createRain, type RainOptions } from "./rain-core";
import { liveWeather } from "./weather-state";

const tint = new THREE.Color();
const NIGHT = new THREE.Color(0.32, 0.36, 0.42);

const DEFAULT_BOX: [number, number, number] = [70, 44, 70];

/**
 * Camera-centred rain streaks driven by the shared weather (rain-core.ts). Pass `box`
 * and `exclude` as module constants: a new object rebuilds the volume.
 */
export function RainEffect({ box = DEFAULT_BOX, exclude, density = 1 }: { box?: [number, number, number]; exclude?: RainOptions["exclude"]; density?: number }) {
  const scope = useMoodScope();
  const size = useThree((s) => s.size);
  // 8000 streaks in the default 70 m box read as steady rain; the low tier draws half.
  const rain = useMemo(() => createRain({ count: Math.round(8000 * density), box, exclude }), [box, exclude, density]);
  useEffect(() => () => rain.dispose(), [rain]);

  useFrame(({ camera }) => {
    const m = liveMoodFor(scope);
    tint.copy(m.fogColor).lerp(m.horizon, 0.4).multiplyScalar(0.9).lerp(NIGHT, duskOf(m) * 0.7);
    // The low quality tier thins the streaks (the volume keeps its seeds; amount culls by seed).
    rain.update(camera as THREE.PerspectiveCamera, liveWeather.time, liveWeather.rain * (quality.high ? 1 : 0.5), liveWeather.gust, tint, size.height);
  });

  return <primitive object={rain.mesh} />;
}
