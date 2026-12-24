"use client";

/**
 * Small authoring helpers for the show residence: boxes and cylinders given by
 * their extents (min/max in metres) rather than centre and size, which keeps the
 * furniture definitions readable against the plan dimensions.
 */
import type { ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import type { MaterialPresetId } from "@/data/materials";
import { cachedGeometry, cylinder, metricBox } from "@/components/three/geometry";
import { customMaterial, presetMaterial } from "@/components/three/materials";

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

/** Low-poly foliage blob (olive canopy, bonsai, planting). */
export function Foliage({ at, r, tone = "olive" }: { at: readonly [number, number, number]; r: number; tone?: "olive" | "pine" | "grass" }) {
  const color = tone === "pine" ? "#2F3E35" : tone === "grass" ? "#6E7A55" : "#5E6B4A";
  const material = customMaterial(`foliage|${tone}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.88, flatShading: true }));
  const geometry = cachedGeometry("foliage-ico", () => new THREE.IcosahedronGeometry(1, 1));
  return <mesh position={at} scale={r} geometry={geometry} material={material} castShadow receiveShadow />;
}

export const sheer = () =>
  customMaterial("sheer-linen", () => new THREE.MeshStandardMaterial({ color: "#F1ECE2", roughness: 1, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false }));

export const firelight = () => customMaterial("firelight", () => new THREE.MeshBasicMaterial({ color: "#FFB066", toneMapped: false }));

export const lampGlow = () => customMaterial("lamp-glow", () => new THREE.MeshBasicMaterial({ color: "#FFD9A3", toneMapped: false }));

export const shadowGap = () => customMaterial("shadow-gap", () => new THREE.MeshStandardMaterial({ color: "#1A1714", roughness: 1 }));

export const mirror = () => customMaterial("mirror", () => new THREE.MeshPhysicalMaterial({ color: "#9AA3A6", roughness: 0.04, metalness: 1, envMapIntensity: 1.4 }));
