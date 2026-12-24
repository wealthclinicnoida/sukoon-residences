"use client";

/**
 * Sukoon, as a procedural model: courtyard podium (L0), wellness deck with the
 * infinity pool (L1), five residence floors on cantilevered limestone slabs with
 * dark cedar louvres (L2–L6), and the Sky Villa duplex (L7–L8) under a deep roof.
 *
 * World space: building centred on the origin, +x east, +z south (north = −z),
 * plan (0, 0) at world (−17.2, ·, −13). Each level owns its own material
 * instances so floor isolation can lift and dim levels independently.
 */
import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { LevelId } from "@/data/ids";
import { building, type BuildingLevel } from "@/data/residences";
import { cachedGeometry, metricBox } from "@/components/three/geometry";
import { customMaterial, presetMaterial } from "@/components/three/materials";
import { liveMood } from "@/components/three/mood";
import { ReflectionPool } from "@/components/three/ReflectionPool";
import { Bx, Cyl } from "@/components/explore/residence/parts";
import { useExploreStore } from "../explore-store";
import { isolationTarget, liveFade, liveLift } from "./isolation";

const HX = building.plate.width / 2;
const HZ = building.plate.depth / 2;

const along = (from: number, to: number, step: number, fixed: number, axis: "x" | "z"): [number, number][] => {
  const n = Math.max(1, Math.round((to - from) / step));
  return Array.from({ length: n + 1 }, (_, i) => {
    const v = from + ((to - from) * i) / n;
    return axis === "x" ? [v, fixed] : [fixed, v];
  });
};

/** Cedar louvre layouts, shared by every level that uses them. */
const FINS = {
  resWest: along(-10.4, 10.6, 0.6, -HX - 0.25, "z"),
  resEast: along(-10.4, 10.6, 0.6, HX + 0.25, "z"),
  resNorthA: along(-16.8, -14, 0.5, -11.25, "x"),
  resNorthB: along(14, 16.8, 0.5, -11.05, "x"),
  spaWest: along(-8.2, 11.8, 0.6, -15.55, "z"),
  spaEast: along(-8.2, 11.8, 0.6, 15.55, "z"),
  villaWest: along(-9.6, 0.6, 0.6, -HX - 0.25, "z"),
  villaEast: along(-9.6, 0.6, 0.6, HX + 0.25, "z"),
};

/* ------------------------------------------------------------------ */
/* Per-level materials                                                 */
/* ------------------------------------------------------------------ */

interface LevelMats {
  stone: THREE.MeshPhysicalMaterial;
  cedar: THREE.MeshPhysicalMaterial;
  concrete: THREE.MeshPhysicalMaterial;
  glass: THREE.MeshPhysicalMaterial;
  bronze: THREE.MeshPhysicalMaterial;
  deck: THREE.MeshPhysicalMaterial;
  water: THREE.MeshPhysicalMaterial;
  glow: THREE.MeshStandardMaterial;
  planting: THREE.MeshStandardMaterial;
  ring: THREE.LineBasicMaterial;
}

function levelMats(id: LevelId): LevelMats {
  return {
    stone: presetMaterial("facade-limestone", id),
    cedar: presetMaterial("facade-cedar", id),
    concrete: presetMaterial("concrete-board", id),
    glass: presetMaterial("glass-clear", id),
    bronze: presetMaterial("metal-matte-bronze", id),
    deck: presetMaterial("floor-river-stone", id),
    water: presetMaterial("pool-water", id),
    glow: customMaterial(`glow|${id}`, () => new THREE.MeshStandardMaterial({ color: "#2A2622", roughness: 0.95, emissive: "#F4C98A", emissiveIntensity: 0.4 })),
    planting: customMaterial(`planting|${id}`, () => new THREE.MeshStandardMaterial({ color: "#4D5A41", roughness: 0.92, flatShading: true })),
    ring: customMaterial(`ring|${id}`, () => new THREE.LineBasicMaterial({ color: "#A88B5D", transparent: true, opacity: 0, depthTest: false })),
  };
}

function fadeMaterial(m: THREE.Material, f: number) {
  const ud = m.userData as { base?: number; alwaysTransparent?: boolean };
  if (ud.base === undefined) {
    ud.base = m.opacity;
    ud.alwaysTransparent = m.transparent;
  }
  const transparent = ud.alwaysTransparent || f < 0.995;
  if (m.transparent !== transparent) {
    m.transparent = transparent;
    m.needsUpdate = true;
  }
  m.opacity = ud.base * f;
  m.depthWrite = ud.alwaysTransparent ? false : f > 0.55;
}

