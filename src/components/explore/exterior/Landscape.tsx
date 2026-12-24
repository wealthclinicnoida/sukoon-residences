"use client";

/**
 * The site: a steep, pine-and-oak ridge that the building is stepped into. The slope
 * rises gently behind it (south, uphill, where the plinth is buried) and falls away
 * hard in front of it (north) into a deep valley, with the Ganga far below. A cut
 * motor court on the east flank serves the B2 arrival.
 *
 * The terrain (lib/site-terrain.ts) is schematic: the real contours await the plot survey.
 */
import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { mulberry32 } from "@/lib/plates";
import { COURT, DRIVE, groundAt, SITE_HX, VALLEY_FLOOR } from "@/lib/site-terrain";
import { cachedGeometry } from "@/components/three/geometry";
import { customMaterial, presetMaterial } from "@/components/three/materials";
import { liveMood } from "@/components/three/mood";
import { Bx } from "@/components/explore/residence/parts";

interface TreeItem {
  x: number;
  y: number;
  z: number;
  r: number;
  h: number;
}

const HX = SITE_HX;

/* ------------------------------------------------------------------ */
/* Terrain                                                             */
/* ------------------------------------------------------------------ */

const TERRAIN = { x0: -200, x1: 200, z0: -240, z1: 120, step: 1.6 };

function terrainGeometry(): THREE.BufferGeometry {
  return cachedGeometry("site-terrain", () => {
    const nx = Math.round((TERRAIN.x1 - TERRAIN.x0) / TERRAIN.step);
    const nz = Math.round((TERRAIN.z1 - TERRAIN.z0) / TERRAIN.step);
    const g = new THREE.PlaneGeometry(TERRAIN.x1 - TERRAIN.x0, TERRAIN.z1 - TERRAIN.z0, nx, nz);
    g.rotateX(-Math.PI / 2);
    g.translate((TERRAIN.x0 + TERRAIN.x1) / 2, 0, (TERRAIN.z0 + TERRAIN.z1) / 2);
    const pos = g.getAttribute("position") as THREE.BufferAttribute;
    const smooth = (t: number) => {
      const c = Math.min(1, Math.max(0, t));
      return c * c * (3 - 2 * c);
    };
    for (let i = 0; i < pos.count; i++) pos.setY(i, groundAt(pos.getX(i), pos.getZ(i)));
    g.computeVertexNormals();
    // Grass on the gentle ground, bare rock and scree where the slope is steep.
    const normals = g.getAttribute("normal") as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const grass = new THREE.Color("#55604A");
    const rock = new THREE.Color("#6B6253");
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const steep = smooth((0.86 - normals.getY(i)) / 0.3);
      c.copy(grass).lerp(rock, steep * 0.85);
      colors.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.computeBoundingSphere();
    return g;
  });
}

/* ------------------------------------------------------------------ */
/* Trees                                                               */
/* ------------------------------------------------------------------ */

function clearOfBuilding(x: number, z: number): boolean {
  // Footprint, the cantilevered terrace and the view straight down from it.
  if (Math.abs(x) < 24 && z > -36 && z < 19) return false;
  if (x > COURT.x0 - 2 && x < COURT.x1 + 3 && z > COURT.z0 - 3 && z < COURT.z1 + 3) return false;
  if (x > DRIVE.x0 - 2 && x < DRIVE.x1 + 2 && z > COURT.z1 && z < 72) return false;
  return true;
}

