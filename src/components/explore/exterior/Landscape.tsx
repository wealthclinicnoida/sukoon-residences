"use client";

/**
 * The site: a steep ridge of chir pine, deodar and broadleaf oak that the building is
 * stepped into. The slope rises gently behind it (south, uphill, where the plinth is
 * buried) and falls away hard in front of it (north) into a deep valley. A cut motor
 * court on the east flank serves the B2 arrival, and the drive climbs from it up the
 * slope into the trees.
 *
 * Ground: the shared terrain (components/three/terrain-material.ts) blends four CC0
 * photographic grounds per pixel (lush and dry grass, needle and leaf litter, triplanar
 * rock with moss on the ledges) with anti-tiling, roughness maps and rain puddles.
 * Dressing: instanced boulders and outcrops on the steep faces, scree below them, ferns
 * in the shade, grass tufts near the camera, all placed on `groundAt`.
 *
 * Beyond this grid the valley, the curved Ganga and the far forested spurs belong to
 * ValleyContext (components/three/ValleyContext.tsx).
 *
 * The terrain (lib/site-terrain.ts) is schematic: the real contours await the plot survey.
 */
import { useFrame } from "@react-three/fiber";
import { useEffect } from "react";
import * as THREE from "three";
import { mulberry32 } from "@/lib/plates";
import { COURT, DRIVE, groundAt, SITE_HX } from "@/lib/site-terrain";
import { cachedGeometry } from "@/components/three/geometry";
import { customMaterial, presetMaterial } from "@/components/three/materials";
import { duskOf, liveMood } from "@/components/three/mood";
import { loadPbrSet } from "@/components/three/pbr-textures";
import { NO_REFLECT_LAYER } from "@/components/three/post-state";
import { buildDriveGeometry, DRIVE_END, litterAt, SITE_TERRAIN } from "@/components/three/site-ground";
import { applyTerrainSets, buildTerrainGeometry, createTerrainMaterial, valueNoise } from "@/components/three/terrain-material";
import { Boulders, Ferns, type FernSpec, type RockSpec } from "@/components/three/Understorey";
import { Forest, GrassField, type TreeSpec } from "@/components/three/Vegetation";
import { applyWetness } from "@/components/three/weather-state";
import { Bx, Cyl } from "@/components/explore/residence/parts";

const HX = SITE_HX;

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/* ------------------------------------------------------------------ */
/* Terrain                                                             */
/* ------------------------------------------------------------------ */

const terrainGeometry = () => cachedGeometry("site-terrain-v3", () => buildTerrainGeometry({ bounds: SITE_TERRAIN, ground: groundAt, litter: litterAt }));
const terrainMaterial = () => customMaterial("terrain-v3", createTerrainMaterial);

function Terrain() {
  const ground = terrainMaterial();

  useEffect(() => {
    let live = true;
    Promise.all([loadPbrSet("grass"), loadPbrSet("rock"), loadPbrSet("earth"), loadPbrSet("litter"), loadPbrSet("mossyRock")])
      .then(([grass, rock, earth, litter, moss]) => {
        // Fetched here, not captured from render: the cached material is shared state.
        if (live) applyTerrainSets(terrainMaterial(), { grass, rock, earth, litter, moss });
      })
      .catch(() => {
        // The blended flat colours stay.
      });
    return () => {
      live = false;
    };
  }, []);

  return <mesh geometry={terrainGeometry()} material={ground} receiveShadow />;
}

/* ------------------------------------------------------------------ */
/* Placement                                                           */
/* ------------------------------------------------------------------ */

function clearOfBuilding(x: number, z: number): boolean {
  // Footprint, the cantilevered terrace and the view straight down from it.
  if (Math.abs(x) < 24 && z > -36 && z < 19) return false;
  if (x > COURT.x0 - 2 && x < COURT.x1 + 3 && z > COURT.z0 - 3 && z < COURT.z1 + 3) return false;
  if (x > DRIVE.x0 - 2 && x < DRIVE.x1 + 2 && z > COURT.z1 && z < DRIVE_END + 4) return false;
  return true;
}

