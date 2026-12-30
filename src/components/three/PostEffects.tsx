"use client";

/**
 * R3F wrapper for the shared post pipeline (post-pipeline.ts). Mounting it takes over
 * rendering (frame priority 1): RenderPass → Atmosphere → selective bloom → mood grade
 * → OutputPass. Unmounting restores R3F's own render and frees every target.
 *
 * The atmosphere reads the scene's live mood and weather each frame. `atmosphere`
 * false (the cutaway maquette) keeps only a subtle bloom and the grade. If the
 * pipeline cannot be created, the scene renders directly as before.
 *
 * Each frame first asks frame-cache.ts whether the shadow map and the mirrors need
 * re-rendering, and follows the quality tier (MSAA, bloom resolution) without a rebuild.
 */
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { duskOf, liveMoodFor, type LiveMood } from "./mood";
import { useMoodScope } from "./mood-context";
import { prepareFrame, releaseFrameCache } from "./frame-cache";
import { bloomFor, createPostPipeline, gradeForMood, type PostPipeline } from "./post-pipeline";
import { postState, postTier, quality } from "./post-state";
import { liveWeather } from "./weather-state";

export interface AtmosphereProps {
  /** World height of the valley floor the fog pools on. */
  base: number;
  /** Multiplier on the mood's authored fog density. */
  densityScale?: number;
  /** Fog falloff with height, 1/m. */
  falloff?: number;
  /** Heights of the two mist decks above `base`. */
  decks?: [number, number];
  skyFog?: number;
  /** Rain on the glass, seen beyond this distance (interiors). */
  droplets?: boolean;
  glassNear?: number;
}

interface PostEffectsProps {
  moodId: string;
  /** Height fog, mist and rain-on-glass. False: bloom and grade only. */
  atmosphere?: AtmosphereProps | false;
  /** Bloom strength scale (0.5 for the cutaway's subtle glow). */
  bloomScale?: number;
}

const fogColor = new THREE.Color();
const sunColor = new THREE.Color();
const GREY = new THREE.Color(0.62, 0.64, 0.66);
const overcast = new THREE.Color();

/** Per-frame settings from the live mood and weather: bloom, grade and (unless false) the atmosphere. */
export function drivePost(pipeline: PostPipeline, live: LiveMood, moodId: string, atmosphere: AtmosphereProps | false, bloomScale = 1): void {
  const dusk = duskOf(live);
  const rain = liveWeather.rain;
  pipeline.bloom(bloomFor(dusk, bloomScale * (1 - 0.25 * rain)));
  pipeline.grade(gradeForMood(moodId, rain));
  if (!atmosphere) return;
  const mist = Math.max(THREE.MathUtils.clamp((live.fogDensity - 0.006) / 0.012, 0, 1) * 0.55, liveWeather.mist);
  overcast.copy(GREY).multiplyScalar(0.6 + 0.4 * (1 - dusk));
  fogColor.copy(live.fogColor).lerp(overcast, rain * 0.45);
  sunColor.copy(live.sunColor).multiplyScalar(live.sunIntensity * 0.35 * (1 - 0.8 * rain));
  const density = live.fogDensity * (atmosphere.densityScale ?? 1.4) * (1 + 1.2 * liveWeather.mist + 0.8 * rain);
  const decks = atmosphere.decks ?? [6, 22];
  pipeline.atmosphere({
    fogColor,
    sunColor,
    sunDir: live.sunDir,
    density,
    falloff: atmosphere.falloff ?? 0.035,
    base: atmosphere.base,
    distance: 0.00009 + rain * 0.00025 + liveWeather.mist * 0.0002,
    skyFog: atmosphere.skyFog ?? 0.35,
    mie: 0.55 + live.fogDensity * 20,
    mist,
    decks: [atmosphere.base + decks[0], atmosphere.base + decks[1]],
    droplets: atmosphere.droplets ? rain : 0,
    glassNear: atmosphere.glassNear ?? 16,
    time: liveWeather.time,
  });
}

export function PostEffects({ moodId, atmosphere = false, bloomScale = 1 }: PostEffectsProps) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);
  const scope = useMoodScope();
  const withFog = atmosphere !== false;

  const pipeline = useMemo<PostPipeline | null>(() => {
    try {
      const tier = postTier();
      return createPostPipeline(gl, scene, camera, { atmosphere: withFog, samples: tier.samples, bloomResolution: tier.bloom });
    } catch {
      return null;
    }
  }, [gl, scene, camera, withFog]);
  const tierVersion = useRef(quality.version);

  useLayoutEffect(() => {
    pipeline?.setSize(size.width, size.height, dpr);
  }, [pipeline, size.width, size.height, dpr]);

  useEffect(() => {
    if (!pipeline) return;
    postState.active = true;
    postState.fog = withFog;
    return () => {
      postState.active = false;
      postState.fog = false;
      pipeline.dispose();
    };
  }, [pipeline, withFog]);

  useEffect(() => () => releaseFrameCache(gl), [gl]);

  useFrame(({ gl: renderer, scene: s, camera: c }, delta) => {
    prepareFrame(renderer, s, c);
    if (!pipeline) {
      renderer.render(s, c);
      return;
    }
    if (tierVersion.current !== quality.version) {
      tierVersion.current = quality.version;
      const tier = postTier();
      pipeline.setQuality(tier.samples, tier.bloom);
    }
    drivePost(pipeline, liveMoodFor(scope), moodId, atmosphere, bloomScale);
    pipeline.render(delta);
  }, 1);

  return null;
}
