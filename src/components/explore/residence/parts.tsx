"use client";

/**
 * Small authoring helpers for the show residence: boxes and cylinders given by
 * their extents (min/max in metres) rather than centre and size, which keeps the
 * furniture definitions readable against the plan dimensions.
 */
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { MaterialPresetId } from "@/data/materials";
import { cachedGeometry, cylinder, metricBox, metricPlane, metricRoundedBox } from "@/components/three/geometry";
import { customMaterial, presetMaterial } from "@/components/three/materials";
import { liveMoodFor } from "@/components/three/mood";
import { useMoodScope } from "@/components/three/mood-context";
import { createMirror, type ReflectiveSurface } from "@/components/three/reflective-water";
import { Plant } from "@/components/three/Vegetation";

export type Mat = MaterialPresetId | THREE.Material | THREE.Material[];

export function resolve(m: Mat, variant = "base"): THREE.Material | THREE.Material[] {
  return typeof m === "string" ? presetMaterial(m, variant) : m;
}

type Range = readonly [number, number];

interface BoxProps {
  x: Range;
  y: Range;
  z: Range;
  m: Mat;
  cast?: boolean;
  receive?: boolean;
  onPointerOver?: (e: ThreeEvent<PointerEvent>) => void;
  onPointerOut?: (e: ThreeEvent<PointerEvent>) => void;
  onClick?: (e: ThreeEvent<MouseEvent>) => void;
}

/** Axis-aligned box from extents. */
export function Bx({ x, y, z, m, cast = true, receive = true, ...events }: BoxProps) {
  const w = Math.abs(x[1] - x[0]);
  const h = Math.abs(y[1] - y[0]);
  const d = Math.abs(z[1] - z[0]);
  return (
    <mesh
      position={[(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2]}
      geometry={metricBox(w, h, d)}
      material={resolve(m)}
      castShadow={cast}
      receiveShadow={receive}
      {...events}
    />
  );
}

/** Box from extents with softly rounded edges: cushions, mattresses, upholstery. */
export function RBx({ x, y, z, m, r = 0.04, cast = true, receive = true }: { x: Range; y: Range; z: Range; m: Mat; r?: number; cast?: boolean; receive?: boolean }) {
  const w = Math.abs(x[1] - x[0]);
  const h = Math.abs(y[1] - y[0]);
  const d = Math.abs(z[1] - z[0]);
  const radius = Math.min(r, w / 2, h / 2, d / 2);
  return (
    <mesh
      position={[(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2]}
      geometry={metricRoundedBox(w, h, d, radius)}
      material={resolve(m)}
      castShadow={cast}
      receiveShadow={receive}
    />
  );
}

/** Vertical cylinder standing on y[0]. */
export function Cyl({ at, y, r, rTop, m, cast = true, segments = 20 }: { at: readonly [number, number]; y: Range; r: number; rTop?: number; m: Mat; cast?: boolean; segments?: number }) {
  const h = y[1] - y[0];
  return <mesh position={[at[0], (y[0] + y[1]) / 2, at[1]]} geometry={cylinder(rTop ?? r, r, h, segments)} material={resolve(m)} castShadow={cast} receiveShadow />;
}

/** Horizontal cylinder (bolsters, rails) running along x or z. */
export function Rod({ from, to, y, r, m }: { from: readonly [number, number]; to: readonly [number, number]; y: number; r: number; m: Mat }) {
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const length = Math.hypot(dx, dz);
  const alongX = Math.abs(dx) > Math.abs(dz);
  return (
    <mesh
      position={[(from[0] + to[0]) / 2, y, (from[1] + to[1]) / 2]}
      rotation={alongX ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0]}
      geometry={cylinder(r, r, length, 16)}
      material={resolve(m)}
      castShadow
      receiveShadow
    />
  );
}

const k3 = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Annular sector extruded upward (curved sofa seats, barrel backs). Angles in
 * degrees about `at`, measured from east (+x) toward south (+z).
 */
export function ArcBand({ at, r, y, deg, m, cast = true }: { at: readonly [number, number]; r: Range; y: Range; deg: Range; m: Mat; cast?: boolean }) {
  const [r0, r1] = r;
  const [a0, a1] = deg;
  const h = y[1] - y[0];
  const geometry = cachedGeometry(`arc|${k3(r0)}|${k3(r1)}|${k3(h)}|${k3(a0)}|${k3(a1)}`, () => {
    const steps = Math.max(8, Math.round(Math.abs(a1 - a0) / 6));
    const point = (radius: number, angle: number) => {
      const t = THREE.MathUtils.degToRad(angle);
      // Shape y maps to world −z once the mesh is turned to stand on the floor.
      return new THREE.Vector2(radius * Math.cos(t), -radius * Math.sin(t));
    };
    const outline: THREE.Vector2[] = [];
    for (let i = 0; i <= steps; i++) outline.push(point(r1, a0 + ((a1 - a0) * i) / steps));
    for (let i = steps; i >= 0; i--) outline.push(point(r0, a0 + ((a1 - a0) * i) / steps));
    return new THREE.ExtrudeGeometry(new THREE.Shape(outline), { depth: h, bevelEnabled: false, curveSegments: 1 });
  });
  return <mesh position={[at[0], y[0], at[1]]} rotation-x={-Math.PI / 2} geometry={geometry} material={resolve(m)} castShadow={cast} receiveShadow />;
}

/** Elliptical slab (oval table tops, drum stools): radii along x and z. */
export function Oval({ at, y, rx, rz, m, cast = true }: { at: readonly [number, number]; y: Range; rx: number; rz: number; m: Mat; cast?: boolean }) {
  const h = y[1] - y[0];
  return <mesh position={[at[0], (y[0] + y[1]) / 2, at[1]]} scale={[rx, 1, rz]} geometry={cylinder(1, 1, h, 40)} material={resolve(m)} castShadow={cast} receiveShadow />;
}

/**
 * Light source that follows the room's colour temperature and dimming (the live
 * mood's glow colour): cove LED strips, pendant diffusers. `base` is the share of
 * brightness that remains with the lights at their lowest.
 */
export function GlowBox({ x, y, z, gain = 1, base = 0.35 }: { x: Range; y: Range; z: Range; gain?: number; base?: number }) {
  const scope = useMoodScope();
  const ref = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const live = liveMoodFor(scope);
    (mesh.material as THREE.MeshBasicMaterial).color.copy(live.glowColor).multiplyScalar(gain * (base + (1 - base) * live.glow));
  });
  return (
    <mesh ref={ref} position={[(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2]} geometry={metricBox(x[1] - x[0], y[1] - y[0], z[1] - z[0])}>
      <meshBasicMaterial toneMapped={false} />
    </mesh>
  );
}

