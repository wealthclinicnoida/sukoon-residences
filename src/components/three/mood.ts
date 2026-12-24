/**
 * The live, interpolated lighting state shared by everything in the active canvas
 * (sky dome, ridges, mist, building glazing, interior glow). MoodRig eases it toward
 * the selected LightingMood every frame; other components only read it.
 *
 * One canvas is alive at a time, so a module singleton is enough.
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

export const liveMood: LiveMood = targetOf({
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
});

const targets = new Map<string, ReturnType<typeof targetOf>>();

function cachedTarget(m: LightingMood) {
  let t = targets.get(m.id);
  if (!t) targets.set(m.id, (t = targetOf(m)));
  return t;
}

/** Jump straight to a mood (first frame of a scene). */
export function snapMood(m: LightingMood): void {
  stepMood(m, 1);
}

/** Ease the live state toward `m`. `t` is the blend for this frame (0–1). */
export function stepMood(m: LightingMood, t: number): void {
  const target = cachedTarget(m);
  liveMood.zenith.lerp(target.zenith, t);
  liveMood.horizon.lerp(target.horizon, t);
  liveMood.fogColor.lerp(target.fogColor, t);
  liveMood.fogDensity += (target.fogDensity - liveMood.fogDensity) * t;
  liveMood.sunDir.lerp(target.sunDir, t).normalize();
  liveMood.sunColor.lerp(target.sunColor, t);
  liveMood.sunIntensity += (target.sunIntensity - liveMood.sunIntensity) * t;
  liveMood.ambientColor.lerp(target.ambientColor, t);
  liveMood.ambientIntensity += (target.ambientIntensity - liveMood.ambientIntensity) * t;
  liveMood.glowColor.lerp(target.glowColor, t);
  liveMood.glow += (target.glow - liveMood.glow) * t;
  liveMood.exposure += (target.exposure - liveMood.exposure) * t;
  liveMood.stars += (target.stars - liveMood.stars) * t;
}
