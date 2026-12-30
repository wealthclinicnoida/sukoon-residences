"use client";

/**
 * The real view behind the procedural ridges: a CC BY-SA panorama of the Himalaya over
 * forested Kumaon ridges (Ranikhet, Uttarakhand; credited in ASSET_CREDITS.md and the
 * site footer) wrapped on a cylinder across the northern arc. Its sky was keyed to
 * transparency offline, so the live SkyDome (sun, twilight stars) shows above the peaks,
 * and the photograph is graded every frame from the live mood: pale and misty at dawn,
 * neutral at high sun, warm at golden hour, a dark silhouette at twilight.
 *
 * Representative of the view type only: it is not photographed from the Sukoon plot.
 * Loads lazily (it only ever renders inside the WebGL scenes); if the image cannot be
 * fetched the scene simply keeps its procedural ridges.
 */
import { useFrame } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { valleyPanorama } from "@/lib/assets";
import { cachedGeometry } from "./geometry";
import { liveMoodFor } from "./mood";
import { useMoodScope } from "./mood-context";
import { postState } from "./post-state";
import { liveWeather } from "./weather-state";

/** Cylinder radius (inside the 1,300 m outer ridge ring would hide it, so it sits just beyond). */
export const PANORAMA_RADIUS = 1380;
/** Horizontal arc the photograph spans, centred on plan north. */
export const PANORAMA_ARC_DEG = 200;
/** Elevation (degrees, from y = 0) of the photograph's forested ridge line, just under the snows. */
export const PANORAMA_RIDGE_DEG = 5;

const ARC = THREE.MathUtils.degToRad(PANORAMA_ARC_DEG);
const HEIGHT = (PANORAMA_RADIUS * ARC * valleyPanorama.height) / valleyPanorama.width;
/** Photo v (0 bottom, 1 top) of the forested ridge line. */
const RIDGE_V = 0.64;
const CENTRE_Y = PANORAMA_RADIUS * Math.tan(THREE.MathUtils.degToRad(PANORAMA_RIDGE_DEG)) - (RIDGE_V - 0.5) * HEIGHT;

interface Loaded {
  texture: THREE.Texture;
  /** False for the JPEG fallback, which has no keyed alpha. */
  keyed: boolean;
}

let pending: Promise<Loaded> | null = null;

function loadPanorama(): Promise<Loaded> {
  const prepare = (texture: THREE.Texture, keyed: boolean): Loaded => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    return { texture, keyed };
  };
  pending ??= new THREE.TextureLoader()
    .loadAsync(valleyPanorama.src)
    .then((t) => prepare(t, true))
    .catch(() => new THREE.TextureLoader().loadAsync(valleyPanorama.fallback).then((t) => prepare(t, false)));
  // A failed load is forgotten so a later scene can try again.
  pending.catch(() => {
    pending = null;
  });
  return pending;
}

const vertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const fragment = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uGrade;
uniform vec3 uHaze;
uniform float uHazeAmount;
uniform float uKeyed;
uniform float uTime;
uniform float uMist;
uniform float uLinear;
varying vec2 vUv;
float pHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float pNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(pHash(i), pHash(i + vec2(1.0, 0.0)), u.x), mix(pHash(i + vec2(0.0, 1.0)), pHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
void main() {
  // Seen from inside the cylinder, so u runs east to west: flip it to read left to right.
  vec2 uv = vec2(1.0 - vUv.x, vUv.y);
  vec4 tex = texture2D(uMap, uv);
  // A soft key: the per-column mask's ragged edge (and its stray right-hand columns) dissolve.
  float keyed = smoothstep(0.3, 0.85, tex.a);
  float alpha = mix(1.0 - smoothstep(0.66, 0.72, uv.y), keyed, uKeyed);
  // Feather the ends of the arc into the procedural ridges; the east end, where the mask
  // frays and the near rooftops sit, goes earlier.
  alpha *= smoothstep(0.0, 0.1, uv.x) * smoothstep(0.88, 0.76, uv.x);
  vec3 col = tex.rgb * uGrade;
  // Aerial perspective: the far snows and the valley floor both sit deeper in the haze.
  float haze = uHazeAmount * (0.8 + 0.35 * smoothstep(0.6, 0.78, uv.y) + 0.35 * (1.0 - smoothstep(0.0, 0.35, uv.y)));
  // Drifting cloud banks pooled in the valleys below the snows.
  float bank = pNoise(vec2(uv.x * 14.0 + uTime * 0.004, uv.y * 5.0)) * 0.6 + pNoise(vec2(uv.x * 37.0 - uTime * 0.006, uv.y * 11.0)) * 0.4;
  float band = smoothstep(0.38, 0.5, uv.y) * (1.0 - smoothstep(0.56, 0.66, uv.y));
  haze += uMist * band * smoothstep(0.35, 0.75, bank) * 0.9;
  // Fade the photographed foreground (rooftops, the near tree) into the valley haze.
  haze += (1.0 - smoothstep(0.0, 0.3, uv.y)) * 0.35;
  col = mix(col, uHaze, clamp(haze, 0.0, 0.92));
  // Under the post pipeline the frame is tone-mapped once at the end: lift to match.
  col *= mix(1.0, 1.32, uLinear);
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}`;

const grade = new THREE.Color();
const sun = new THREE.Color();

export function ValleyPanorama() {
  const [pano, setPano] = useState<Loaded | null>(null);
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const scope = useMoodScope();
  const geometry = cachedGeometry("valley-panorama", () => new THREE.CylinderGeometry(PANORAMA_RADIUS, PANORAMA_RADIUS, HEIGHT, 180, 1, true, Math.PI - ARC / 2, ARC));

  useEffect(() => {
    let live = true;
    loadPanorama()
      .then((p) => {
        if (live) setPano(p);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  useFrame(() => {
    const u = matRef.current?.uniforms;
    if (!u) return;
    const m = liveMoodFor(scope);
    // Sky light plus whatever direct sun clears the horizon, capped so high sun stays natural.
    grade.copy(m.ambientColor).multiplyScalar(0.35 + m.ambientIntensity * 0.6);
    sun.copy(m.sunColor).multiplyScalar(THREE.MathUtils.clamp(m.sunDir.y * 2.2, 0, 1) * 0.45);
    grade.add(sun);
    grade.setRGB(Math.min(grade.r, 1), Math.min(grade.g, 1), Math.min(grade.b, 1));
    (u.uGrade.value as THREE.Color).copy(grade);
    (u.uHaze.value as THREE.Color).copy(m.fogColor).lerp(m.horizon, 0.5);
    u.uHazeAmount.value = THREE.MathUtils.clamp(m.fogDensity * 28 + liveWeather.rain * 0.25 + liveWeather.mist * 0.15, 0.1, 0.75);
    u.uMist.value = THREE.MathUtils.clamp(m.fogDensity * 40 + liveWeather.mist * 0.6, 0.15, 1);
    u.uTime.value = liveWeather.time;
    u.uLinear.value = postState.active ? 1 : 0;
  });

  if (!pano) return null;
  return (
    <mesh geometry={geometry} position-y={CENTRE_Y} renderOrder={-8} frustumCulled={false}>
      <shaderMaterial
        ref={matRef}
        transparent
        depthWrite={false}
        side={THREE.BackSide}
        fog={false}
        toneMapped={false}
        vertexShader={vertex}
        fragmentShader={fragment}
        uniforms={{
          uMap: { value: pano.texture },
          uGrade: { value: new THREE.Color(1, 1, 1) },
          uHaze: { value: new THREE.Color() },
          uHazeAmount: { value: 0.2 },
          uKeyed: { value: pano.keyed ? 1 : 0 },
          uTime: { value: 0 },
          uMist: { value: 0.3 },
          uLinear: { value: 0 },
        }}
      />
    </mesh>
  );
}
