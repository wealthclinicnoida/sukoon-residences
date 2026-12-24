"use client";

/**
 * The site: a limestone-paved arrival courtyard with its reflection pool, the
 * plateau, terraced retaining walls stepping north toward the valley, the Ganga
 * far below, and seeded stands of Himalayan pine and cypress.
 */
import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { mulberry32 } from "@/lib/plates";
import { cachedGeometry } from "@/components/three/geometry";
import { customMaterial, presetMaterial } from "@/components/three/materials";
import { liveMood } from "@/components/three/mood";
import { ReflectionPool } from "@/components/three/ReflectionPool";
import { Bx } from "@/components/explore/residence/parts";

interface TreeItem {
  x: number;
  y: number;
  z: number;
  r: number;
  h: number;
}

const TERRACES = [
  { top: -3, z0: -42, z1: -34 },
  { top: -6.5, z0: -50, z1: -42 },
  { top: -10, z0: -58, z1: -50 },
];

const VALLEY_Y = -12;

function groundAt(x: number, z: number): number | null {
  if (Math.abs(x) <= 62 && z >= -34 && z <= 62) return 0;
  for (const t of TERRACES) if (Math.abs(x) <= 62 && z >= t.z0 && z < t.z1) return t.top;
  return VALLEY_Y;
}

function clearOfBuilding(x: number, z: number): boolean {
  if (Math.abs(x) < 23 && z > -36 && z < 19) return false;
  return true;
}

function plantTrees(): { pines: TreeItem[]; cypresses: TreeItem[] } {
  const rand = mulberry32(2024);
  const pines: TreeItem[] = [];
  const cypresses: TreeItem[] = [];
  let guard = 0;
  while (pines.length < 150 && guard++ < 4000) {
    const ring = rand();
    // Dense on the plateau edges, thinner on the terraces and out across the valley.
    const x = (rand() * 2 - 1) * (ring < 0.7 ? 62 : 180);
    const z = ring < 0.7 ? -56 + rand() * 116 : -200 + rand() * 120;
    if (!clearOfBuilding(x, z)) continue;
    const y = groundAt(x, z);
    if (y === null) continue;
    pines.push({ x, y, z, r: 1.5 + rand() * 1.4, h: 6 + rand() * 6 });
  }
  // Cypress avenue lining the arrival courtyard, plus a few sentinels.
  for (const x of [-20, 20]) for (let z = -31; z <= -9; z += 4.4) cypresses.push({ x, y: 0, z, r: 0.75, h: 8.5 + rand() * 2 });
  for (let i = 0; i < 18; i++) {
    const x = (rand() * 2 - 1) * 60;
    const z = 20 + rand() * 40;
    if (clearOfBuilding(x, z)) cypresses.push({ x, y: 0, z, r: 0.7 + rand() * 0.25, h: 7 + rand() * 4 });
  }
  return { pines, cypresses };
}

const TREES = plantTrees();

function Forest({ items, kind }: { items: TreeItem[]; kind: "pine" | "cypress" }) {
  const crowns = useRef<THREE.InstancedMesh>(null);
  const trunks = useRef<THREE.InstancedMesh>(null);
  const crownGeo = cachedGeometry(`crown|${kind}`, () => new THREE.ConeGeometry(1, 1, kind === "pine" ? 7 : 9).translate(0, 0.5, 0));
  const trunkGeo = cachedGeometry("trunk", () => new THREE.CylinderGeometry(0.12, 0.18, 1, 6).translate(0, 0.5, 0));
  const crownMat = customMaterial(`crown|${kind}`, () => new THREE.MeshStandardMaterial({ color: kind === "pine" ? "#2E3B31" : "#34402F", roughness: 0.92, flatShading: true }));
  const trunkMat = customMaterial("trunk", () => new THREE.MeshStandardMaterial({ color: "#3B2E25", roughness: 1 }));

  useLayoutEffect(() => {
    const c = crowns.current;
    const t = trunks.current;
    if (!c || !t) return;
    const o = new THREE.Object3D();
    items.forEach((tree, i) => {
      const trunkH = kind === "pine" ? tree.h * 0.18 : tree.h * 0.08;
      o.position.set(tree.x, tree.y + trunkH * 0.85, tree.z);
      o.scale.set(tree.r, tree.h, tree.r);
      o.rotation.y = (i * 1.7) % (Math.PI * 2);
      o.updateMatrix();
      c.setMatrixAt(i, o.matrix);
      o.position.set(tree.x, tree.y, tree.z);
      o.scale.set(1, trunkH, 1);
      o.updateMatrix();
      t.setMatrixAt(i, o.matrix);
    });
    c.instanceMatrix.needsUpdate = true;
    t.instanceMatrix.needsUpdate = true;
    c.computeBoundingSphere();
    t.computeBoundingSphere();
  }, [items, kind]);

  return (
    <group>
      <instancedMesh ref={crowns} args={[crownGeo, crownMat, items.length]} castShadow receiveShadow />
      <instancedMesh ref={trunks} args={[trunkGeo, trunkMat, items.length]} castShadow />
    </group>
  );
}

