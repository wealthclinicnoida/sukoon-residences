"use client";

/**
 * Sukoon, as a procedural model of the indicative 2B + 5F hillside section: a
 * board-formed plinth (B2: parking, EV bays, rainwater, plant) buried in the uphill
 * slope and showing only toward the valley; the daylit Wellness & Spa Club (B1)
 * with its hydrotherapy infinity terrace cantilevered nine metres out over the drop;
 * four residence floors (F1–F4) on long limestone slabs that run past the end walls
 * and carry deep valley decks; and the Sky Villa Penthouses (F5), each a main level
 * plus a private mezzanine loft inside the tall roof volume, under a deep roof with
 * wrap-around decks.
 *
 * World space: building centred on the origin, +x east, +z south (north = −z, the
 * valley), plan (0, 0) at world (−17.2, ·, −13). Each level owns its own material
 * instances so floor isolation can lift and dim levels independently. Massing is
 * indicative pending the architect's drawings.
 */
import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { LevelId } from "@/data/ids";
import { building, MEZZANINE_HEIGHT_M, type BuildingLevel } from "@/data/residences";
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
  spaWest: along(-11.6, 0.8, 0.6, -15.3, "z"),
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
  void: THREE.MeshStandardMaterial;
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
    void: customMaterial(`void|${id}`, () => new THREE.MeshStandardMaterial({ color: "#16191C", roughness: 1 })),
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

/** Slabs run this far past the end walls: the long horizontal lines of the section. */
const REACH = 2.2;

function Basement({ e, h, m }: { e: number; h: number; m: LevelMats }) {
  const top = e + h;
  return (
    <group>
      {/* Board-formed plinth, sunk into the slope; above grade only on the valley side */}
      <Bx x={[-HX, HX]} y={[e - 3, top - 0.4]} z={[-HZ, HZ]} m={m.concrete} />
      <Bx x={[-HX - 0.1, HX + 0.1]} y={[top - 0.4, top]} z={[-HZ - 0.1, HZ]} m={m.stone} />
      {/* Ventilation slots toward the valley */}
      {[-12.2, -4.1, 4.1, 12.2].map((x) => (
        <Bx key={x} x={[x - 2.8, x + 2.8]} y={[e + 1.9, e + 2.35]} z={[-HZ - 0.02, -HZ + 0.4]} m={m.void} cast={false} />
      ))}
      {/* Vehicle portal on the east flank: drop-off, parking and EV bays */}
      <Bx x={[HX - 0.6, HX + 0.02]} y={[e, e + 3.0]} z={[-6.6, 1.6]} m={m.void} cast={false} />
      <Bx x={[HX, HX + 0.9]} y={[e + 3.0, e + 3.2]} z={[-7.4, 2.4]} m={m.bronze} />
    </group>
  );
}

const TERRACE_TIP = -HZ - 8.6;

function WellnessClub({ e, h, m }: { e: number; h: number; m: LevelMats }) {
  const gh = h - 0.38;
  const glassLine = -HZ + 1.2;
  return (
    <group>
      {/* Uphill half, buried: limestone volume behind the spa */}
      <Bx x={[-HX, HX]} y={[e, e + h - 0.34]} z={[0.8, HZ]} m={m.stone} />
      {/* Glazed spa and arrival lobby along the valley face, set back under the F1 decks */}
      <Glazed axis="x" at={glassLine} from={-15.3} to={HX - 0.3} y={e} h={gh} depth={9.4} inward={1} m={m} />
      <Glazed axis="z" at={HX - 0.3} from={glassLine} to={0.8} y={e} h={gh} depth={2.2} inward={-1} m={m} />
      <Bx x={[-HX, -15.3]} y={[e, e + h - 0.34]} z={[glassLine, 0.8]} m={m.stone} />
      <Fins points={FINS.spaWest} y={e} h={h - 0.34} w={0.42} d={0.08} material={m.cedar} />

      {/* Hydrotherapy infinity terrace: a limestone tongue cantilevered out over the drop */}
      <Bx x={[-14, 14]} y={[e - 0.75, e]} z={[TERRACE_TIP, glassLine]} m={m.stone} />
      <Bx x={[-13.6, 13.6]} y={[e - 1.05, e - 0.75]} z={[TERRACE_TIP + 0.6, -HZ]} m={m.stone} />
      <ReflectionPool width={26} depth={5} position={[0, e + 0.03, TERRACE_TIP + 2.65]} coping={0} variant="B1" />
      {/* Catch trough under the vanishing edge */}
      <Bx x={[-13.4, 13.4]} y={[e - 0.55, e - 0.1]} z={[TERRACE_TIP - 0.35, TERRACE_TIP]} m={m.stone} />
      {[-10.5, -6.3, -2.1, 2.1, 6.3, 10.5].map((x) => (
        <group key={x}>
          <Bx x={[x - 0.35, x + 0.35]} y={[e, e + 0.3]} z={[-15.9, -14.2]} m={m.cedar} />
          <Bx x={[x - 0.32, x + 0.32]} y={[e + 0.3, e + 0.38]} z={[-15.85, -14.25]} m={m.deck} />
        </group>
      ))}
      <Balustrade axis="z" at={-14 + 0.02} from={TERRACE_TIP} to={glassLine} y={e} m={m} />
      <Balustrade axis="z" at={14 - 0.02} from={TERRACE_TIP} to={glassLine} y={e} m={m} />
    </group>
  );
}

