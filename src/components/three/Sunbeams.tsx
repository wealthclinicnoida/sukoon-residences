"use client";

/**
 * Interior sunbeams: a soft shaft of light cast through each glazed pane along the
 * live sun direction, with slow dust motes in it. Each pane is a prism extruded from
 * the glass along the light; its four long faces are drawn additively, brightest at
 * the glass and fading into the room, so seen at a slant they read as a volume. One
 * draw call for every pane of a residence; the on/off test (is the sun shining in
 * through this pane?) runs in the vertex shader, so only uniforms change per frame.
 *
 * Strength follows the sun (low sun, long shafts), dims under rain and swells a
 * little in mist. Frozen dust under reduced motion (the shared weather clock stops).
 */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { liveMoodFor } from "./mood";
import { useMoodScope } from "./mood-context";
import { NO_REFLECT_LAYER } from "./post-state";
import { liveWeather } from "./weather-state";

export interface SunWindow {
  /** Bottom-left corner of the pane (scene coordinates). */
  origin: [number, number, number];
  /** Pane width vector (along the glass) and height vector (up). */
  u: [number, number, number];
  v: [number, number, number];
  /** Unit normal pointing into the room. */
  inward: [number, number, number];
}

const VERTEX = /* glsl */ `
attribute float aT;
attribute float aEdge;
attribute vec3 aInward;
uniform vec3 uLight;
uniform float uLength;
varying float vT;
varying float vEdge;
varying float vOn;
varying vec3 vWorld;
void main() {
  vT = aT;
  vEdge = aEdge;
  // Lit only when the light travels into the room through this pane.
  vOn = smoothstep(0.08, 0.3, dot(normalize(vec3(uLight.x, 0.0, uLight.z) + 1e-5), aInward));
  vec3 p = position + uLight * uLength * aT * vOn;
  vec4 world = modelMatrix * vec4(p, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uStrength;
uniform float uTime;
varying float vT;
varying float vEdge;
varying float vOn;
varying vec3 vWorld;
float h31(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
void main() {
  if (vOn < 0.01) discard;
  float along = pow(1.0 - vT, 1.4) * smoothstep(0.0, 0.06, vT);
  float across = smoothstep(0.0, 0.3, vEdge) * smoothstep(1.0, 0.7, vEdge);
  // Dust motes drifting slowly through the shaft.
  vec3 q = vWorld * 9.0 + vec3(0.0, uTime * 0.35, uTime * 0.12);
  float mote = step(0.985, h31(floor(q))) * 2.5;
  float a = along * across * (0.85 + mote) * vOn * uStrength;
  gl_FragColor = vec4(uColor * a, 1.0);
}`;

function buildBeams(windows: SunWindow[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const t: number[] = [];
  const edge: number[] = [];
  const inward: number[] = [];
  const index: number[] = [];
  const add = (p: THREE.Vector3, tt: number, e: number, n: number[]) => {
    pos.push(p.x, p.y, p.z);
    t.push(tt);
    edge.push(e);
    inward.push(...n);
    return pos.length / 3 - 1;
  };
  const o = new THREE.Vector3();
  const u = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (const w of windows) {
    o.set(...w.origin);
    u.set(...w.u);
    v.set(...w.v);
    // Four long faces: bottom (edge across u), top, left (edge across v), right.
    const faces: [THREE.Vector3, THREE.Vector3][] = [
      [o.clone(), o.clone().add(u)],
      [o.clone().add(v), o.clone().add(v).add(u)],
      [o.clone(), o.clone().add(v)],
      [o.clone().add(u), o.clone().add(u).add(v)],
    ];
    for (const [a, b] of faces) {
      // Three strips across the face so the edge fade has vertices to interpolate.
      const steps = 4;
      const base = pos.length / 3;
      for (let i = 0; i <= steps; i++) {
        const k = i / steps;
        const p = a.clone().lerp(b, k);
        add(p, 0, k, w.inward);
        add(p, 1, k, w.inward);
      }
      for (let i = 0; i < steps; i++) {
        const i0 = base + i * 2;
        index.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aT", new THREE.Float32BufferAttribute(t, 1));
  g.setAttribute("aEdge", new THREE.Float32BufferAttribute(edge, 1));
  g.setAttribute("aInward", new THREE.Float32BufferAttribute(inward, 3));
  g.setIndex(index);
  return g;
}

const light = new THREE.Vector3();

export function Sunbeams({ windows, length = 9, strength = 1 }: { windows: SunWindow[]; length?: number; strength?: number }) {
  const scope = useMoodScope();
  const geometry = useMemo(() => buildBeams(windows), [windows]);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uLight: { value: new THREE.Vector3(0, -1, 0) },
          uLength: { value: length },
          uColor: { value: new THREE.Color() },
          uStrength: { value: 0 },
          uTime: { value: 0 },
        },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        fog: false,
        toneMapped: false,
      }),
    [length],
  );
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame(() => {
    const m = liveMoodFor(scope);
    const u = material.uniforms;
    light.copy(m.sunDir).negate().normalize();
    (u.uLight.value as THREE.Vector3).copy(light);
    const up = THREE.MathUtils.smoothstep(m.sunDir.y, 0.02, 0.14);
    // Low sun: longer, warmer, a touch stronger. Rain kills them; mist thickens the air.
    const low = 1 - THREE.MathUtils.smoothstep(m.sunDir.y, 0.25, 0.8);
    u.uStrength.value = strength * up * (0.05 + 0.06 * low) * m.sunIntensity * (1 - 0.92 * liveWeather.rain) * (1 + 0.8 * liveWeather.mist);
    (u.uColor.value as THREE.Color).copy(m.sunColor);
    u.uTime.value = liveWeather.time;
  });

  return <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={6} layers={NO_REFLECT_LAYER} />;
}