/** Ground slope (rise over run) at a point. */
function slopeAt(x: number, z: number): number {
  const dx = groundAt(x + 1, z) - groundAt(x - 1, z);
  const dz = groundAt(x, z + 1) - groundAt(x, z - 1);
  return Math.hypot(dx, dz) / 2;
}

function plantTrees(): TreeSpec[] {
  const rand = mulberry32(2024);
  const trees: TreeSpec[] = [];
  let guard = 0;
  let count = 0;
  while (count < 230 && guard++ < 6000) {
    const ring = rand();
    // Dense on the ridge around the building, thinning down the slope and across the valley.
    const x = (rand() * 2 - 1) * (ring < 0.65 ? 70 : 190);
    const z = ring < 0.65 ? -60 + rand() * 120 : -235 + rand() * 350;
    if (!clearOfBuilding(x, z)) continue;
    const y = groundAt(x, z);
    // Broadleaf oak in the moist gullies low on the valley face; deodar on the cooler
    // uphill ground; chir pine on the sunny, steep valley slopes.
    const gully = z < -24 && y < -30 && valueNoise(x * 0.04 + 1.7, z * 0.04) > 0.55;
    if (gully && rand() < 0.7) {
      trees.push({ x, y, z, h: 9 + rand() * 5, kind: "oak", spread: 0.9 + rand() * 0.4 });
    } else {
      const deodar = rand() < (z > -10 ? 0.62 : 0.28);
      trees.push({ x, y, z, h: deodar ? 9 + rand() * 7 : 8 + rand() * 6, kind: deodar ? "deodar" : "chir" });
    }
    count++;
  }
  // Oaks framing the arrival and the uphill garden.
  for (const [x, z, h] of [
    [38, -14, 10.5],
    [40, 10, 11.5],
    [-34, 24, 10],
    [-46, -6, 12],
    [20, 30, 9.5],
  ] as const) {
    if (clearOfBuilding(x, z)) trees.push({ x, y: groundAt(x, z), z, h, kind: "oak", spread: 1.1 });
  }
  // A cypress line along the drive, and a few sentinels on the uphill garden.
  for (let z = 10; z <= DRIVE_END - 2; z += 5.5) trees.push({ x: DRIVE.x1 + 1.6, y: groundAt(DRIVE.x1 + 1.6, z), z, h: 8.5 + rand() * 2, kind: "cypress" });
  for (let i = 0; i < 16; i++) {
    const x = (rand() * 2 - 1) * 50;
    const z = 20 + rand() * 40;
    if (clearOfBuilding(x, z)) trees.push({ x, y: groundAt(x, z), z, h: 7 + rand() * 4, kind: "cypress" });
  }
  // Where the drive leaves the court cut it runs into the forest: deodars close on both sides.
  for (let z = DRIVE_END - 14; z < DRIVE_END + 30; z += 4.2) {
    for (const side of [-1, 1]) {
      const x = side < 0 ? DRIVE.x0 - 3.5 - rand() * 4 : DRIVE.x1 + 4 + rand() * 5;
      trees.push({ x, y: groundAt(x, z), z, h: 10 + rand() * 6, kind: "deodar" });
    }
  }
  // Understorey: shrubs along the court walls and scattered over the uphill garden.
  for (let z = COURT.z0 + 1; z < COURT.z1; z += 2.6) trees.push({ x: COURT.x0 + 0.9, y: Math.max(0, groundAt(COURT.x0 + 0.9, z)), z, h: 0.9 + rand() * 0.5, kind: "shrub" });
  for (let i = 0; i < 60; i++) {
    const x = (rand() * 2 - 1) * 64;
    const z = -55 + rand() * 115;
    if (clearOfBuilding(x, z)) trees.push({ x, y: groundAt(x, z), z, h: 0.8 + rand() * 1.0, kind: "shrub", spread: 1 + rand() * 0.5 });
  }
  return trees;
}

const TREES = plantTrees();