function Residential({ level, m }: { level: BuildingLevel; m: LevelMats }) {
  const e = level.elevationM;
  const h = level.floorToFloorM;
  // Alternate floors push their decks further out, so the slab edges read as a stepped rhythm.
  const deep = level.id === "F2" || level.id === "F4";
  const zN = deep ? -16.6 : -15.2;
  const gh = h - 0.38;
  return (
    <group>
      {/* Long limestone slab running past both end walls, notched over F1 for the sky garden */}
      <Bx x={[-HX - REACH, HX + REACH]} y={[e - 0.34, e]} z={[zN, 1.4]} m={m.stone} />
      <Bx x={[-HX, -5.8]} y={[e - 0.34, e]} z={[1.4, HZ]} m={m.stone} />
      <Bx x={[3.2, HX]} y={[e - 0.34, e]} z={[1.4, HZ]} m={m.stone} />
      {level.id === "F1" && <Bx x={[-5.8, 3.2]} y={[e - 0.34, e]} z={[1.4, HZ]} m={m.stone} />}

      {/* North homes A and B either side of the core, facing the valley */}
      <Glazed axis="x" at={-11.0} from={-16.9} to={-3.2} y={e} h={gh} depth={9.4} inward={1} m={m} />
      <Glazed axis="x" at={-10.8} from={0.8} to={16.9} y={e} h={gh} depth={10.3} inward={1} m={m} />
      {/* Hillside homes C and D, and the corridor glazing onto the sky garden */}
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

      {/* Deep deck: frameless glass along the edge and round both slab ends */}
      <Balustrade axis="x" at={zN + 0.03} from={-HX - REACH} to={HX + REACH} y={e} m={m} />
      <Balustrade axis="z" at={-HX - REACH + 0.02} from={zN} to={1.4} y={e} m={m} />
      <Balustrade axis="z" at={HX + REACH - 0.02} from={zN} to={1.4} y={e} m={m} />
      <Balustrade axis="x" at={HZ - 0.03} from={-HX} to={-5.8} y={e} m={m} />
      <Balustrade axis="x" at={HZ - 0.03} from={3.2} to={HX} y={e} m={m} />
      {deep && <Bx x={[-HX + 0.4, HX - 0.4]} y={[e, e + 0.5]} z={[zN + 0.15, zN + 0.75]} m={m.planting} />}
    </group>
  );
}

