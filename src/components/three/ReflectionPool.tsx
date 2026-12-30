"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { metricPlane } from "./geometry";
import { customMaterial, presetMaterial } from "./materials";
import { duskOf, liveMoodFor } from "./mood";
import { useMoodScope } from "./mood-context";
import { invalidateReflection } from "./frame-cache";
import { createReflectiveWater, reflectionSize, type ReflectiveSurface } from "./reflective-water";
import { liveWeather } from "./weather-state";

interface ReflectionPoolProps {
  width: number;
  depth: number;
  position: [number, number, number];
  /** Edge coping width in metres (0 for an infinity edge). */
  coping?: number;
  variant?: string;
  /** Live opacity of the owning level (floor isolation); below 0.6 the mirror hands over to the fading preset water. */
  fadeOf?: () => number;
  /** Planar reflection (default). False: the clear-coated preset water only. */
  mirror?: boolean;
}

/** Second ripple layers, cloned per material from its water normal map; freed with the GPU caches. */
const ripples = new Set<THREE.Texture>();

export function disposePoolRipples(): void {
  for (const t of ripples) t.dispose();
  ripples.clear();
}

const BASIN = new THREE.Color("#0d3135");
const lit = new THREE.Color();

/**
 * Still water. The surface is a planar mirror (reflective-water.ts): the scene seen in
 * it through travelling capillary wavelets, with raindrop rings in the rain, blended
 * over the lit teal basin by Fresnel, a sharp sun glint for the bloom, and the pool
 * lights coming up at dusk. If the reflector cannot be built, or while the owning
 * level is faded by floor isolation, the clear-coated preset water (two drifting
 * ripple layers over the environment map) stands in.
 */
export function ReflectionPool({ width, depth, position, coping = 0.35, variant = "base", fadeOf, mirror = true }: ReflectionPoolProps) {
  const water = presetMaterial("pool-water", variant);
  const basin = customMaterial("pool-basin", () => new THREE.MeshStandardMaterial({ color: "#3E6467", roughness: 0.85 }));
  const stone = presetMaterial("facade-limestone", variant);
  const surface = useRef<THREE.Mesh>(null);
  const scope = useMoodScope();
  const plane = metricPlane(width, depth);

  const reflective = useMemo<ReflectiveSurface | null>(() => {
    if (!mirror) return null;
    try {
      return createReflectiveWater(plane, { fog: true });
    } catch {
      return null;
    }
  }, [mirror, plane]);

  useEffect(() => () => reflective?.dispose(), [reflective]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const fade = fadeOf ? fadeOf() : 1;
    const useMirror = !!reflective && fade > 0.6;
    if (reflective) {
      reflective.mesh.visible = useMirror;
      // The stage's PerformanceMonitor may lower the tier: the mirror drops to 512.
      const target = reflective.mesh.getRenderTarget();
      const want = reflectionSize();
      if (target.width !== want) {
        target.setSize(want, want);
        invalidateReflection(reflective.mesh);
      }
      if (useMirror) {
        const live = liveMoodFor(scope);
        const dusk = duskOf(live);
        const u = reflective.uniforms;
        u.uTime.value = liveWeather.time;
        u.uRain.value = liveWeather.rain;
        u.uWave.value = 1 + liveWeather.gust * 0.6 + liveWeather.rain * 0.8;
        lit.copy(live.ambientColor).multiplyScalar(0.25 + live.ambientIntensity * 0.55);
        lit.r += live.sunColor.r * live.sunIntensity * Math.max(0, live.sunDir.y) * 0.18;
        lit.g += live.sunColor.g * live.sunIntensity * Math.max(0, live.sunDir.y) * 0.18;
        lit.b += live.sunColor.b * live.sunIntensity * Math.max(0, live.sunDir.y) * 0.18;
        (u.uBody.value as THREE.Color).copy(BASIN).multiply(lit);
        (u.uSunDir.value as THREE.Vector3).copy(live.sunDir);
        (u.uSunColor.value as THREE.Color).copy(live.sunColor).multiplyScalar(live.sunIntensity * (1 - 0.85 * liveWeather.rain));
        u.uGlow.value = dusk * 0.28;
      }
    }
    const fallback = surface.current;
    if (!fallback) return;
    fallback.visible = !useMirror;
    if (useMirror) return;
    const material = fallback.material as THREE.MeshPhysicalMaterial;
    const base = material.normalMap;
    if (base && material.clearcoatNormalMap?.source !== base.source) {
      const ripple = base.clone();
      ripple.repeat.multiplyScalar(0.45);
      ripples.add(ripple);
      material.clearcoatNormalMap = ripple;
      material.clearcoatNormalScale.set(0.35, 0.35);
      material.needsUpdate = true;
    }
    base?.offset.set(t * 0.008, t * 0.005);
    material.clearcoatNormalMap?.offset.set(-t * 0.0045, t * 0.0062);
  });

  return (
    <group position={position}>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.32} geometry={plane} material={basin} />
      <mesh ref={surface} rotation-x={-Math.PI / 2} geometry={plane} material={water} receiveShadow visible={!reflective} />
      {reflective && <primitive object={reflective.mesh} rotation-x={-Math.PI / 2} position-y={0.002} />}
      {coping > 0 && (
        <>
          {[-1, 1].map((s) => (
            <mesh key={`z${s}`} position={[0, 0.03, s * (depth / 2 + coping / 2)]} castShadow receiveShadow material={stone}>
              <boxGeometry args={[width + coping * 2, 0.12, coping]} />
            </mesh>
          ))}
          {[-1, 1].map((s) => (
            <mesh key={`x${s}`} position={[s * (width / 2 + coping / 2), 0.03, 0]} castShadow receiveShadow material={stone}>
              <boxGeometry args={[coping, 0.12, depth]} />
            </mesh>
          ))}
        </>
      )}
    </group>
  );
}
