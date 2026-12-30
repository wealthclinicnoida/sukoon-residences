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
 *
 * Realism pass: the glazing is a clear, reflective skin with slim bronze mullions and
 * transoms, and behind it, set a metre or so back, a painted room plane (sheers,
 * furniture, soffit) that gives the facade depth by day and lights warmly only once the
 * sun is low (duskOf). Slabs have a stepped nose and soffit downlights; balustrades are
 * frameless panels on bronze spigots; the gardens carry the shared instanced vegetation.
 */
import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { LevelId } from "@/data/ids";
import { building, MEZZANINE_HEIGHT_M, type BuildingLevel } from "@/data/residences";
import { mulberry32 } from "@/lib/plates";
import { canvasTexture } from "@/components/three/canvas-textures";
import { cachedGeometry, metricBox, metricPlane, metricRoundedBox } from "@/components/three/geometry";
import { customMaterial, presetMaterial } from "@/components/three/materials";
import { createGlass } from "@/components/three/glass";
import { duskOf, liveMood } from "@/components/three/mood";
import { ReflectionPool } from "@/components/three/ReflectionPool";
import { Forest, Plant, vegetationMaterials, type TreeSpec } from "@/components/three/Vegetation";
import { applyWetness } from "@/components/three/weather-state";
import { Bx, Cyl, RBx, Rod } from "@/components/explore/residence/parts";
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
  /** Facade glazing: clear, reflective, faintly tinted. */
  glass: THREE.MeshPhysicalMaterial;
  /** Balustrade glass: low-iron, almost invisible but for its reflections. */
  rail: THREE.MeshPhysicalMaterial;
  bronze: THREE.MeshPhysicalMaterial;
  /** Oiled teak decking (terraces, lounger frames). */
  deck: THREE.MeshPhysicalMaterial;
  /** Honed Kota stone paving. */
  paving: THREE.MeshPhysicalMaterial;
  water: THREE.MeshPhysicalMaterial;
  /** The rooms seen through the glass (day image, night lights). */
  interior: THREE.ShaderMaterial;
  downlight: THREE.MeshStandardMaterial;
  planting: THREE.MeshStandardMaterial;
  /** Bark mulch in the planters. */
  soil: THREE.MeshStandardMaterial;
  /** Lounger cushions. */
  cushion: THREE.MeshPhysicalMaterial;
  void: THREE.MeshStandardMaterial;
  ring: THREE.LineBasicMaterial;
}

interface InteriorUniforms {
  [name: string]: THREE.IUniform;
  uRoom: THREE.IUniform<THREE.Texture>;
  uLights: THREE.IUniform<THREE.Texture>;
  uDay: THREE.IUniform<THREE.Color>;
  uNight: THREE.IUniform<THREE.Color>;
  uOpacity: THREE.IUniform<number>;
}