/* ------------------------------------------------------------------ */
/* Instanced fins and mullions                                         */
/* ------------------------------------------------------------------ */

interface FinsProps {
  points: [number, number][];
  y: number;
  h: number;
  w: number;
  d: number;
  material: THREE.Material;
}

function Fins({ points, y, h, w, d, material }: FinsProps) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geometry = metricBox(w, h, d);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const o = new THREE.Object3D();
    points.forEach(([x, z], i) => {
      o.position.set(x, y + h / 2, z);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [points, y, h]);
  return <instancedMesh ref={ref} args={[geometry, material, points.length]} castShadow receiveShadow />;
}

/** Glazing with a lit interior behind: glow volume, glass skin and bronze mullions. */
function Glazed({ axis, at, from, to, y, h, depth, inward, m, volume = true }: { axis: "x" | "z"; at: number; from: number; to: number; y: number; h: number; depth: number; inward: 1 | -1; m: LevelMats; volume?: boolean }) {
  const mullions = useMemo(() => along(from, to, 1.5, at - inward * 0.03, axis), [from, to, at, inward, axis]);
  const len = to - from;
  const mid = (from + to) / 2;
  const volumeCentre = at + inward * (depth / 2 + 0.04);
  return (
    <group>
      {axis === "x" ? (
        <>
          {volume && <mesh position={[mid, y + h / 2, volumeCentre]} geometry={metricBox(len - 0.1, h - 0.04, depth)} material={m.glow} />}
          <mesh position={[mid, y + h / 2, at]} geometry={metricBox(len, h, 0.03)} material={m.glass} />
          <Fins points={mullions} y={y} h={h} w={0.05} d={0.1} material={m.bronze} />
        </>
      ) : (
        <>
          {volume && <mesh position={[volumeCentre, y + h / 2, mid]} geometry={metricBox(depth, h - 0.04, len - 0.1)} material={m.glow} />}
          <mesh position={[at, y + h / 2, mid]} geometry={metricBox(0.03, h, len)} material={m.glass} />
          <Fins points={mullions} y={y} h={h} w={0.1} d={0.05} material={m.bronze} />
        </>
      )}
    </group>
  );
}

