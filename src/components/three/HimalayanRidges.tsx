"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { mulberry32 } from "@/lib/plates";
import { liveMoodFor } from "./mood";
import { useMoodScope } from "./mood-context";
import { PANORAMA_ARC_DEG, PANORAMA_RIDGE_DEG, ValleyPanorama } from "./ValleyPanorama";

const ridgeVertex = /* glsl */ `
varying float vY;
void main() {
  vY = position.y;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const ridgeFragment = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uMist;
uniform float uMistAmount;
uniform float uBase;
uniform float uTop;
varying float vY;
void main() {
  float t = clamp((vY - uBase) / (uTop - uBase), 0.0, 1.0);
  // Mist pools in the valleys: the lower slopes fade into the haze colour.
  vec3 col = mix(uMist, uColor, smoothstep(0.0, 0.35 + 0.5 * uMistAmount, t));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const mistVertex = /* glsl */ `
varying vec2 vXZ;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vXZ = world.xz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const mistFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uAmount;
uniform float uTime;
uniform float uInner;
varying vec2 vXZ;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
void main() {
  vec2 p = vXZ * 0.006 + vec2(uTime * 0.004, uTime * 0.0015);
  float n = noise(p) * 0.55 + noise(p * 2.3 + 4.1) * 0.3 + noise(p * 5.1 + 9.7) * 0.15;
  float r = length(vXZ);
  float a = smoothstep(0.35, 0.8, n) * smoothstep(uInner, uInner * 2.4, r) * (1.0 - smoothstep(1400.0, 1800.0, r));
  gl_FragColor = vec4(uColor, a * uAmount);
  #include <colorspace_fragment>
}`;

interface Ring {
  geometry: THREE.BufferGeometry;
  base: number;
  top: number;
  /** 0 near, 1 far: how far toward the horizon colour this ring sits. */
  haze: number;
}

/** Weight (0–1) of a bearing inside the panorama arc, feathered over its outer 30°. */
function arcWeight(b: number): number {
  const off = Math.abs(Math.atan2(Math.sin(b), Math.cos(b)));
  const half = THREE.MathUtils.degToRad(PANORAMA_ARC_DEG / 2);
  return 1 - THREE.MathUtils.smoothstep(off, half - THREE.MathUtils.degToRad(30), half);
}

/**
 * Ridge silhouette ring: heights from seeded harmonics, taller toward the north and north-east.
 * With `lowered`, the ring dips across the panorama's arc so the photographed snows rise above it.
 */
function buildRing(seed: number, radius: number, base: number, height: number, haze: number, lowered: boolean): Ring {
  const rand = mulberry32(seed);
  const harmonics = Array.from({ length: 7 }, (_, i) => ({ k: 2 + i * 2 + Math.floor(rand() * 3), a: (1 / (i + 1.4)) * (0.6 + rand() * 0.6), p: rand() * Math.PI * 2 }));
  const segments = 360;
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const ys: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const b = (i / segments) * Math.PI * 2;
    let n = 0;
    for (const h of harmonics) n += h.a * (1 - Math.abs(Math.sin(h.k * b * 0.5 + h.p)));
    // Himalaya to the north-east, lower Shivalik spurs to the south.
    const bias = 0.5 + 0.5 * Math.cos(b - 0.6);
    ys.push(base + height * (0.25 + 0.75 * bias) * (0.35 + n * 0.45));
  }
  if (lowered) {
    // Scale the ring down inside the arc until its crest sits below the photograph's ridge line.
    const cap = radius * Math.tan(THREE.MathUtils.degToRad(PANORAMA_RIDGE_DEG - 1.4));
    const crest = Math.max(...ys.filter((_, i) => arcWeight((i / segments) * Math.PI * 2) > 0.5));
    const scale = THREE.MathUtils.clamp((cap - base) / Math.max(1, crest - base), 0.15, 1);
    for (let i = 0; i <= segments; i++) {
      const w = arcWeight((i / segments) * Math.PI * 2);
      ys[i] = base + (ys[i] - base) * (1 - w * (1 - scale));
    }
  }
  let top = base;
  for (let i = 0; i <= segments; i++) {
    const b = (i / segments) * Math.PI * 2;
    const y = ys[i];
    top = Math.max(top, y);
    const x = Math.sin(b) * radius;
    const z = -Math.cos(b) * radius;
    positions.set([x, y, z], i * 6);
    positions.set([x, base - 80, z], i * 6 + 3);
  }
  const index: number[] = [];
  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return { geometry, base, top, haze };
}

const near = new THREE.Color();
const ridgeDark = new THREE.Color("#2E3B36");

/**
 * Layered, foggy Shivalik ridges around the site plus drifting valley mist. Colours come
 * from `liveMood` (aerial perspective: each ring fades further toward the horizon colour).
 * Behind them, across the northern arc, the real valley panorama (ValleyPanorama).
 */
interface RidgesProps {
  floor?: number;
  mistInner?: number;
  panorama?: boolean;
  /**
   * The two nearer silhouette rings. Off where the 3D foothills (ValleyContext) stand in
   * for them, so no flat band ever crosses the real terrain.
   */
  inner?: boolean;
  /**
   * The far silhouette rings (1.0 and 1.3 km). Off where the 3D far terrain runs out to the
   * horizon (valley-context.ts): there they would stand as cut-outs through the spurs.
   */
  outer?: boolean;
  /** The flat mist plane. Off where the post pipeline's atmosphere draws the mist decks. */
  mist?: boolean;
}

export function HimalayanRidges({ floor = -12, mistInner = 70, panorama = true, inner = true, outer = true, mist = true }: RidgesProps) {
  const rings = useMemo(
    () => [
      ...(inner ? [buildRing(11, 520, floor, 70, 0.15, panorama), buildRing(23, 760, floor, 120, 0.38, panorama)] : []),
      ...(outer ? [buildRing(37, 1020, floor, 190, 0.6, panorama), buildRing(41, 1300, floor, 300, 0.78, panorama)] : []),
    ],
    [floor, panorama, inner, outer],
  );
  const mats = useRef<(THREE.ShaderMaterial | null)[]>([]);
  const mistRef = useRef<THREE.ShaderMaterial>(null);
  const scope = useMoodScope();

  useFrame(({ clock }) => {
    const liveMood = liveMoodFor(scope);
    near.copy(ridgeDark).lerp(liveMood.fogColor, 0.18).lerp(liveMood.zenith, 0.12);
    const mistAmount = THREE.MathUtils.clamp(liveMood.fogDensity * 45, 0.15, 0.95);
    rings.forEach((ring, i) => {
      const u = mats.current[i]?.uniforms;
      if (!u) return;
      (u.uColor.value as THREE.Color).copy(near).lerp(liveMood.horizon, ring.haze);
      (u.uMist.value as THREE.Color).copy(liveMood.fogColor).lerp(liveMood.horizon, 0.4);
      u.uMistAmount.value = mistAmount;
    });
    const m = mistRef.current?.uniforms;
    if (m) {
      (m.uColor.value as THREE.Color).copy(liveMood.fogColor).lerp(liveMood.horizon, 0.3);
      m.uAmount.value = mistAmount * 0.85;
      m.uTime.value = clock.elapsedTime;
    }
  });

  return (
    <group>
      {panorama && <ValleyPanorama />}
      {rings.map((ring, i) => (
        <mesh key={i} geometry={ring.geometry} renderOrder={-9} frustumCulled={false}>
          <shaderMaterial
            ref={(m) => {
              mats.current[i] = m;
            }}
            side={THREE.DoubleSide}
            fog={false}
            vertexShader={ridgeVertex}
            fragmentShader={ridgeFragment}
            uniforms={{
              uColor: { value: new THREE.Color() },
              uMist: { value: new THREE.Color() },
              uMistAmount: { value: 0.5 },
              uBase: { value: ring.base },
              uTop: { value: ring.top },
            }}
          />
        </mesh>
      ))}
      <mesh rotation-x={-Math.PI / 2} position-y={floor + 4} renderOrder={1} visible={mist}>
        <planeGeometry args={[3600, 3600]} />
        <shaderMaterial
          ref={mistRef}
          transparent
          depthWrite={false}
          fog={false}
          vertexShader={mistVertex}
          fragmentShader={mistFragment}
          uniforms={{ uColor: { value: new THREE.Color() }, uAmount: { value: 0.5 }, uTime: { value: 0 }, uInner: { value: mistInner } }}
        />
      </mesh>
    </group>
  );
}
