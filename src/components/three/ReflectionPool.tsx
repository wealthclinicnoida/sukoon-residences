"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { metricPlane } from "./geometry";
import { customMaterial, presetMaterial } from "./materials";

interface ReflectionPoolProps {
  width: number;
  depth: number;
  position: [number, number, number];
  /** Edge coping width in metres (0 for an infinity edge). */
  coping?: number;
  variant?: string;
}

/** Second ripple layers, cloned per material from its water normal map; freed with the GPU caches. */
const ripples = new Set<THREE.Texture>();

export function disposePoolRipples(): void {
  for (const t of ripples) t.dispose();
  ripples.clear();
}

/**
 * Still water: a clear-coated surface reflecting the environment. Two ripple layers
 * cross it at different scales and speeds (the base normal map, and a broader copy on
 * the clear coat drifting the other way), so the reflections shimmer rather than slide.
 * The basin is a pale honed stone, so the water reads deep teal rather than black.
 */
export function ReflectionPool({ width, depth, position, coping = 0.35, variant = "base" }: ReflectionPoolProps) {
  const water = presetMaterial("pool-water", variant);
  const basin = customMaterial("pool-basin", () => new THREE.MeshStandardMaterial({ color: "#3E6467", roughness: 0.85 }));
  const stone = presetMaterial("facade-limestone", variant);
  const surface = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const material = surface.current?.material as THREE.MeshPhysicalMaterial | undefined;
    if (!material) return;
    const t = clock.elapsedTime;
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
      <mesh rotation-x={-Math.PI / 2} position-y={-0.32} geometry={metricPlane(width, depth)} material={basin} />
      <mesh ref={surface} rotation-x={-Math.PI / 2} geometry={metricPlane(width, depth)} material={water} receiveShadow />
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