/** Frameless glass balustrade with a slim bronze cap. */
function Balustrade({ axis, at, from, to, y, m }: { axis: "x" | "z"; at: number; from: number; to: number; y: number; m: LevelMats }) {
  const len = to - from;
  const mid = (from + to) / 2;
  return axis === "x" ? (
    <group>
      <mesh position={[mid, y + 0.55, at]} geometry={metricBox(len, 1.1, 0.025)} material={m.glass} />
      <mesh position={[mid, y + 1.11, at]} geometry={metricBox(len, 0.03, 0.05)} material={m.bronze} />
    </group>
  ) : (
    <group>
      <mesh position={[at, y + 0.55, mid]} geometry={metricBox(0.025, 1.1, len)} material={m.glass} />
      <mesh position={[at, y + 1.11, mid]} geometry={metricBox(0.05, 0.03, len)} material={m.bronze} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Levels                                                              */
/* ------------------------------------------------------------------ */

function Courtyard({ m }: { m: LevelMats }) {
  return (
    <group>
      {/* Limestone podium with a recessed, glazed arrival lobby */}
      <Bx x={[-15, 15]} y={[0, 4.16]} z={[-5, 12.5]} m={m.stone} />
      <Glazed axis="x" at={-7.6} from={-9} to={9} y={0.02} h={4.1} depth={2.5} inward={1} m={m} />
      <Bx x={[-9.3, -9]} y={[0, 4.16]} z={[-7.6, -5]} m={m.stone} />
      <Bx x={[9, 9.3]} y={[0, 4.16]} z={[-7.6, -5]} m={m.stone} />
      {/* Cedar soffit: the arrival canopy under the wellness deck */}
      <Bx x={[-HX, HX]} y={[4.1, 4.16]} z={[-18.2, -5]} m={m.cedar} cast={false} />
      {[-13, -4.5, 4.5, 13].map((x) => (
        <Cyl key={x} at={[x, -17.4]} y={[0, 4.12]} r={0.26} m={m.stone} />
      ))}
    </group>
  );
}

function Wellness({ e, m }: { e: number; m: LevelMats }) {
  return (
    <group>
      <Bx x={[-HX, HX]} y={[e - 0.34, e]} z={[-18.2, HZ]} m={m.stone} />
      <ReflectionPool width={26} depth={6.2} position={[0, e + 0.03, -14.3]} coping={0.3} variant="L1" />
      {/* Glass spa pavilion */}
      <Glazed axis="x" at={-8.6} from={-15} to={15} y={e} h={3.8} depth={20} inward={1} m={m} />
      <Glazed axis="x" at={12.2} from={-15} to={15} y={e} h={3.8} depth={0.6} inward={-1} m={m} />
      <Bx x={[-15.3, -15]} y={[e, e + 4.2]} z={[-8.6, 12.2]} m={m.stone} />
      <Bx x={[15, 15.3]} y={[e, e + 4.2]} z={[-8.6, 12.2]} m={m.stone} />
      <Fins points={FINS.spaWest} y={e} h={4.2} w={0.42} d={0.08} material={m.cedar} />
      <Fins points={FINS.spaEast} y={e} h={4.2} w={0.42} d={0.08} material={m.cedar} />
      {/* Loungers along the pool */}
      {[-11, -7, -3, 3, 7, 11].map((x) => (
        <group key={x}>
          <Bx x={[x - 0.35, x + 0.35]} y={[e, e + 0.3]} z={[-10.6, -8.9]} m={m.cedar} />
          <Bx x={[x - 0.32, x + 0.32]} y={[e + 0.3, e + 0.38]} z={[-10.55, -8.95]} m={m.deck} />
        </group>
      ))}
      <Balustrade axis="z" at={-HX + 0.02} from={-18.2} to={-8.6} y={e} m={m} />
      <Balustrade axis="z" at={HX - 0.02} from={-18.2} to={-8.6} y={e} m={m} />
    </group>
  );
}

function Residential({ level, m }: { level: BuildingLevel; m: LevelMats }) {
  const e = level.elevationM;
  const h = level.floorToFloorM;
  const extended = level.id === "L3" || level.id === "L5";
  const zN = extended ? -14.6 : -HZ;
  const gh = h - 0.38;
  return (
    <group>
      {/* Cantilevered limestone slab, notched for the sky garden above L2 */}
      <Bx x={[-HX, HX]} y={[e - 0.34, e]} z={[zN, 1.4]} m={m.stone} />
      <Bx x={[-HX, -5.8]} y={[e - 0.34, e]} z={[1.4, HZ]} m={m.stone} />
      <Bx x={[3.2, HX]} y={[e - 0.34, e]} z={[1.4, HZ]} m={m.stone} />
      {level.id === "L2" && <Bx x={[-5.8, 3.2]} y={[e - 0.34, e]} z={[1.4, HZ]} m={m.stone} />}

      {/* North homes A and B either side of the core */}
      <Glazed axis="x" at={-11.0} from={-16.9} to={-3.2} y={e} h={gh} depth={9.4} inward={1} m={m} />
      <Glazed axis="x" at={-10.8} from={0.8} to={16.9} y={e} h={gh} depth={10.3} inward={1} m={m} />
      {/* South homes C and D, and the corridor glazing onto the sky garden */}
      <Glazed axis="x" at={9.8} from={-16.9} to={-5.8} y={e} h={gh} depth={8.2} inward={-1} m={m} />
      <Glazed axis="x" at={11.0} from={3.2} to={16.9} y={e} h={gh} depth={9.4} inward={-1} m={m} />
      <Glazed axis="x" at={1.4} from={-5.8} to={3.2} y={e} h={gh} depth={1.5} inward={-1} m={m} />
      <Glazed axis="z" at={-5.8} from={1.5} to={9.8} y={e} h={gh} depth={0.5} inward={-1} m={m} volume={false} />
      <Glazed axis="z" at={3.2} from={1.5} to={11.0} y={e} h={gh} depth={0.5} inward={1} m={m} volume={false} />

      {/* Board-formed concrete core and limestone end walls with cedar louvres */}
      <Bx x={[-3.2, 0.8]} y={[e, e + h - 0.34]} z={[-HZ, -0.2]} m={m.concrete} />
      <Bx x={[-HX, -16.9]} y={[e, e + h - 0.34]} z={[-11.0, 11.6]} m={m.stone} />
      <Bx x={[16.9, HX]} y={[e, e + h - 0.34]} z={[-10.8, 11.0]} m={m.stone} />
      <Fins points={FINS.resWest} y={e} h={h - 0.34} w={0.42} d={0.08} material={m.cedar} />
      <Fins points={FINS.resEast} y={e} h={h - 0.34} w={0.42} d={0.08} material={m.cedar} />
      <Fins points={FINS.resNorthA} y={e} h={gh} w={0.08} d={0.42} material={m.cedar} />
      <Fins points={FINS.resNorthB} y={e} h={gh} w={0.08} d={0.42} material={m.cedar} />

      {/* Deck balustrades and planters */}
      <Balustrade axis="x" at={zN + 0.03} from={-HX} to={extended ? HX : -3.2} y={e} m={m} />
      {!extended && <Balustrade axis="x" at={zN + 0.03} from={0.8} to={HX} y={e} m={m} />}
      <Balustrade axis="x" at={HZ - 0.03} from={-HX} to={-5.8} y={e} m={m} />
      <Balustrade axis="x" at={HZ - 0.03} from={3.2} to={HX} y={e} m={m} />
      {extended && <Bx x={[-HX + 0.4, HX - 0.4]} y={[e, e + 0.5]} z={[zN + 0.15, zN + 0.75]} m={m.planting} />}
    </group>
  );
}

function SkyGarden({ m }: { m: LevelMats }) {
  // Cypresses rising through the notch from the L2 garden.
  const e = 8.7;
  return (
    <group>
      <Bx x={[-5.6, 3.0]} y={[e, e + 0.6]} z={[2.0, 12.6]} m={m.planting} />
      {[
        [-3.8, 4.2, 11],
        [0.9, 6.6, 13],
        [-2.2, 9.4, 9],
        [1.8, 11.4, 10],
      ].map(([x, z, hh]) => (
        <group key={`${x}-${z}`}>
          <Cyl at={[x, z]} y={[e + 0.6, e + 1.6]} r={0.12} m={m.cedar} segments={8} />
          <Cyl at={[x, z]} y={[e + 1.2, e + 0.6 + hh]} r={0.75} rTop={0.05} m={m.planting} segments={9} />
        </group>
      ))}
    </group>
  );
}

const VILLAS = [-HX, 0.2];

function SkyVillaLower({ e, m }: { e: number; m: LevelMats }) {
  return (
    <group>
      <Bx x={[-HX, HX]} y={[e - 0.34, e]} z={[-HZ, HZ]} m={m.stone} />
      {VILLAS.map((ox) => (
        <group key={ox}>
          {/* Double-height living pavilion and the culinary atelier behind the ridge deck */}
          <Glazed axis="x" at={-10} from={ox} to={ox + 8} y={e} h={6.0} depth={7.2} inward={1} m={m} />
          <Glazed axis="x" at={-10} from={ox + 8} to={ox + 13.6} y={e} h={3.3} depth={5.2} inward={1} m={m} />
          <Bx x={[ox + 13.6, ox + 17]} y={[e, e + 3.6]} z={[-10.15, -4.6]} m={m.stone} />
          <Bx x={[ox + 8, ox + 17]} y={[e, e + 3.6]} z={[-4.6, 1]} m={m.stone} />
          <Bx x={[ox, ox + 8]} y={[e, e + 3.6]} z={[-2.6, 1]} m={m.stone} />
          <Balustrade axis="x" at={-HZ + 0.03} from={ox} to={ox + 17} y={e} m={m} />
          <Bx x={[ox + 11, ox + 16.5]} y={[e, e + 0.55]} z={[-11.0, -10.4]} m={m.planting} />
        </group>
      ))}
      {/* Outer walls, party fin and cedar louvres */}
      <Bx x={[-HX, -HX + 0.3]} y={[e, e + 3.6]} z={[-10, 1]} m={m.stone} />
      <Bx x={[HX - 0.3, HX]} y={[e, e + 3.6]} z={[-10, 1]} m={m.stone} />
      <Bx x={[-0.2, 0.2]} y={[e, e + 3.6]} z={[-HZ, 1]} m={m.stone} />
      <Fins points={FINS.villaWest} y={e} h={3.6} w={0.42} d={0.08} material={m.cedar} />
      <Fins points={FINS.villaEast} y={e} h={3.6} w={0.42} d={0.08} material={m.cedar} />

      {/* Roof garden behind the villas with a cedar pergola */}
      <Bx x={[-16.8, 16.8]} y={[e, e + 0.45]} z={[1.6, 12.6]} m={m.planting} />
      {[-12, -6, 6, 12].map((x) => (
        <group key={x}>
          <Cyl at={[x, 10.5]} y={[e + 0.45, e + 1.4]} r={0.1} m={m.cedar} segments={8} />
          <Cyl at={[x, 10.5]} y={[e + 1.0, e + 6.5]} r={0.9} rTop={0.04} m={m.planting} segments={9} />
        </group>
      ))}
      {[-4, 4].flatMap((x) => [3.6, 8.4].map((z) => <Cyl key={`${x}-${z}`} at={[x, z]} y={[e + 0.45, e + 3.0]} r={0.07} m={m.bronze} segments={8} />))}
      {Array.from({ length: 12 }, (_, i) => (
        <Bx key={i} x={[-4.2 + i * 0.75, -4.08 + i * 0.75]} y={[e + 3.0, e + 3.22]} z={[3.2, 8.8]} m={m.cedar} />
      ))}
    </group>
  );
}

function SkyVillaUpper({ e, m }: { e: number; m: LevelMats }) {
  const roofY = e + 3.2;
  return (
    <group>
      {VILLAS.map((ox) => (
        <group key={ox}>
          {/* Terrace slab with a pergola opening over the daybed, upper rooms behind */}
          <Bx x={[ox + 6, ox + 17]} y={[e - 0.3, e]} z={[-HZ, -10]} m={m.stone} />
          {Array.from({ length: 13 }, (_, i) => (
            <Bx key={i} x={[ox + 0.2 + i * 0.45, ox + 0.28 + i * 0.45]} y={[e - 0.3, e]} z={[-HZ, -10]} m={m.cedar} />
          ))}
          <Bx x={[ox + 8, ox + 17]} y={[e - 0.3, e]} z={[-10, 1]} m={m.stone} />
          <Bx x={[ox, ox + 8]} y={[e - 0.3, e]} z={[-2.6, 1]} m={m.stone} />
          <Glazed axis="x" at={-10} from={ox + 8} to={ox + 13.6} y={e} h={3.15} depth={5.2} inward={1} m={m} />
          <Bx x={[ox + 13.6, ox + 17]} y={[e, roofY]} z={[-10.15, -4.6]} m={m.stone} />
          <Bx x={[ox + 8, ox + 17]} y={[e, roofY]} z={[-4.6, 1]} m={m.stone} />
          <Bx x={[ox, ox + 8]} y={[e, roofY]} z={[-2.6, 1]} m={m.stone} />
          <Balustrade axis="x" at={-HZ + 0.03} from={ox + 6} to={ox + 17} y={e} m={m} />
          {/* Cedar fascia above the six-metre glass of the pavilion */}
          <Bx x={[ox, ox + 8]} y={[e + 2.4, roofY]} z={[-10.12, -9.92]} m={m.cedar} />
          {/* Deep limestone roof overhanging the terrace */}
          <Bx x={[ox - (ox < 0 ? 0.6 : 0), ox + 17 + (ox < 0 ? 0 : 0.6)]} y={[roofY, roofY + 0.42]} z={[-14.4, 1.6]} m={m.stone} />
          <Bx x={[ox - (ox < 0 ? 0.6 : 0), ox + 17 + (ox < 0 ? 0 : 0.6)]} y={[roofY - 0.04, roofY + 0.46]} z={[-14.5, -14.3]} m={m.cedar} />
        </group>
      ))}
      <Bx x={[-HX, -HX + 0.3]} y={[e, roofY]} z={[-10, 1]} m={m.stone} />
      <Bx x={[HX - 0.3, HX]} y={[e, roofY]} z={[-10, 1]} m={m.stone} />
      <Bx x={[-0.2, 0.2]} y={[e, roofY + 0.4]} z={[-HZ, 1]} m={m.stone} />
      <Fins points={FINS.villaWest} y={e} h={3.2} w={0.42} d={0.08} material={m.cedar} />
      <Fins points={FINS.villaEast} y={e} h={3.2} w={0.42} d={0.08} material={m.cedar} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Level outline (hover / focus)                                       */
/* ------------------------------------------------------------------ */

function levelBounds(level: BuildingLevel): { z0: number; height: number } {
  if (level.id === "L0" || level.id === "L1") return { z0: -18.6, height: level.floorToFloorM };
  if (level.id === "L3" || level.id === "L5") return { z0: -15, height: level.floorToFloorM };
  return { z0: -13.4, height: level.floorToFloorM };
}

function Outline({ level, m }: { level: BuildingLevel; m: LevelMats }) {
  const { z0, height } = levelBounds(level);
  const w = building.plate.width + 0.8;
  const d = HZ + 0.4 - z0;
  const geometry = cachedGeometry(`outline|${level.id}`, () => {
    const box = new THREE.BoxGeometry(w, height - 0.05, d);
    const edges = new THREE.EdgesGeometry(box);
    box.dispose();
    return edges;
  });
  return <lineSegments geometry={geometry} material={m.ring} position={[0, level.elevationM + height / 2, z0 + d / 2]} renderOrder={5} />;
}

/* ------------------------------------------------------------------ */

function LevelBody({ level, m }: { level: BuildingLevel; m: LevelMats }) {
  switch (level.use) {
    case "courtyard":
      return <Courtyard m={m} />;
    case "wellness":
      return <Wellness e={level.elevationM} m={m} />;
    case "residential":
      return (
        <>
          <Residential level={level} m={m} />
          {level.id === "L2" && <SkyGarden m={m} />}
        </>
      );
    case "sky-villa":
      return level.id === "L7" ? <SkyVillaLower e={level.elevationM} m={m} /> : <SkyVillaUpper e={level.elevationM} m={m} />;
  }
}

interface LiveLevel {
  lift: number;
  fade: number;
  ring: number;
  shadows: boolean;
}

export function Building({ focus, reducedMotion }: { focus: LevelId | null; reducedMotion: boolean }) {
  const groups = useRef<Partial<Record<LevelId, THREE.Group | null>>>({});
  const live = useRef<Record<string, LiveLevel>>(Object.fromEntries(building.levels.map((l) => [l.id, { lift: 0, fade: 1, ring: 0, shadows: true }])));

  useFrame((_, delta) => {
    const { zone, hoverLevel } = useExploreStore.getState();
    const k = reducedMotion ? 1 : 1 - Math.exp(-delta * 3.2);
    const glow = 0.06 + liveMood.glow * 1.5;
    for (const level of building.levels) {
      const s = live.current[level.id];
      const target = isolationTarget(zone, focus, level);
      s.lift += (target.lift - s.lift) * k;
      s.fade += (target.fade - s.fade) * k;
      const lit = hoverLevel === level.id || focus === level.id;
      s.ring += ((lit ? 0.95 : 0) - s.ring) * (reducedMotion ? 1 : 1 - Math.exp(-delta * 8));
      liveLift[level.id] = s.lift;
      liveFade[level.id] = s.fade;

      const group = groups.current[level.id];
      if (group) {
        group.position.y = s.lift;
        const casting = s.fade > 0.5;
        if (casting !== s.shadows) {
          s.shadows = casting;
          group.traverse((o) => {
            if ((o as THREE.Mesh).isMesh) o.castShadow = casting;
          });
        }
      }
      // Cached per level; fetched here (not captured from render) so mutation stays local.
      const m = levelMats(level.id);
      for (const material of [m.stone, m.cedar, m.concrete, m.glass, m.bronze, m.deck, m.water, m.glow, m.planting]) fadeMaterial(material, s.fade);
      m.glow.emissive.copy(liveMood.glowColor);
      m.glow.emissiveIntensity = glow * (lit ? 1.45 : 1);
      m.ring.opacity = s.ring;
    }
  });

  return (
    <group>
      {building.levels.map((level) => (
        <group
          key={level.id}
          ref={(g) => {
            groups.current[level.id] = g;
          }}
        >
          <LevelBody level={level} m={levelMats(level.id)} />
          <Outline level={level} m={levelMats(level.id)} />
        </group>
      ))}
    </group>
  );
}