/** Additive wash of light on a ceiling, facing down, at height `y`. */
export function GlowWash({ x, z, y, gain = 0.4, base = 0.35 }: { x: Range; z: Range; y: number; gain?: number; base?: number }) {
  const scope = useMoodScope();
  const ref = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const live = liveMoodFor(scope);
    (mesh.material as THREE.MeshBasicMaterial).color.copy(live.glowColor).multiplyScalar(gain * (base + (1 - base) * live.glow));
  });
  return (
    <mesh ref={ref} rotation-x={Math.PI / 2} position={[(x[0] + x[1]) / 2, y, (z[0] + z[1]) / 2]} geometry={metricPlane(x[1] - x[0], z[1] - z[0])} renderOrder={2}>
      <meshBasicMaterial toneMapped={false} transparent blending={THREE.AdditiveBlending} depthWrite={false} />
    </mesh>
  );
}

/**
 * A leafy cluster (olive canopy, juniper bonsai, ornamental grass) centred on `at`
 * with radius `r`: leaf cards over a soft core, from the shared vegetation kit.
 */
export function Foliage({ at, r, tone = "olive" }: { at: readonly [number, number, number]; r: number; tone?: "olive" | "pine" | "grass" }) {
  if (tone === "grass") return <Plant kind="grass" base={[at[0], at[1] - r, at[2]]} h={r * 2.3} w={r * 2.1} />;
  return <Plant kind={tone === "pine" ? "juniper" : "olive"} base={[at[0], at[1] - r * 0.95, at[2]]} h={r * 2.1} w={r * 2.3} />;
}

export const sheer = () =>
  customMaterial("sheer-linen", () => new THREE.MeshStandardMaterial({ color: "#F1ECE2", roughness: 1, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false }));

/* Lamp bulbs and flames sit above 1.0 in scene-linear light, so the post pipeline's bloom catches them. */
export const firelight = () => customMaterial("firelight", () => new THREE.MeshBasicMaterial({ color: new THREE.Color("#FFB066").multiplyScalar(2.2), toneMapped: false }));

export const lampGlow = () => customMaterial("lamp-glow", () => new THREE.MeshBasicMaterial({ color: new THREE.Color("#FFD9A3").multiplyScalar(2.6), toneMapped: false }));

export const terracotta = () => customMaterial("terracotta", () => new THREE.MeshStandardMaterial({ color: "#A8623F", roughness: 0.92 }));

export const shadowGap = () => customMaterial("shadow-gap", () => new THREE.MeshStandardMaterial({ color: "#1A1714", roughness: 1 }));

export const mirror = () => customMaterial("mirror", () => new THREE.MeshPhysicalMaterial({ color: "#9AA3A6", roughness: 0.04, metalness: 1, envMapIntensity: 1.4 }));

/**
 * A true mirror pane (planar reflection, reflective-water.ts) of w × h metres centred
 * at `at`, facing `facing`. Falls back to the polished-metal mirror material if the
 * reflector cannot be built. Only rendered while it is on screen and faced.
 */
export function ReflectiveMirror({ at, w, h, facing }: { at: [number, number, number]; w: number; h: number; facing: "+x" | "-x" | "+z" | "-z" }) {
  const plane = metricPlane(w, h);
  const surface = useMemo<ReflectiveSurface | null>(() => {
    try {
      return createMirror(plane, w, h);
    } catch {
      return null;
    }
  }, [plane, w, h]);
  useEffect(() => () => surface?.dispose(), [surface]);
  const yaw = facing === "+x" ? Math.PI / 2 : facing === "-x" ? -Math.PI / 2 : facing === "-z" ? Math.PI : 0;
  if (!surface) return <mesh position={at} rotation-y={yaw} geometry={plane} material={mirror()} />;
  return <primitive object={surface.mesh} position={at} rotation-y={yaw} />;
}