function placeRocks(): RockSpec[] {
  const rand = mulberry32(7331);
  const rocks: RockSpec[] = [];
  let guard = 0;
  // Outcrops: big, squat, half-buried on the steep faces of the valley side and the flanks.
  while (rocks.length < 70 && guard++ < 4000) {
    const x = (rand() * 2 - 1) * 150;
    const z = -180 + rand() * 230;
    if (!clearOfBuilding(x, z)) continue;
    const slope = slopeAt(x, z);
    if (slope < 0.55) continue;
    rocks.push({ x, y: groundAt(x, z), z, s: 2.2 + rand() * 3.4, sy: 0.55 + rand() * 0.3, yaw: rand() * 6.28, tilt: (rand() - 0.5) * 0.5 });
  }
  // Scree: small stones collected at the foot of the steep ground.
  guard = 0;
  let scree = 0;
  while (scree < 120 && guard++ < 6000) {
    const x = (rand() * 2 - 1) * 110;
    const z = -150 + rand() * 210;
    if (!clearOfBuilding(x, z)) continue;
    const slope = slopeAt(x, z);
    if (slope < 0.25 || slope > 0.75) continue;
    rocks.push({ x, y: groundAt(x, z), z, s: 0.3 + rand() * 0.7, sy: 0.6 + rand() * 0.3, yaw: rand() * 6.28, tilt: (rand() - 0.5) * 0.8 });
    scree++;
  }
  // A few sculptural boulders in the uphill garden and by the arrival.
  for (const [x, z, s] of [
    [-22, 22, 1.6],
    [-26, 25, 0.9],
    [12, 26, 1.3],
    [35, -10, 1.8],
    [36.5, -7.5, 0.8],
    [34, 8, 1.2],
    [-30, -2, 1.5],
  ] as const) {
    rocks.push({ x, y: groundAt(x, z), z, s, sy: 0.7, yaw: x * 0.7 + z, tilt: 0.1 });
  }
  return rocks;
}

const ROCKS = placeRocks();

function placeFerns(): FernSpec[] {
  const rand = mulberry32(5150);
  const ferns: FernSpec[] = [];
  let guard = 0;
  while (ferns.length < 320 && guard++ < 9000) {
    const x = (rand() * 2 - 1) * 70;
    const z = -70 + rand() * 135;
    if (!clearOfBuilding(x, z)) continue;
    if (slopeAt(x, z) > 0.8) continue;
    // Shaded ground: under the forest edge and in the lee of the building.
    const shade = smooth((Math.abs(x) - 22) / 18) + smooth((-z - 30) / 20) + valueNoise(x * 0.11, z * 0.11) * 0.6;
    if (rand() > shade * 0.6) continue;
    ferns.push({ x, y: groundAt(x, z), z, s: 0.9 + rand() * 0.9, yaw: rand() * 6.28 });
  }
  // Clumps against the court walls.
  for (let z = COURT.z0 + 0.6; z < COURT.z1 - 0.4; z += 1.1) ferns.push({ x: COURT.x1 - 0.7, y: 0.02, z, s: 0.75 + rand() * 0.4, yaw: rand() * 6.28 });
  return ferns;
}

const FERNS = placeFerns();

function placeGrass() {
  const rand = mulberry32(8080);
  const tufts: { x: number; y: number; z: number; h: number; w: number; r: number }[] = [];
  let guard = 0;
  while (tufts.length < 5200 && guard++ < 30000) {
    const x = (rand() * 2 - 1) * 75;
    const z = -60 + rand() * 135;
    if (!clearOfBuilding(x, z)) continue;
    const slope = slopeAt(x, z);
    if (slope > 0.7) continue;
    // Thinner on the litter under the trees, dense in the open garden.
    if (rand() < litterAt(x, z) * 0.75) continue;
    tufts.push({ x, y: groundAt(x, z), z, h: 0.32 + rand() * 0.45, w: 0.5 + rand() * 0.6, r: rand() * 6.28 });
  }
  return tufts;
}

const GRASS = placeGrass();

/* ------------------------------------------------------------------ */
/* Motor court and drive                                               */
/* ------------------------------------------------------------------ */

/** The paved drive: a ribbon following the cut from the court up into the trees. */
function driveGeometry(): THREE.BufferGeometry {
  return cachedGeometry("site-drive", buildDriveGeometry);
}

