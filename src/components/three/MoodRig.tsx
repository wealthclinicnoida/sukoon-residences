"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import type { LightingMood } from "@/data/tours";
import { liveMoodFor, snapMood, stepMood } from "./mood";
import { useMoodScope } from "./mood-context";
import { postState } from "./post-state";
import { liveWeather } from "./weather-state";

interface MoodRigProps {
  mood: LightingMood;
  /** Multiplier on the authored fog density (scene scale differs between exterior and interiors). */
  fogScale?: number;
  /** Centre and half-size of the sun's shadow frustum. */
  shadowCentre?: [number, number, number];
  shadowExtent?: number;
  /** Lowest elevation the light itself uses (the sky still shows the true sun). */
  minLightElevation?: number;
  /** Easing rate toward the mood, per second. Higher follows a slider more tightly. */
  rate?: number;
}

const tmp = new THREE.Vector3();
const OVERCAST = new THREE.Color(0.56, 0.58, 0.6);

/**
 * Sun, sky light, fog and exposure, eased toward the selected mood. Renders the two
 * lights; everything else reads `liveMood`.
 */
export function MoodRig({ mood, fogScale = 0.35, shadowCentre = [0, 0, 0], shadowExtent = 45, minLightElevation = 0.1, rate = 1.6 }: MoodRigProps) {
  const scope = useMoodScope();
  const sunRef = useRef<THREE.DirectionalLight>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  // Read scene/renderer through `get()` or the frame state, never mutate hook return values directly.
  const get = useThree((s) => s.get);
  const snapped = useRef(false);
  const [cx, cy, cz] = shadowCentre;

  useLayoutEffect(() => {
    const { scene } = get();
    const live = liveMoodFor(scope);
    const fog = new THREE.FogExp2(live.fogColor.getHex(), live.fogDensity * fogScale);
    scene.fog = fog;
    const sun = sunRef.current;
    if (sun) {
      sun.target.position.set(cx, cy, cz);
      scene.add(sun.target);
    }
    return () => {
      scene.fog = null;
      if (sun) scene.remove(sun.target);
    };
  }, [get, scope, fogScale, cx, cy, cz]);

  useFrame(({ scene, gl }, delta) => {
    const liveMood = liveMoodFor(scope);
    if (!snapped.current) {
      snapMood(mood, liveMood);
      snapped.current = true;
    } else {
      stepMood(mood, 1 - Math.exp(-delta * rate), liveMood);
    }
    const rain = liveWeather.rain;
    const fog = scene.fog as THREE.FogExp2 | null;
    if (fog) {
      fog.color.copy(liveMood.fogColor).lerp(OVERCAST, rain * 0.35);
      // With the post pipeline's height fog in charge, the flat scene fog only adds a thin veil.
      fog.density = liveMood.fogDensity * fogScale * (postState.fog ? 0.06 : 1) * (1 + 0.8 * liveWeather.mist + 0.5 * rain);
    }
    gl.toneMappingExposure = liveMood.exposure;

    const sun = sunRef.current;
    if (sun) {
      tmp.copy(liveMood.sunDir);
      if (tmp.y < minLightElevation) tmp.setY(minLightElevation).normalize();
      sun.position.set(cx + tmp.x * 120, cy + tmp.y * 120, cz + tmp.z * 120);
      sun.color.copy(liveMood.sunColor);
      // Below the horizon the "sun" becomes a dim moonlight fill.
      sun.intensity = (liveMood.sunDir.y > 0 ? liveMood.sunIntensity : 0.18) * (1 - 0.68 * rain) * (1 - 0.25 * liveWeather.mist);
    }
    const hemi = hemiRef.current;
    if (hemi) {
      hemi.color.copy(liveMood.ambientColor);
      hemi.groundColor.copy(liveMood.fogColor).multiplyScalar(0.35);
      hemi.intensity = liveMood.ambientIntensity * 1.6 * (1 - 0.12 * rain);
    }
  });

  return (
    <>
      <hemisphereLight ref={hemiRef} />
      <directionalLight
        ref={sunRef}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
        shadow-radius={3}
        shadow-camera-left={-shadowExtent}
        shadow-camera-right={shadowExtent}
        shadow-camera-top={shadowExtent}
        shadow-camera-bottom={-shadowExtent}
        shadow-camera-near={1}
        shadow-camera-far={320}
      />
    </>
  );
}
