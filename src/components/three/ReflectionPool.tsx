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

/**
 * Still water: a clear-coated surface reflecting the procedural environment, with the
 * worker-synthesised water normal map drifting slowly across it.
 */
export function ReflectionPool({ width, depth, position, coping = 0.35, variant = "base" }: ReflectionPoolProps) {
  const water = presetMaterial("pool-water", variant);
  const basin = customMaterial("pool-basin", () => new THREE.MeshStandardMaterial({ color: "#1F3337", roughness: 0.9 }));
  const stone = presetMaterial("facade-limestone", variant);
  const surface = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const material = surface.current?.material as THREE.MeshPhysicalMaterial | undefined;
    const t = clock.elapsedTime;
    material?.normalMap?.offset.set(t * 0.008, t * 0.005);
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