const LANTERNS: [number, number][] = [-7, -2.5, 2.5, 7].flatMap((x) => [
  [x, -28.9],
  [x, -21.1],
]);

function lanternMaterial() {
  return customMaterial("lantern", () => new THREE.MeshStandardMaterial({ color: "#3A332B", roughness: 0.8, emissive: "#F4C98A", emissiveIntensity: 0.5 }));
}

export function Landscape() {
  const lawn = customMaterial("lawn", () => new THREE.MeshStandardMaterial({ color: "#59634D", roughness: 1 }));
  const valley = customMaterial("valley", () => new THREE.MeshStandardMaterial({ color: "#3E4838", roughness: 1 }));
  const hedge = customMaterial("hedge", () => new THREE.MeshStandardMaterial({ color: "#46523C", roughness: 0.95, flatShading: true }));

  useFrame(() => {
    const m = lanternMaterial();
    m.emissive.copy(liveMood.glowColor);
    m.emissiveIntensity = 0.15 + liveMood.glow * 2.2;
  });

  return (
    <group>
      {/* Plateau and terraced retaining walls stepping down to the valley */}
      <Bx x={[-62, 62]} y={[-12.5, 0]} z={[-34, 62]} m={lawn} cast={false} />
      {TERRACES.map((t) => (
        <Bx key={t.top} x={[-62, 62]} y={[-12.5, t.top]} z={[t.z0, t.z1]} m={lawn} cast={false} />
      ))}
      {[
        { z: -34, lo: -3, hi: 0 },
        { z: -42, lo: -6.5, hi: -3 },
        { z: -50, lo: -10, hi: -6.5 },
        { z: -58, lo: VALLEY_Y, hi: -10 },
      ].map((w) => (
        <Bx key={w.z} x={[-62, 62]} y={[w.lo, w.hi + 0.35]} z={[w.z - 0.45, w.z]} m="facade-limestone" />
      ))}
      <mesh rotation-x={-Math.PI / 2} position={[0, VALLEY_Y - 0.02, -200]} material={valley} receiveShadow>
        <circleGeometry args={[1500, 48]} />
      </mesh>
      {/* The Ganga, far below to the north */}
      <mesh rotation-x={-Math.PI / 2} position={[0, VALLEY_Y + 0.05, -300]} material={presetMaterial("pool-water", "river")}>
        <planeGeometry args={[2400, 70]} />
      </mesh>

      {/* Arrival courtyard: travertine paving, reflection pool, lanterns, clipped hedges */}
      <Bx x={[-18.5, 18.5]} y={[0, 0.04]} z={[-33.5, -5]} m="floor-travertine" cast={false} />
      <ReflectionPool width={16} depth={6.4} position={[0, 0.07, -25]} coping={0.35} variant="court" />
      {LANTERNS.map(([x, z]) => (
        <Bx key={`${x}-${z}`} x={[x - 0.12, x + 0.12]} y={[0.04, 0.75]} z={[z - 0.12, z + 0.12]} m={lanternMaterial()} />
      ))}
      <Bx x={[-17.5, -10.5]} y={[0.04, 0.9]} z={[-32.5, -30.8]} m={hedge} />
      <Bx x={[10.5, 17.5]} y={[0.04, 0.9]} z={[-32.5, -30.8]} m={hedge} />
      <Bx x={[-62, -18.5]} y={[0, 0.03]} z={[-27.5, -22.5]} m="floor-terrazzo" cast={false} />

      <Forest items={TREES.pines} kind="pine" />
      <Forest items={TREES.cypresses} kind="cypress" />
    </group>
  );
}