/** Kerb stones along both edges of the drive, stepping with the gradient. */
function kerbGeometry(): THREE.BufferGeometry {
  return cachedGeometry("site-kerbs", () => {
    const parts: THREE.BufferGeometry[] = [];
    const box = new THREE.BoxGeometry(0.3, 0.2, 1.2);
    for (let z = COURT.z1 + 1.2; z < DRIVE_END; z += 1.2) {
      for (const x of [DRIVE.x0 + 0.17, DRIVE.x1 - 0.17]) {
        const y = groundAt(x, z) + 0.09;
        const pitch = Math.atan2(groundAt(x, z + 0.6) - groundAt(x, z - 0.6), 1.2);
        const b = box.clone();
        b.rotateX(-pitch);
        b.translate(x, y, z);
        parts.push(b);
      }
    }
    box.dispose();
    const merged = mergeBoxes(parts);
    for (const p of parts) p.dispose();
    return merged;
  });
}

function mergeBoxes(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let count = 0;
  let indices = 0;
  for (const p of parts) {
    count += p.getAttribute("position").count;
    indices += p.index?.count ?? 0;
  }
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const index = new Uint32Array(indices);
  let v = 0;
  let k = 0;
  for (const p of parts) {
    const pp = p.getAttribute("position") as THREE.BufferAttribute;
    const pn = p.getAttribute("normal") as THREE.BufferAttribute;
    for (let i = 0; i < pp.count; i++) {
      position.set([pp.getX(i), pp.getY(i), pp.getZ(i)], (v + i) * 3);
      normal.set([pn.getX(i), pn.getY(i), pn.getZ(i)], (v + i) * 3);
      // Metric UVs: project on the dominant plane.
      const ax = Math.abs(pn.getX(i));
      const ay = Math.abs(pn.getY(i));
      uv.set(ax > 0.5 ? [pp.getZ(i), pp.getY(i)] : ay > 0.5 ? [pp.getX(i), pp.getZ(i)] : [pp.getX(i), pp.getY(i)], (v + i) * 2);
    }
    const idx = p.index!;
    for (let i = 0; i < idx.count; i++) index[k + i] = idx.getX(i) + v;
    v += pp.count;
    k += idx.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(position, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeBoundingSphere();
  return g;
}

/** Bollard lanterns: bronze posts with a lit band under the cap. */
const LANTERNS: [number, number][] = [
  [COURT.x1 - 0.8, -7],
  [COURT.x1 - 0.8, -2],
  [COURT.x1 - 0.8, 3],
  [DRIVE.x0 - 0.55, 12],
  [DRIVE.x0 - 0.55, 22],
  [DRIVE.x0 - 0.55, 32],
  [DRIVE.x0 - 0.55, 42],
  [DRIVE.x0 - 0.55, 52],
];

function lanternMaterial() {
  return customMaterial("lantern", () => new THREE.MeshStandardMaterial({ color: "#3A332B", roughness: 0.6, emissive: "#F4C98A", emissiveIntensity: 0.5 }));
}

/** Exterior variants of the presets (own instances: only these get wet in the rain). */
function siteMats() {
  return {
    paving: applyWetness(presetMaterial("paving-slate", "site"), { porosity: 0.55, coat: true }),
    stone: applyWetness(presetMaterial("facade-limestone", "site"), { porosity: 0.7 }),
    footing: applyWetness(presetMaterial("concrete-board", "site"), { porosity: 0.6 }),
    kerb: applyWetness(presetMaterial("stone-basalt", "site"), { porosity: 0.3, coat: true }),
    bronze: applyWetness(presetMaterial("metal-matte-bronze", "site"), { porosity: 0.05, coat: true }),
    slot: customMaterial("site-slot", () => new THREE.MeshStandardMaterial({ color: "#101214", roughness: 0.7, metalness: 0.6 })),
  };
}

function MotorCourt() {
  const m = siteMats();
  return (
    <group>
      {/* Split slate setts over the court, with a basalt kerb and a slot drain along the east wall */}
      <Bx x={[COURT.x0, COURT.x1]} y={[-2.5, 0.04]} z={[COURT.z0, COURT.z1]} m={m.paving} cast={false} />
      <Bx x={[COURT.x1 - 0.55, COURT.x1]} y={[0.04, 0.06]} z={[COURT.z0 + 0.2, COURT.z1 - 0.2]} m={m.slot} cast={false} />
      <Bx x={[COURT.x1 - 0.62, COURT.x1 - 0.55]} y={[0.0, 0.16]} z={[COURT.z0 + 0.2, COURT.z1]} m={m.kerb} />
      <Bx x={[COURT.x0 + 0.6, COURT.x1 - 0.6]} y={[0.0, 0.16]} z={[COURT.z0 + 0.2, COURT.z0 + 0.5]} m={m.kerb} />

      {/* Retaining walls: limestone over a board-formed footing course, bronze copings */}
      <Bx x={[COURT.x1, COURT.x1 + 0.6]} y={[-2.5, 0.55]} z={[COURT.z0, COURT.z1 + 0.6]} m={m.footing} />
      <Bx x={[COURT.x1, COURT.x1 + 0.6]} y={[0.55, 6.8]} z={[COURT.z0, COURT.z1 + 0.6]} m={m.stone} />
      <Bx x={[COURT.x0, COURT.x1 + 0.6]} y={[-2.5, 1.1]} z={[COURT.z0 - 0.6, COURT.z0]} m={m.stone} />
      <Bx x={[HX, DRIVE.x0]} y={[-0.3, 0.55]} z={[COURT.z1, COURT.z1 + 0.6]} m={m.footing} />
      <Bx x={[HX, DRIVE.x0]} y={[0.55, 7.2]} z={[COURT.z1, COURT.z1 + 0.6]} m={m.stone} />
      {/* Recessed shadow joints every 3 m along the long wall */}
      {[-6, -3, 0, 3].map((z) => (
        <Bx key={z} x={[COURT.x1 - 0.015, COURT.x1 + 0.01]} y={[0.55, 6.8]} z={[z - 0.012, z + 0.012]} m={m.slot} cast={false} />
      ))}
      <Bx x={[COURT.x1 - 0.06, COURT.x1 + 0.66]} y={[6.8, 6.88]} z={[COURT.z0 - 0.04, COURT.z1 + 0.64]} m={m.bronze} />
      <Bx x={[COURT.x0 - 0.04, COURT.x1 + 0.64]} y={[1.1, 1.18]} z={[COURT.z0 - 0.66, COURT.z0 + 0.06]} m={m.bronze} />
      <Bx x={[HX, DRIVE.x0]} y={[7.2, 7.28]} z={[COURT.z1 - 0.06, COURT.z1 + 0.66]} m={m.bronze} />

      {/* The drive climbing out of the court into the trees, kerbed both sides */}
      <mesh geometry={driveGeometry()} material={m.paving} receiveShadow />
      <mesh geometry={kerbGeometry()} material={m.kerb} castShadow receiveShadow />

      {LANTERNS.map(([x, z]) => {
        const y = Math.max(0, groundAt(x, z));
        return (
          <group key={`${x}-${z}`}>
            <Cyl at={[x, z]} y={[y, y + 0.72]} r={0.075} m={m.bronze} segments={12} />
            <Cyl at={[x, z]} y={[y + 0.72, y + 0.84]} r={0.068} m={lanternMaterial()} segments={12} cast={false} />
            <Cyl at={[x, z]} y={[y + 0.84, y + 0.88]} r={0.1} m={m.bronze} segments={12} />
          </group>
        );
      })}
    </group>
  );
}

/* ------------------------------------------------------------------ */

export function Landscape({ still = false }: { still?: boolean }) {
  useFrame(() => {
    const m = lanternMaterial();
    m.emissive.copy(liveMood.glowColor);
    m.emissiveIntensity = 0.04 + duskOf(liveMood) * liveMood.glow * 3.2;
  });

  return (
    <group>
      <Terrain />
      <MotorCourt />
      <Boulders items={ROCKS} />
      <Ferns items={FERNS} />
      {/* Tufts fade out by 80 m; mirrors never show them, so they skip the pool's pass. */}
      <GrassField items={GRASS} layer={NO_REFLECT_LAYER} />
      <Forest trees={TREES} still={still} />
    </group>
  );
}