function SkyGarden({ e, m }: { e: number; m: LevelMats }) {
  // Cypresses rising through the notch from the F1 garden.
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

/** F5 deck edge: the wrap-around decks run out past the plate on three sides. */
const VILLA_DECK = { north: -HZ - 2.4, side: HX + 1.4 };

function SkyVillaLower({ e, m }: { e: number; m: LevelMats }) {
  return (
    <group>
      <Bx x={[-VILLA_DECK.side, VILLA_DECK.side]} y={[e - 0.34, e]} z={[VILLA_DECK.north, 1.6]} m={m.stone} />
      <Bx x={[-HX, HX]} y={[e - 0.34, e]} z={[1.6, HZ]} m={m.stone} />
      <Balustrade axis="x" at={VILLA_DECK.north + 0.03} from={-VILLA_DECK.side} to={VILLA_DECK.side} y={e} m={m} />
      <Balustrade axis="z" at={-VILLA_DECK.side + 0.02} from={VILLA_DECK.north} to={1.6} y={e} m={m} />
      <Balustrade axis="z" at={VILLA_DECK.side - 0.02} from={VILLA_DECK.north} to={1.6} y={e} m={m} />
      {VILLAS.map((ox) => (
        <group key={ox}>
          {/* Double-height living pavilion and the culinary atelier behind the ridge deck */}
          <Glazed axis="x" at={-10} from={ox} to={ox + 8} y={e} h={6.0} depth={7.2} inward={1} m={m} />
          <Glazed axis="x" at={-10} from={ox + 8} to={ox + 13.6} y={e} h={3.3} depth={5.2} inward={1} m={m} />
          <Bx x={[ox + 13.6, ox + 17]} y={[e, e + 3.6]} z={[-10.15, -4.6]} m={m.stone} />
          <Bx x={[ox + 8, ox + 17]} y={[e, e + 3.6]} z={[-4.6, 1]} m={m.stone} />
          <Bx x={[ox, ox + 8]} y={[e, e + 3.6]} z={[-2.6, 1]} m={m.stone} />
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
          {/* Mezzanine loft: terrace slab with a pergola opening over the daybed, loft rooms behind */}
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
          {/* Deep limestone roof floating over the wrap-around deck */}
          <Bx x={[ox - (ox < 0 ? 1.8 : 0), ox + 17 + (ox < 0 ? 0 : 1.8)]} y={[roofY, roofY + 0.42]} z={[-16.2, 1.6]} m={m.stone} />
          <Bx x={[ox - (ox < 0 ? 1.8 : 0), ox + 17 + (ox < 0 ? 0 : 1.8)]} y={[roofY - 0.04, roofY + 0.46]} z={[-16.3, -16.1]} m={m.cedar} />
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

function levelBounds(level: BuildingLevel): { z0: number; half: number } {
  switch (level.use) {
    case "basement":
      return { z0: -HZ - 0.4, half: HX + 0.4 };
    case "wellness":
      return { z0: TERRACE_TIP - 0.6, half: HX + 0.4 };
    case "residential":
      return { z0: -17, half: HX + REACH + 0.4 };
    case "sky-villa":
      return { z0: VILLA_DECK.north - 0.4, half: VILLA_DECK.side + 0.6 };
  }
}

function Outline({ level, m }: { level: BuildingLevel; m: LevelMats }) {
  const { z0, half } = levelBounds(level);
  const height = level.floorToFloorM;
  const d = HZ + 0.4 - z0;
  const geometry = cachedGeometry(`outline|${level.id}`, () => {
    const box = new THREE.BoxGeometry(half * 2, height - 0.05, d);
    const edges = new THREE.EdgesGeometry(box);
    box.dispose();
    return edges;
  });
  return <lineSegments geometry={geometry} material={m.ring} position={[0, level.elevationM + height / 2, z0 + d / 2]} renderOrder={5} />;
}

/* ------------------------------------------------------------------ */

function LevelBody({ level, m }: { level: BuildingLevel; m: LevelMats }) {
  const e = level.elevationM;
  switch (level.use) {
    case "basement":
      return <Basement e={e} h={level.floorToFloorM} m={m} />;
    case "wellness":
      return <WellnessClub e={e} h={level.floorToFloorM} m={m} />;
    case "residential":
      return (
        <>
          <Residential level={level} m={m} />
          {level.id === "F1" && <SkyGarden e={e + 0.1} m={m} />}
        </>
      );
    case "sky-villa":
      // One level, two floors: the main level and the private mezzanine loft above it.
      return (
        <>
          <SkyVillaLower e={e} m={m} />
          <SkyVillaUpper e={e + MEZZANINE_HEIGHT_M} m={m} />
        </>
      );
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
      for (const material of [m.stone, m.cedar, m.concrete, m.glass, m.bronze, m.deck, m.water, m.glow, m.planting, m.void]) fadeMaterial(material, s.fade);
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
