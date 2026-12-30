/**
 * Shared weather for every 3D scene (plain three.js and R3F alike): the visitor's
 * Clear / Mist / Rain choice eased into a few live numbers that materials, the rain
 * volume, the post pipeline and the water read each frame.
 *
 *   rain  0..1  streak density, splash rings, sky dim, gusts
 *   mist  0..1  extra valley fog and lower mist decks
 *   wet   0..1  surface wetness: lags the rain (soaks in over ~6 s, dries over ~14 s)
 *   gust  0..1  wind strength multiplier for foliage (stronger in rain)
 *
 * The weather is a presentation toggle, not a forecast: nothing here claims to show
 * the conditions on the plot. Reduced motion freezes animation, not the look.
 */
import * as THREE from "three";
import type { WeatherId } from "@/data/weather-options";

export type { WeatherId } from "@/data/weather-options";

export interface LiveWeather {
  target: WeatherId;
  rain: number;
  mist: number;
  wet: number;
  gust: number;
  /** Seconds of animated time (frozen under reduced motion). */
  time: number;
}

export function createLiveWeather(target: WeatherId = "clear"): LiveWeather {
  const t = targetsOf(target);
  return { target, rain: t.rain, mist: t.mist, wet: t.rain, gust: t.gust, time: 0 };
}

function targetsOf(w: WeatherId) {
  switch (w) {
    case "rain":
      return { rain: 1, mist: 0.45, gust: 1 };
    case "mist":
      return { rain: 0, mist: 1, gust: 0.25 };
    default:
      return { rain: 0, mist: 0, gust: 0.3 };
  }
}

/** The /explore and /studio singleton (the homepage massing owns its own instance). */
export const liveWeather: LiveWeather = createLiveWeather();

/** Uniforms shared by every material that opts in (wetness, wind). One object, many programs. */
export const weatherUniforms = {
  uWet: { value: 0 },
  uRain: { value: 0 },
  uGust: { value: 0.3 },
  uWeatherTime: { value: 0 },
};

/** Ease `live` toward its target. `snap` jumps (first frame, or reduced motion). */
export function stepWeather(live: LiveWeather, dt: number, opts: { snap?: boolean; still?: boolean } = {}): void {
  const t = targetsOf(live.target);
  const d = Math.min(dt, 0.1);
  const k = (rate: number) => (opts.snap ? 1 : 1 - Math.exp(-d * rate));
  live.rain += (t.rain - live.rain) * k(0.9);
  live.mist += (t.mist - live.mist) * k(0.6);
  live.gust += (t.gust - live.gust) * k(0.8);
  // Surfaces soak quickly and dry slowly.
  const wetRate = t.rain > live.wet ? 0.35 : 0.14;
  live.wet += (t.rain - live.wet) * k(wetRate);
  if (!opts.still) live.time += d;
}

/** Copy a live state into the shared uniforms (R3F scenes call this once per frame). */
export function publishWeather(live: LiveWeather): void {
  weatherUniforms.uWet.value = live.wet;
  weatherUniforms.uRain.value = live.rain;
  weatherUniforms.uGust.value = live.gust;
  weatherUniforms.uWeatherTime.value = live.time;
}

/* ------------------------------------------------------------------ */
/* Surface wetness                                                     */
/* ------------------------------------------------------------------ */

interface WetOptions {
  /** 0 sealed (glass-like stone) … 1 porous (board-formed concrete): how much it darkens. */
  porosity?: number;
  /** Add a faint wet clear coat (physical materials only). */
  coat?: boolean;
}

/**
 * Opt an exterior material into the shared wetness: albedo darkens 12–28% (by
 * porosity), roughness falls toward 0.08–0.28, upward faces soak first, and physical
 * materials pick up a faint clear coat. Chains any existing onBeforeCompile and keeps
 * the program cache key distinct. Idempotent.
 */
export function applyWetness<T extends THREE.MeshStandardMaterial>(material: T, opts: WetOptions = {}): T {
  const ud = material.userData as { wet?: boolean };
  if (ud.wet) return material;
  ud.wet = true;
  const porosity = THREE.MathUtils.clamp(opts.porosity ?? 0.5, 0, 1);
  const coat = !!opts.coat && (material as unknown as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial;
  if (coat) {
    const physical = material as unknown as THREE.MeshPhysicalMaterial;
    // Defines USE_CLEARCOAT once; the shader raises it only while wet.
    if (physical.clearcoat === 0) physical.clearcoat = 0.0001;
  }
  const previous = material.onBeforeCompile;
  // Read before the hook is replaced: the default key is the hook's own source text.
  const baseKey = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.uniforms.uWet = weatherUniforms.uWet;
    if (!shader.vertexShader.includes("vWetNormal")) {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWetNormal;\nvarying vec3 vWetPos;")
        .replace(
          "#include <worldpos_vertex>",
          `#include <worldpos_vertex>
{
  #ifdef USE_INSTANCING
    mat4 wetModel = modelMatrix * instanceMatrix;
  #else
    mat4 wetModel = modelMatrix;
  #endif
  vWetNormal = normalize(mat3(wetModel) * objectNormal);
  vWetPos = (wetModel * vec4(transformed, 1.0)).xyz;
}`,
        );
    }
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uWet;\nvarying vec3 vWetNormal;\nvarying vec3 vWetPos;")
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
float wetUp = clamp(normalize(vWetNormal).y, 0.0, 1.0);
// Rain soaks tops and drips down walls: vertical faces wet unevenly in streaks.
float wetStreak = 0.55 + 0.45 * sin(vWetPos.x * 3.1 + sin(vWetPos.y * 0.7) * 2.0) * sin(vWetPos.z * 2.3 + vWetPos.y * 0.4);
float wetK = uWet * mix(0.55 + 0.25 * wetStreak, 1.0, wetUp);
diffuseColor.rgb *= 1.0 - ${(0.12 + 0.16 * porosity).toFixed(3)} * wetK;
roughnessFactor = mix(roughnessFactor, mix(0.08, 0.28, 1.0 - wetUp), wetK);`,
      );
    if (coat) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <lights_physical_fragment>",
        `#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
  material.clearcoat = max(material.clearcoat, 0.32 * wetK);
  material.clearcoatRoughness = mix(material.clearcoatRoughness, 0.06, wetK);
#endif`,
      );
    }
  };
  material.customProgramCacheKey = () => `${baseKey}|wet${porosity.toFixed(2)}${coat ? "c" : ""}`;
  material.needsUpdate = true;
  return material;
}
