/**
 * The live, interpolated lighting state shared by everything in a scene (sky dome,
 * ridges, mist, building glazing, interior glow). MoodRig eases it toward the
 * selected LightingMood every frame; other components only read it.
 *
 * One canvas is alive at a time. Inside it, each scene reads its state through a
 * scope (see mood-context.ts): "main" is the singleton below, used by /explore; the
 * studio's split-screen compare renders a second scene in the "compare" scope, so
 * the two halves can show different times of day in the same frame.
 */
import * as THREE from "three";
import type { LightingMood } from "@/data/tours";
import { kelvinToHex } from "@/lib/color";

export interface LiveMood {
  zenith: THREE.Color;
  horizon: THREE.Color;
  fogColor: THREE.Color;
  /** Fog density as authored in data/tours.ts (scaled per scene). */
  fogDensity: number;
  /** Unit vector toward the true sun (may be below the horizon). */
  sunDir: THREE.Vector3;
  sunColor: THREE.Color;
  sunIntensity: number;
  ambientColor: THREE.Color;
  ambientIntensity: number;
  /** Interior colour temperature and how strongly glazing glows. */
  glowColor: THREE.Color;
  glow: number;
  exposure: number;
  /** 0–1 star field (twilight). */
  stars: number;
}

export function sunDirection(azimuthDeg: number, elevationDeg: number, out = new THREE.Vector3()): THREE.Vector3 {
  const a = THREE.MathUtils.degToRad(azimuthDeg);
  const e = THREE.MathUtils.degToRad(elevationDeg);
  // Bearing convention: 0 = north (−z), 90 = east (+x).
  return out.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).normalize();
}

function targetOf(m: LightingMood) {
  return {
    zenith: new THREE.Color(m.sky.zenith),
    horizon: new THREE.Color(m.sky.horizon),
    fogColor: new THREE.Color(m.fog.color),
    fogDensity: m.fog.density,
    sunDir: sunDirection(m.sun.azimuth, m.sun.elevation),
    sunColor: new THREE.Color(m.sun.color),
    sunIntensity: m.sun.intensity,
    ambientColor: new THREE.Color(m.ambient.color),
    ambientIntensity: m.ambient.intensity,
    glowColor: new THREE.Color(kelvinToHex(m.kelvin)),
    glow: m.interiorGlow,
    exposure: m.exposure,
    stars: m.sun.elevation < 0 ? 1 : 0,
  };
}

const FALLBACK: LightingMood = {
  id: "dawn-mist",
  label: "",
  caption: "",
  sun: { azimuth: 95, elevation: 6, color: "#F6C9A0", intensity: 1.2 },
  ambient: { color: "#C9D2DA", intensity: 0.55 },
  sky: { zenith: "#8FA3B8", horizon: "#E9D8C6" },
  fog: { color: "#D9DCDA", density: 0.018 },
  interiorGlow: 0.55,
  kelvin: 2700,
  exposure: 0.95,
};

/** A fresh live state, starting at `m`. */
export function createLiveMood(m: LightingMood = FALLBACK): LiveMood {
  return targetOf(m);
}

export const liveMood: LiveMood = createLiveMood();

const scopes = new Map<string, LiveMood>([["main", liveMood]]);

/** Live state for a scope ("main" is `liveMood`). Read it inside frame callbacks, never in render. */
export function liveMoodFor(scope = "main"): LiveMood {
  let m = scopes.get(scope);
  if (!m) scopes.set(scope, (m = createLiveMood()));
  return m;
}

// Keyed by mood object: studio lighting builds several moods that share an exterior id.
const targets = new WeakMap<LightingMood, ReturnType<typeof targetOf>>();

function cachedTarget(m: LightingMood) {
  let t = targets.get(m);
  if (!t) targets.set(m, (t = targetOf(m)));
  return t;
}

/** Jump straight to a mood (first frame of a scene). */
export function snapMood(m: LightingMood, live: LiveMood = liveMood): void {
  stepMood(m, 1, live);
}

/** Ease a live state toward `m`. `t` is the blend for this frame (0–1). */
export function stepMood(m: LightingMood, t: number, live: LiveMood = liveMood): void {
  const target = cachedTarget(m);
  live.zenith.lerp(target.zenith, t);
  live.horizon.lerp(target.horizon, t);
  live.fogColor.lerp(target.fogColor, t);
  live.fogDensity += (target.fogDensity - live.fogDensity) * t;
  live.sunDir.lerp(target.sunDir, t).normalize();
  live.sunColor.lerp(target.sunColor, t);
  live.sunIntensity += (target.sunIntensity - live.sunIntensity) * t;
  live.ambientColor.lerp(target.ambientColor, t);
  live.ambientIntensity += (target.ambientIntensity - live.ambientIntensity) * t;
  live.glowColor.lerp(target.glowColor, t);
  live.glow += (target.glow - live.glow) * t;
  live.exposure += (target.exposure - live.exposure) * t;
  live.stars += (target.stars - live.stars) * t;
}

/**
 * 0 in daylight, rising through the low-sun moods to 1 once the sun is below the horizon.
 * Gates every artificial light seen from outside, so lit glazing and lanterns read warm
 * at dusk and night and never as flat yellow panels by day.
 */
export function duskOf(live: LiveMood): number {
  return 1 - THREE.MathUtils.smoothstep(live.sunDir.y, -0.05, 0.2);
}