function plantTrees(): { pines: TreeItem[]; cypresses: TreeItem[] } {
  const rand = mulberry32(2024);
  const pines: TreeItem[] = [];
  const cypresses: TreeItem[] = [];
  let guard = 0;
  while (pines.length < 220 && guard++ < 6000) {
    const ring = rand();
    // Dense on the ridge around the building, thinning down the slope and across the valley.
    const x = (rand() * 2 - 1) * (ring < 0.65 ? 70 : 190);
    const z = ring < 0.65 ? -60 + rand() * 120 : -235 + rand() * 350;
    if (!clearOfBuilding(x, z)) continue;
    pines.push({ x, y: groundAt(x, z), z, r: 1.5 + rand() * 1.4, h: 6 + rand() * 6 });
  }
  // A cypress line along the drive, and a few sentinels on the uphill garden.
  for (let z = 10; z <= 60; z += 5.5) cypresses.push({ x: DRIVE.x1 + 1.6, y: groundAt(DRIVE.x1 + 1.6, z), z, r: 0.75, h: 8.5 + rand() * 2 });
  for (let i = 0; i < 16; i++) {
    const x = (rand() * 2 - 1) * 50;
    const z = 20 + rand() * 40;
    if (clearOfBuilding(x, z)) cypresses.push({ x, y: groundAt(x, z), z, r: 0.7 + rand() * 0.25, h: 7 + rand() * 4 });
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
      o.position.set(tree.x, tree.y - 0.4, tree.z);
      o.scale.set(1, trunkH + 0.4, 1);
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

/* ------------------------------------------------------------------ */

const LANTERNS: [number, number][] = [
  [COURT.x1 - 0.6, -6],
  [COURT.x1 - 0.6, -1],
  [COURT.x1 - 0.6, 4],
  [DRIVE.x0 - 0.6, 12],
  [DRIVE.x0 - 0.6, 20],
];

function lanternMaterial() {
  return customMaterial("lantern", () => new THREE.MeshStandardMaterial({ color: "#3A332B", roughness: 0.8, emissive: "#F4C98A", emissiveIntensity: 0.5 }));
}

export function Landscape() {
  const ground = customMaterial("terrain", () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
  const valley = customMaterial("valley", () => new THREE.MeshStandardMaterial({ color: "#3E4838", roughness: 1 }));

  useFrame(() => {
    const m = lanternMaterial();
    m.emissive.copy(liveMood.glowColor);
    m.emissiveIntensity = 0.15 + liveMood.glow * 2.2;
  });

  return (
    <group>
      <mesh geometry={terrainGeometry()} material={ground} receiveShadow />
      <mesh rotation-x={-Math.PI / 2} position={[0, VALLEY_FLOOR - 0.5, -200]} material={valley} receiveShadow>
        <circleGeometry args={[1500, 48]} />
      </mesh>
      {/* The Ganga, far below to the north */}
      <mesh rotation-x={-Math.PI / 2} position={[0, VALLEY_FLOOR - 0.4, -330]} material={presetMaterial("pool-water", "river")}>
        <planeGeometry args={[2400, 70]} />
      </mesh>

      {/* Motor court and drive: river-stone paving between limestone retaining walls */}
      <Bx x={[COURT.x0, COURT.x1]} y={[-2.5, 0.04]} z={[COURT.z0, COURT.z1]} m="floor-river-stone" cast={false} />
      <Bx x={[COURT.x1, COURT.x1 + 0.6]} y={[-2.5, 6.8]} z={[COURT.z0, COURT.z1 + 0.6]} m="facade-limestone" />
      <Bx x={[COURT.x0, COURT.x1 + 0.6]} y={[-2.5, 1.1]} z={[COURT.z0 - 0.6, COURT.z0]} m="facade-limestone" />
      <Bx x={[HX, DRIVE.x0]} y={[-0.3, 7.2]} z={[COURT.z1, COURT.z1 + 0.6]} m="facade-limestone" />
      {LANTERNS.map(([x, z]) => {
        const y = Math.max(0, groundAt(x, z));
        return <Bx key={`${x}-${z}`} x={[x - 0.12, x + 0.12]} y={[y, y + 0.75]} z={[z - 0.12, z + 0.12]} m={lanternMaterial()} />;
      })}

      <Forest items={TREES.pines} kind="pine" />
      <Forest items={TREES.cypresses} kind="cypress" />
    </group>
  );
}