const INTERIOR_VERTEX = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const INTERIOR_FRAGMENT = /* glsl */ `
uniform sampler2D uRoom;
uniform sampler2D uLights;
uniform vec3 uDay;
uniform vec3 uNight;
uniform float uOpacity;
varying vec2 vUv;
#include <common>
#include <fog_pars_fragment>
void main() {
  vec3 room = texture2D(uRoom, vUv).rgb * uDay;
  vec3 lights = texture2D(uLights, vUv).rgb * uNight;
  gl_FragColor = vec4(room + lights, uOpacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

function createInterior(): THREE.ShaderMaterial {
  const uniforms: InteriorUniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    uRoom: { value: canvasTexture("interior") },
    uLights: { value: canvasTexture("lights") },
    uDay: { value: new THREE.Color(0.5, 0.5, 0.5) },
    uNight: { value: new THREE.Color(0, 0, 0) },
    uOpacity: { value: 1 },
  };
  return new THREE.ShaderMaterial({ uniforms, vertexShader: INTERIOR_VERTEX, fragmentShader: INTERIOR_FRAGMENT, fog: true });
}

function levelMats(id: LevelId): LevelMats {
  return {
    // Exterior finishes take the shared wetness (weather-state.ts): idempotent per material.
    stone: applyWetness(presetMaterial("facade-limestone", id), { porosity: 0.7 }),
    cedar: applyWetness(presetMaterial("facade-cedar", id), { porosity: 0.45, coat: true }),
    concrete: applyWetness(presetMaterial("concrete-board", id), { porosity: 0.8 }),
    // Blended, not transmissive: three's transmission re-rendered the whole site into an
    // extra full-size target every frame (and again inside the pool mirror). glass.ts.
    glass: customMaterial(`facade-glass|${id}`, () => createGlass({ color: "#1E2A2C", opacity: 0.5, roughness: 0.035, envMapIntensity: 1.35 })),
    rail: customMaterial(`rail-glass|${id}`, () => createGlass({ color: "#2A3634", opacity: 0.28, roughness: 0.02, envMapIntensity: 1.6 })),
    bronze: applyWetness(presetMaterial("metal-matte-bronze", id), { porosity: 0.05, coat: true }),
    deck: applyWetness(presetMaterial("deck-teak", id), { porosity: 0.5, coat: true }),
    paving: applyWetness(presetMaterial("floor-river-stone", id), { porosity: 0.4, coat: true }),
    water: presetMaterial("pool-water", id),
    interior: customMaterial(`interior|${id}`, createInterior),
    downlight: customMaterial(`downlight|${id}`, () => new THREE.MeshStandardMaterial({ color: "#3A352F", roughness: 0.6, emissive: "#F4C98A", emissiveIntensity: 0 })),
    planting: customMaterial(`planting|${id}`, () => new THREE.MeshStandardMaterial({ color: "#39432F", roughness: 1 })),
    soil: applyWetness(presetMaterial("mulch-gravel", `out-${id}`), { porosity: 1 }),
    cushion: presetMaterial("fabric-linen", `out-${id}`),
    void: customMaterial(`void|${id}`, () => new THREE.MeshStandardMaterial({ color: "#16191C", roughness: 1 })),
    ring: customMaterial(`ring|${id}`, () => new THREE.LineBasicMaterial({ color: "#A88B5D", transparent: true, opacity: 0, depthTest: false })),
  };
}

/** Lamps read warm white, not orange: the mood's colour temperature is pulled toward this. */
const WARM_WHITE = new THREE.Color("#FFF1DE");

/** Levels whose decks or roofs carry planting (their vegetation fades with them). */
const GARDEN_LEVELS: ReadonlySet<LevelId> = new Set<LevelId>(["B1", "F1", "F2", "F4", "F5"]);

/** Meshes that never cast a shadow, whatever the isolation state (glass, room planes). */
const NO_CAST = { noCast: true };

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
  /** Louvre angle about the vertical, radians (cedar fins turn to cut the low sun). */
  yaw?: number;
}

function Fins({ points, y, h, w, d, material, yaw = 0 }: FinsProps) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geometry = metricBox(w, h, d);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const o = new THREE.Object3D();
    points.forEach(([x, z], i) => {
      o.position.set(x, y + h / 2, z);
      o.rotation.set(0, yaw, 0);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [points, y, h, yaw]);
  return <instancedMesh ref={ref} args={[geometry, material, points.length]} castShadow receiveShadow />;
}

/** Cedar louvres turn 20 degrees off the facade, so they read as blades rather than a wall. */
const LOUVRE = 0.35;

/** Width of one painted room bay on the interior plane, in metres. */
const ROOM_BAY = 6;
const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** The room plane: u runs in room bays from a per-run offset (so floors do not repeat), v spans the storey. */
function interiorPlane(len: number, h: number, u0: number): THREE.PlaneGeometry {
  return cachedGeometry(`interior|${r3(len)}|${r3(h)}|${r3(u0)}`, () => {
    const g = new THREE.PlaneGeometry(len, h);
    const uv = g.getAttribute("uv") as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + (uv.getX(i) * len) / ROOM_BAY, uv.getY(i));
    uv.needsUpdate = true;
    return g;
  });
}

/**
 * Glazing: a clear skin with slim bronze mullions every 1.5 m and a sill and head
 * transom, with the room plane set back behind it for depth.
 */
function Glazed({ axis, at, from, to, y, h, depth, inward, m, volume = true }: { axis: "x" | "z"; at: number; from: number; to: number; y: number; h: number; depth: number; inward: 1 | -1; m: LevelMats; volume?: boolean }) {
  const frame = at - inward * 0.02;
  const mullions = useMemo(() => along(from, to, 1.5, frame, axis), [from, to, frame, axis]);
  const len = to - from;
  const mid = (from + to) / 2;
  const room = at + inward * Math.min(1.6, depth * 0.7);
  const u0 = (((from * 0.37 + y * 0.53) % 1) + 1) % 1;
  // The room plane faces out of the building, toward the glass.
  const turn = axis === "x" ? (inward > 0 ? Math.PI : 0) : (-inward * Math.PI) / 2;
  const transom = (y0: number, y1: number) =>
    axis === "x" ? <Bx x={[from, to]} y={[y0, y1]} z={[frame - 0.04, frame + 0.04]} m={m.bronze} /> : <Bx x={[frame - 0.04, frame + 0.04]} y={[y0, y1]} z={[from, to]} m={m.bronze} />;
  return (
    <group>
      {volume && (
        <mesh position={axis === "x" ? [mid, y + h / 2, room] : [room, y + h / 2, mid]} rotation-y={turn} geometry={interiorPlane(len - 0.1, h - 0.04, u0)} material={m.interior} userData={NO_CAST} />
      )}
      <mesh position={axis === "x" ? [mid, y + h / 2, at] : [at, y + h / 2, mid]} geometry={axis === "x" ? metricBox(len, h, 0.024) : metricBox(0.024, h, len)} material={m.glass} userData={NO_CAST} />
      {transom(y, y + 0.06)}
      {transom(y + h - 0.05, y + h)}
      <Fins points={mullions} y={y} h={h} w={axis === "x" ? 0.04 : 0.08} d={axis === "x" ? 0.08 : 0.04} material={m.bronze} />
    </group>
  );
}

interface BoxItem {
  p: [number, number, number];
  s: [number, number, number];
}

/** Many boxes of one material in one draw (unit box, scaled per instance). */
function Boxes({ items, material, cast = true }: { items: BoxItem[]; material: THREE.Material; cast?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geometry = metricBox(1, 1, 1);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const o = new THREE.Object3D();
    items.forEach((b, i) => {
      o.position.set(...b.p);
      o.scale.set(...b.s);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} castShadow={cast} receiveShadow userData={cast ? undefined : NO_CAST} />;
}

/** Frameless glass balustrade: 1.05 m panels with 12 mm joints, each clamped by two bronze spigots. */
function Balustrade({ axis, at, from, to, y, m }: { axis: "x" | "z"; at: number; from: number; to: number; y: number; m: LevelMats }) {
  const { panels, spigots } = useMemo(() => {
    const len = to - from;
    const n = Math.max(1, Math.round(len / 1.5));
    const step = len / n;
    const place = (t: number, py: number, w: number, h: number, d: number): BoxItem => (axis === "x" ? { p: [t, py, at], s: [w, h, d] } : { p: [at, py, t], s: [d, h, w] });
    const panels: BoxItem[] = [];
    const spigots: BoxItem[] = [];
    for (let i = 0; i < n; i++) {
      const c = from + step * (i + 0.5);
      panels.push(place(c, y + 0.08 + 0.525, step - 0.012, 1.05, 0.02));
      for (const f of [-0.3, 0.3]) spigots.push(place(c + f * step, y + 0.1, 0.05, 0.2, 0.07));
    }
    return { panels, spigots };
  }, [axis, at, from, to, y]);
  // Bronze cap rail along the top edge of the glass.
  const capY: [number, number] = [y + 1.13, y + 1.17];
  return (
    <group>
      <Boxes items={panels} material={m.rail} cast={false} />
      <Boxes items={spigots} material={m.bronze} />
      {axis === "x" ? <Bx x={[from, to]} y={capY} z={[at - 0.025, at + 0.025]} m={m.bronze} /> : <Bx x={[at - 0.025, at + 0.025]} y={capY} z={[from, to]} m={m.bronze} />}
    </group>
  );
}

/** A slab whose top course runs full size and whose lower course is set back: a crisp shadow line at every edge. */
function SteppedSlab({ x, z, top, depth = 0.34, course = 0.15, inset = 0.08, m, trim }: { x: [number, number]; z: [number, number]; top: number; depth?: number; course?: number; inset?: number; m: THREE.Material; trim?: LevelMats }) {
  return (
    <group>
      <Bx x={x} y={[top - course, top]} z={z} m={m} />
      <Bx x={[x[0] + inset, x[1] - inset]} y={[top - depth, top - course]} z={[z[0] + inset, z[1]]} m={m} />
      {trim && (
        <>
          {/* Slim bronze fascia on the valley nose, and a drip groove cut under the overhang */}
          <Bx x={[x[0] - 0.012, x[1] + 0.012]} y={[top - course + 0.035, top - 0.03]} z={[z[0] - 0.014, z[0]]} m={trim.bronze} cast={false} />
          <Bx x={[x[0] + 0.03, x[1] - 0.03]} y={[top - course - 0.002, top - course + 0.012]} z={[z[0] + 0.028, z[0] + 0.046]} m={trim.void} cast={false} />
        </>
      )}
    </group>
  );
}

/** Recessed square downlights in a soffit at height `y`, in a row along x. */
function Downlights({ y, z, from, to, step = 2.4, m }: { y: number; z: number; from: number; to: number; step?: number; m: LevelMats }) {
  const points = useMemo(() => along(from, to, step, z, "x"), [from, to, step, z]);
  return <Fins points={points} y={y - 0.012} h={0.012} w={0.14} d={0.14} material={m.downlight} />;
}

/** Shrubs along a planter, seeded by its position. */
function planterShrubs(x0: number, x1: number, z: number, y: number, spacing = 1.25): TreeSpec[] {
  const rand = mulberry32(Math.round((x0 * 31 + z * 17 + y * 7) * 10));
  const n = Math.max(1, Math.round((x1 - x0) / spacing));
  return Array.from({ length: n }, (_, i) => ({ x: x0 + ((i + 0.5) / n) * (x1 - x0) + (rand() - 0.5) * 0.3, y, z: z + (rand() - 0.5) * 0.15, h: 0.65 + rand() * 0.35, kind: "shrub" as const, spread: 0.75 + rand() * 0.3 }));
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
/** Floor isolation fade of the wellness level (the mirror pool hands over to fading preset water). */
const b1Fade = () => liveFade.B1;

/** Board joints across the B1 teak deck, every 0.145 m. */
const DECK_JOINTS = Array.from({ length: 29 }, (_, i) => -16.33 + i * 0.145);
const B1_PINE: TreeSpec[] = [{ x: -12.5, z: -13.0, y: 4.44, h: 4.2, kind: "chir" }];

/** A teak sun lounger with a linen pad and raised back, its head toward the glass (+z). */
function Lounger({ x, y, z, m }: { x: number; y: number; z: number; m: LevelMats }) {
  return (
    <group position={[x, y, z]}>
      {[-0.3, 0.3].flatMap((lx) => [-0.85, 0.85].map((lz) => <Bx key={`${lx}${lz}`} x={[lx - 0.03, lx + 0.03]} y={[0, 0.12]} z={[lz - 0.03, lz + 0.03]} m={m.bronze} />))}
      <Bx x={[-0.36, 0.36]} y={[0.12, 0.2]} z={[-0.95, 0.95]} m={m.deck} />
      <RBx x={[-0.33, 0.33]} y={[0.2, 0.29]} z={[-0.92, 0.36]} m={m.cushion} r={0.035} />
      <mesh position={[0, 0.5, 0.66]} rotation-x={-0.62} geometry={metricRoundedBox(0.66, 0.08, 0.74, 0.035)} material={m.cushion} castShadow receiveShadow />
      <mesh position={[0, 0.44, 0.7]} rotation-x={-0.62} geometry={metricBox(0.72, 0.04, 0.78)} material={m.deck} castShadow receiveShadow />
    </group>
  );
}

function WellnessClub({ e, h, m, still, poolMirror }: { e: number; h: number; m: LevelMats; still: boolean; poolMirror: boolean }) {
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
      <Fins points={FINS.spaWest} y={e} h={h - 0.34} w={0.42} d={0.08} material={m.cedar} yaw={LOUVRE} />

      {/* Hydrotherapy infinity terrace: a limestone tongue cantilevered out over the drop */}
      <Bx x={[-14, 14]} y={[e - 0.75, e]} z={[TERRACE_TIP, glassLine]} m={m.stone} />
      <Bx x={[-13.6, 13.6]} y={[e - 1.05, e - 0.75]} z={[TERRACE_TIP + 0.6, -HZ]} m={m.stone} />
      <ReflectionPool width={26} depth={5} position={[0, e + 0.03, TERRACE_TIP + 2.65]} coping={0} variant="B1" fadeOf={b1Fade} mirror={poolMirror} />
      {/* Catch trough under the vanishing edge */}
      <Bx x={[-13.4, 13.4]} y={[e - 0.55, e - 0.1]} z={[TERRACE_TIP - 0.35, TERRACE_TIP]} m={m.stone} />
      {/* Weir: the water sheet spilling over the vanishing edge into the trough */}
      <mesh position={[0, e - 0.24, TERRACE_TIP - 0.012]} rotation-y={Math.PI} geometry={metricPlane(26, 0.54)} material={m.water} userData={NO_CAST} />
      {/* Teak deck between the pool and the spa glass, its boards picked out by joints */}
      <Bx x={[-13.8, 13.8]} y={[e, e + 0.04]} z={[-16.4, glassLine - 0.15]} m={m.deck} cast={false} />
      <Boxes items={DECK_JOINTS.map((z) => ({ p: [0, e + 0.0405, z] as [number, number, number], s: [27.6, 0.002, 0.008] as [number, number, number] }))} material={m.void} cast={false} />
      {/* Entry step and grab rail at the east end of the pool */}
      <Bx x={[12.2, 13.0]} y={[e - 0.2, e + 0.05]} z={[-18.8, -16.45]} m={m.paving} />
      <Cyl at={[12.45, -18.5]} y={[e + 0.05, e + 0.95]} r={0.022} m={m.bronze} segments={10} />
      <Cyl at={[12.45, -16.75]} y={[e + 0.05, e + 0.95]} r={0.022} m={m.bronze} segments={10} />
      <Rod from={[12.45, -18.5]} to={[12.45, -16.75]} y={e + 0.95} r={0.022} m={m.bronze} />
      {/* Loungers on the deck, facing the valley */}
      {[-10.5, -6.3, -2.1, 2.1, 6.3, 10.5].map((x) => (
        <Lounger key={x} x={x} y={e + 0.04} z={-15.05} m={m} />
      ))}
      {/* Colonnade under the F1 deck */}
      {[-12.3, -4.2, 4.2, 12.3].map((x) => (
        <Cyl key={x} at={[x, -15.0]} y={[e + 0.04, e + h - 0.34]} r={0.15} m={m.stone} segments={20} />
      ))}
      {/* Planters against the glass: a sculptural chir pine to the west, an olive to the east, grasses at their feet */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <Bx x={side < 0 ? [-13.6, -11.4] : [11.4, 13.6]} y={[e + 0.04, e + 0.62]} z={[-13.9, -12.1]} m={m.stone} />
          <Bx x={side < 0 ? [-13.5, -11.5] : [11.5, 13.5]} y={[e + 0.62, e + 0.64]} z={[-13.8, -12.2]} m={m.soil} cast={false} />
          {side > 0 && <Plant base={[12.5, e + 0.64, -13.0]} h={2.3} w={1.7} kind="olive" variant="B1" />}
          {[-0.65, 0.05, 0.7].map((dx, i) => (
            <Plant key={dx} base={[side * 12.5 + dx, e + 0.64, -13.0 + (i % 2 ? 0.55 : -0.5)]} h={0.55} w={0.65} kind="grass" variant="B1" />
          ))}
        </group>
      ))}
      <Forest trees={B1_PINE} variant="B1" still={still} />
      <Balustrade axis="z" at={-14 + 0.02} from={TERRACE_TIP} to={glassLine} y={e} m={m} />
      <Balustrade axis="z" at={14 - 0.02} from={TERRACE_TIP} to={glassLine} y={e} m={m} />
      {/* Downlights in the F1 soffit over the spa colonnade */}
      <Downlights y={e + h - 0.34} z={-13.5} from={-14.4} to={HX - 0.8} m={m} />
    </group>
  );
}

function Residential({ level, m, still }: { level: BuildingLevel; m: LevelMats; still: boolean }) {
  const e = level.elevationM;
  const h = level.floorToFloorM;
  // Alternate floors push their decks further out, so the slab edges read as a stepped rhythm.
  const deep = level.id === "F2" || level.id === "F4";
  const zN = deep ? -16.6 : -15.2;
  const gh = h - 0.38;
  const shrubs = useMemo(() => (deep ? planterShrubs(-HX + 0.6, HX - 0.6, zN + 0.45, e + 0.5) : []), [deep, zN, e]);
  return (
    <group>
      {/* Long limestone slab running past both end walls, notched over F1 for the sky garden */}
      <SteppedSlab x={[-HX - REACH, HX + REACH]} z={[zN, 1.4]} top={e} m={m.stone} trim={m} />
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
      <Fins points={FINS.resWest} y={e} h={h - 0.34} w={0.42} d={0.08} material={m.cedar} yaw={LOUVRE} />
      <Fins points={FINS.resEast} y={e} h={h - 0.34} w={0.42} d={0.08} material={m.cedar} yaw={-LOUVRE} />
      <Fins points={FINS.resNorthA} y={e} h={gh} w={0.08} d={0.42} material={m.cedar} yaw={LOUVRE} />
      <Fins points={FINS.resNorthB} y={e} h={gh} w={0.08} d={0.42} material={m.cedar} yaw={-LOUVRE} />

      {/* Deep deck: frameless glass along the edge and round both slab ends */}
      <Balustrade axis="x" at={zN + 0.03} from={-HX - REACH} to={HX + REACH} y={e} m={m} />
      <Balustrade axis="z" at={-HX - REACH + 0.02} from={zN} to={1.4} y={e} m={m} />
      <Balustrade axis="z" at={HX + REACH - 0.02} from={zN} to={1.4} y={e} m={m} />
      <Balustrade axis="x" at={HZ - 0.03} from={-HX} to={-5.8} y={e} m={m} />
      <Balustrade axis="x" at={HZ - 0.03} from={3.2} to={HX} y={e} m={m} />
      {deep && (
        <>
          <Bx x={[-HX + 0.4, HX - 0.4]} y={[e, e + 0.42]} z={[zN + 0.15, zN + 0.75]} m={m.cedar} />
          <Bx x={[-HX + 0.46, HX - 0.46]} y={[e + 0.42, e + 0.5]} z={[zN + 0.21, zN + 0.69]} m={m.soil} cast={false} />
          <Forest trees={shrubs} variant={level.id} still={still} />
        </>
      )}
      {/* Downlights in the soffit of the slab above, over the deck */}
      <Downlights y={e + h - 0.34} z={-13.6} from={-HX - 1.2} to={HX + 1.2} m={m} />
    </group>
  );
}

/** Cypresses rising through the notch from the F1 garden, over a mounded understorey. */
function SkyGarden({ e, m, still }: { e: number; m: LevelMats; still: boolean }) {
  const trees = useMemo<TreeSpec[]>(() => {
    const rand = mulberry32(408);
    const soil = e + 0.6;
    const list: TreeSpec[] = [
      { x: -3.8, z: 4.2, h: 11, y: soil, kind: "cypress" },
      { x: 0.9, z: 6.6, h: 13, y: soil, kind: "cypress" },
      { x: -2.2, z: 9.4, h: 9, y: soil, kind: "cypress" },
      { x: 1.8, z: 11.4, h: 10, y: soil, kind: "cypress" },
    ];
    for (let i = 0; i < 16; i++) list.push({ x: -5.1 + rand() * 7.6, z: 2.5 + rand() * 9.6, y: soil, h: 0.7 + rand() * 0.6, kind: "shrub", spread: 0.9 + rand() * 0.4 });
    return list;
  }, [e]);
  return (
    <group>
      <Bx x={[-5.6, 3.0]} y={[e, e + 0.6]} z={[2.0, 12.6]} m={m.planting} />
      <Forest trees={trees} variant="F1" still={still} />
    </group>
  );
}

const VILLAS = [-HX, 0.2];

/** Slat screen round the rooftop plant enclosure (centre 0, z −5.6 … −0.9). */
const SCREEN = {
  north: along(-3.7, 3.7, 0.16, -5.65, "x"),
  south: along(-3.7, 3.7, 0.16, -0.85, "x"),
  west: along(-5.5, -1.0, 0.16, -3.75, "z"),
  east: along(-5.5, -1.0, 0.16, 3.75, "z"),
};

/** F5 deck edge: the wrap-around decks run out past the plate on three sides. */
const VILLA_DECK = { north: -HZ - 2.4, side: HX + 1.4 };

function SkyVillaLower({ e, m, still }: { e: number; m: LevelMats; still: boolean }) {
  const garden = useMemo<TreeSpec[]>(() => {
    const rand = mulberry32(512);
    const soil = e + 0.45;
    const list: TreeSpec[] = [
      { x: -12, z: 10.5, y: soil, h: 5.6, kind: "deodar" },
      { x: 12, z: 10.5, y: soil, h: 5.2, kind: "deodar" },
      { x: -6, z: 10.8, y: soil, h: 5.0, kind: "cypress" },
      { x: 6, z: 10.8, y: soil, h: 5.4, kind: "cypress" },
    ];
    for (let i = 0; i < 22; i++) {
      const x = -16 + rand() * 32;
      const z = 2.2 + rand() * 9.8;
      // Keep the pergola walk (|x| < 4.4, z 3–9) clear.
      if (Math.abs(x) < 4.6 && z > 2.8 && z < 9.2) continue;
      list.push({ x, z, y: soil, h: 0.6 + rand() * 0.6, kind: "shrub", spread: 0.9 + rand() * 0.4 });
    }
    for (const ox of VILLAS) list.push(...planterShrubs(ox + 11.3, ox + 16.2, -10.7, e + 0.55, 1.1));
    return list;
  }, [e]);
  return (
    <group>
      <SteppedSlab x={[-VILLA_DECK.side, VILLA_DECK.side]} z={[VILLA_DECK.north, 1.6]} top={e} m={m.stone} trim={m} />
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
          <Bx x={[ox + 11, ox + 16.5]} y={[e, e + 0.47]} z={[-11.0, -10.4]} m={m.cedar} />
          <Bx x={[ox + 11.06, ox + 16.44]} y={[e + 0.47, e + 0.55]} z={[-10.94, -10.46]} m={m.soil} cast={false} />
        </group>
      ))}
      {/* Outer walls, party fin and cedar louvres */}
      <Bx x={[-HX, -HX + 0.3]} y={[e, e + 3.6]} z={[-10, 1]} m={m.stone} />
      <Bx x={[HX - 0.3, HX]} y={[e, e + 3.6]} z={[-10, 1]} m={m.stone} />
      <Bx x={[-0.2, 0.2]} y={[e, e + 3.6]} z={[-HZ, 1]} m={m.stone} />
      <Fins points={FINS.villaWest} y={e} h={3.6} w={0.42} d={0.08} material={m.cedar} yaw={LOUVRE} />
      <Fins points={FINS.villaEast} y={e} h={3.6} w={0.42} d={0.08} material={m.cedar} yaw={-LOUVRE} />

      {/* Roof garden behind the villas with a cedar pergola */}
      <Bx x={[-16.8, 16.8]} y={[e, e + 0.45]} z={[1.6, 12.6]} m={m.planting} />
      <Forest trees={garden} variant="F5" still={still} />
      {[-4, 4].flatMap((x) => [3.6, 8.4].map((z) => <Cyl key={`${x}-${z}`} at={[x, z]} y={[e + 0.45, e + 3.0]} r={0.07} m={m.bronze} segments={8} />))}
      {Array.from({ length: 12 }, (_, i) => (
        <Bx key={i} x={[-4.2 + i * 0.75, -4.08 + i * 0.75]} y={[e + 3.0, e + 3.22]} z={[3.2, 8.8]} m={m.cedar} />
      ))}
    </group>
  );
}

function SkyVillaUpper({ e, m }: { e: number; m: LevelMats }) {
  const west = (ox: number) => ox - (ox < 0 ? 1.8 : 0);
  const east = (ox: number) => ox + 17 + (ox < 0 ? 0 : 1.8);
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
          {/* Deep limestone roof floating over the wrap-around deck, its soffit set with downlights */}
          <SteppedSlab x={[west(ox), east(ox)]} z={[-16.2, 1.6]} top={roofY + 0.42} depth={0.42} course={0.26} inset={0.1} m={m.stone} trim={m} />
          <Bx x={[west(ox), east(ox)]} y={[roofY - 0.04, roofY + 0.46]} z={[-16.3, -16.1]} m={m.cedar} />
          <Downlights y={roofY} z={-14.6} from={west(ox) + 1.2} to={east(ox) - 1.2} m={m} />
          <Downlights y={e - 0.3} z={-11.5} from={ox + 6.8} to={ox + 16.2} m={m} />
          {/* Bronze coping round the roof edge, and two flush rooflights over the loft */}
          <Bx x={[west(ox), east(ox)]} y={[roofY + 0.42, roofY + 0.46]} z={[1.45, 1.6]} m={m.bronze} />
          <Bx x={[west(ox), west(ox) + 0.15]} y={[roofY + 0.42, roofY + 0.46]} z={[-16.2, 1.6]} m={m.bronze} />
          <Bx x={[east(ox) - 0.15, east(ox)]} y={[roofY + 0.42, roofY + 0.46]} z={[-16.2, 1.6]} m={m.bronze} />
          {[ox + 5, ox + 11.5].map((x) => (
            <group key={x}>
              <Bx x={[x - 1.25, x + 1.25]} y={[roofY + 0.42, roofY + 0.56]} z={[-6.4, -3.4]} m={m.bronze} />
              <Bx x={[x - 1.17, x + 1.17]} y={[roofY + 0.56, roofY + 0.58]} z={[-6.32, -3.48]} m={m.glass} cast={false} />
            </group>
          ))}
        </group>
      ))}
      {/* Plant (heat pumps, ventilation) behind a cedar slat screen, set back from every edge */}
      <Bx x={[-3.6, 3.6]} y={[e + 3.62, e + 5.0]} z={[-5.5, -1.0]} m={m.void} cast={false} />
      <Fins points={SCREEN.north} y={e + 3.62} h={1.55} w={0.05} d={0.12} material={m.cedar} />
      <Fins points={SCREEN.south} y={e + 3.62} h={1.55} w={0.05} d={0.12} material={m.cedar} />
      <Fins points={SCREEN.west} y={e + 3.62} h={1.55} w={0.12} d={0.05} material={m.cedar} />
      <Fins points={SCREEN.east} y={e + 3.62} h={1.55} w={0.12} d={0.05} material={m.cedar} />
      <Bx x={[-3.8, 3.8]} y={[e + 5.17, e + 5.22]} z={[-5.7, -0.8]} m={m.bronze} />
      <Bx x={[-HX, -HX + 0.3]} y={[e, roofY]} z={[-10, 1]} m={m.stone} />
      <Bx x={[HX - 0.3, HX]} y={[e, roofY]} z={[-10, 1]} m={m.stone} />
      <Bx x={[-0.2, 0.2]} y={[e, roofY + 0.4]} z={[-HZ, 1]} m={m.stone} />
      <Fins points={FINS.villaWest} y={e} h={3.2} w={0.42} d={0.08} material={m.cedar} yaw={LOUVRE} />
      <Fins points={FINS.villaEast} y={e} h={3.2} w={0.42} d={0.08} material={m.cedar} yaw={-LOUVRE} />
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

function LevelBody({ level, m, still, poolMirror }: { level: BuildingLevel; m: LevelMats; still: boolean; poolMirror: boolean }) {
  const e = level.elevationM;
  switch (level.use) {
    case "basement":
      return <Basement e={e} h={level.floorToFloorM} m={m} />;
    case "wellness":
      return <WellnessClub e={e} h={level.floorToFloorM} m={m} still={still} poolMirror={poolMirror} />;
    case "residential":
      return (
        <>
          <Residential level={level} m={m} still={still} />
          {level.id === "F1" && <SkyGarden e={e + 0.1} m={m} still={still} />}
        </>
      );
    case "sky-villa":
      // One level, two floors: the main level and the private mezzanine loft above it.
      return (
        <>
          <SkyVillaLower e={e} m={m} still={still} />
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

interface BuildingProps {
  focus: LevelId | null;
  reducedMotion: boolean;
  /** Render only these levels (the tours show the building below the villa). Default: all. */
  only?: readonly LevelId[];
  /** Planar reflection on the B1 pool. Off where the pool is a distant detail (tours). */
  poolMirror?: boolean;
}

export function Building({ focus, reducedMotion, only, poolMirror = true }: BuildingProps) {
  const levels = only ? building.levels.filter((l) => only.includes(l.id)) : building.levels;
  const groups = useRef<Partial<Record<LevelId, THREE.Group | null>>>({});
  const live = useRef<Record<string, LiveLevel>>(Object.fromEntries(building.levels.map((l) => [l.id, { lift: 0, fade: 1, ring: 0, shadows: true }])));

  useFrame((_, delta) => {
    const { zone, hoverLevel } = useExploreStore.getState();
    const k = reducedMotion ? 1 : 1 - Math.exp(-delta * 3.2);
    // Rooms by day: lit by the sky through the glass. After dusk: their own lamps.
    const dusk = duskOf(liveMood);
    const night = dusk * liveMood.glow;
    const daylight = (0.16 + 0.3 * liveMood.ambientIntensity) * (1 - 0.75 * dusk);
    for (const level of levels) {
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
            if ((o as THREE.Mesh).isMesh && !o.userData.noCast) o.castShadow = casting;
          });
        }
      }
      // Cached per level; fetched here (not captured from render) so mutation stays local.
      const m = levelMats(level.id);
      for (const material of [m.stone, m.cedar, m.concrete, m.glass, m.rail, m.bronze, m.deck, m.paving, m.water, m.interior, m.downlight, m.planting, m.void, m.soil, m.cushion]) fadeMaterial(material, s.fade);
      if (GARDEN_LEVELS.has(level.id)) {
        const veg = vegetationMaterials(level.id);
        for (const material of [veg.core.needles, veg.core.leaves, veg.cards.needles, veg.cards.leaves, veg.bark]) fadeMaterial(material, s.fade);
      }
      const u = m.interior.uniforms as InteriorUniforms;
      u.uOpacity.value = m.interior.opacity;
      u.uDay.value.copy(liveMood.ambientColor).multiplyScalar(daylight * (lit ? 1.12 : 1));
      u.uNight.value.copy(liveMood.glowColor).lerp(WARM_WHITE, 0.35).multiplyScalar(night * 1.6 * (lit ? 1.3 : 1));
      m.downlight.emissive.copy(liveMood.glowColor);
      m.downlight.emissiveIntensity = night * 3.2;
      // Pool lights come on at dusk whatever the interiors are doing.
      m.water.emissive.setRGB(0.03, 0.2, 0.22).multiplyScalar(dusk * 1.3);
      m.ring.opacity = s.ring;
    }
  });

  return (
    <group>
      {levels.map((level) => (
        <group
          key={level.id}
          ref={(g) => {
            groups.current[level.id] = g;
          }}
        >
          <LevelBody level={level} m={levelMats(level.id)} still={reducedMotion} poolMirror={poolMirror} />
          <Outline level={level} m={levelMats(level.id)} />
        </group>
      ))}
    </group>
  );
}
