"use client";

import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import type { CutawayLevelId, LevelId } from "@/data/ids";
import type { MaterialPresetId } from "@/data/materials";
import type { PlanRoom } from "@/data/residences";
import { metricBox, metricPlane } from "@/components/three/geometry";
import { customMaterial, presetMaterial } from "@/components/three/materials";
import { liveMoodFor } from "@/components/three/mood";
import { useMoodScope } from "@/components/three/mood-context";
import { Sunbeams, type SunWindow } from "@/components/three/Sunbeams";
import { ValleyContext } from "@/components/three/ValleyContext";
import { Building } from "../exterior/Building";
import { Landscape } from "../exterior/Landscape";
import { CeilingFeature } from "./CeilingFeature";
import { BEDSIDE_Z } from "./Fixtures";
import { LowerFurnishings, UpperFurnishings } from "./Furnishings";
import {
  LOWER_CEILING_Y,
  PAVILION_CEILING_Y,
  RESIDENCE_DEPTH,
  RESIDENCE_WIDTH,
  UPPER_FLOOR_Y,
  ceilingFinish,
  ceilingY,
  floorFinish,
  floorY,
  planFor,
  roomBelow,
  wallFinish,
  wallPieces,
  wallsFor,
  type FinishOverrides,
  type WallSpec,
} from "./layout";
import type { ResidenceOverrides } from "./overrides";
import { Bx } from "./parts";

export interface RoomHandlers {
  onRoomOver?: (room: PlanRoom, level: CutawayLevelId) => void;
  onRoomOut?: (room: PlanRoom, level: CutawayLevelId) => void;
  onRoomClick?: (room: PlanRoom, level: CutawayLevelId) => void;
}

interface ShowResidenceProps extends RoomHandlers {
  levels: CutawayLevelId[];
  /** Cut every wall this far above its floor (cutaway). Null renders full height. */
  cut?: number | null;
  /** Ceilings, roof and the building around the villa (360° tour). */
  enclosed?: boolean;
  /** Decor Studio choices for one room. Omitted: the residence exactly as shown. */
  overrides?: ResidenceOverrides;
}

const pm = (id: MaterialPresetId) => presetMaterial(id);

/* ------------------------------------------------------------------ */
/* Walls                                                               */
/* ------------------------------------------------------------------ */

const MULLION_STEP = 1.5;

function GlassRun({ wall, s, e, b, t }: { wall: WallSpec; s: number; e: number; b: number; t: number }) {
  const along = wall.orient === "h";
  const len = e - s;
  const glass = pm("glass-clear");
  const bronze = pm("metal-matte-bronze");
  const framed = wall.kind === "glazing";
  const panes = framed ? Math.max(1, Math.round(len / MULLION_STEP)) : 1;
  const pos = (u: number, y: number): [number, number, number] => (along ? [wall.from + u, y, wall.c] : [wall.c, y, wall.from + u]);
  const size = (l: number, h: number, th: number) => (along ? metricBox(l, h, th) : metricBox(th, h, l));
  return (
    <group>
      <mesh position={pos(s + len / 2, (b + t) / 2)} geometry={size(len, t - b, 0.024)} material={glass} />
      {framed &&
        Array.from({ length: panes + 1 }, (_, i) => (
          <mesh key={i} position={pos(s + (len * i) / panes, (b + t) / 2)} geometry={size(0.05, t - b, 0.09)} material={bronze} castShadow />
        ))}
      {framed && <mesh position={pos(s + len / 2, t - 0.03)} geometry={size(len, 0.06, 0.09)} material={bronze} castShadow />}
      <mesh position={pos(s + len / 2, b + 0.03)} geometry={size(len, 0.06, framed ? 0.09 : 0.08)} material={bronze} />
      {framed && t - b > 4 && <mesh position={pos(s + len / 2, LOWER_CEILING_Y + 0.1)} geometry={size(len, 0.08, 0.09)} material={bronze} castShadow />}
    </group>
  );
}

function sideMaterials(wall: WallSpec, finishes?: FinishOverrides): THREE.Material[] {
  // BoxGeometry face order: +x, −x, +y, −y, +z, −z.
  const a = pm(wallFinish(wall.sideA, finishes));
  const b = pm(wallFinish(wall.sideB, finishes));
  const edge = wall.sideB && wall.sideB.kind !== "deck" ? b : a;
  return wall.orient === "h" ? [edge, edge, edge, edge, b, a] : [b, a, edge, edge, edge, edge];
}

function SolidRun({ wall, s, e, b, t, materials }: { wall: WallSpec; s: number; e: number; b: number; t: number; materials: THREE.Material[] }) {
  const len = e - s;
  const u = s + len / 2;
  const position: [number, number, number] = wall.orient === "h" ? [wall.from + u, (b + t) / 2, wall.c] : [wall.c, (b + t) / 2, wall.from + u];
  const geometry = wall.orient === "h" ? metricBox(len, t - b, wall.thickness) : metricBox(wall.thickness, t - b, len);
  return <mesh position={position} geometry={geometry} material={materials} castShadow receiveShadow />;
}

/** The cut top of a wall in the cutaway: a clean, matte alabaster cap, as on an architect's model. */
const wallCap = () => customMaterial("wall-cap", () => new THREE.MeshStandardMaterial({ color: "#EEE9DF", roughness: 0.95 }));

function Wall({ wall, cut, finishes }: { wall: WallSpec; cut: number | null; finishes?: FinishOverrides }) {
  const pieces = wallPieces(wall, cut);
  const materials = useMemo(() => {
    const sides = sideMaterials(wall, finishes);
    // BoxGeometry face 2 is +y: the cut face.
    if (cut !== null) sides[2] = wallCap();
    return sides;
  }, [wall, finishes, cut]);
  if (wall.kind === "glazing" || wall.kind === "balustrade" || wall.kind === "low-glass") {
    return (
      <group>
        {pieces.map(([s, e, b, t]) => (
          <GlassRun key={`${s}-${b}`} wall={wall} s={s} e={e} b={b} t={t} />
        ))}
      </group>
    );
  }
  if (wall.kind === "clerestory" && cut === null) {
    const sill = wall.bottom + 2.4;
    const head = wall.bottom + 3.0;
    const length = wall.to - wall.from;
    return (
      <group>
        <SolidRun wall={wall} s={0} e={length} b={wall.bottom} t={sill} materials={materials} />
        <GlassRun wall={{ ...wall, kind: "glazing" }} s={0} e={length} b={sill} t={head} />
        <SolidRun wall={wall} s={0} e={length} b={head} t={wall.top} materials={materials} />
      </group>
    );
  }
  return (
    <group>
      {pieces.map(([s, e, b, t]) => (
        <SolidRun key={`${s}-${b}`} wall={wall} s={s} e={e} b={b} t={t} materials={materials} />
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Floors, slabs and ceilings                                          */
/* ------------------------------------------------------------------ */

function slabMaterials(top: MaterialPresetId, bottom: MaterialPresetId): THREE.Material[] {
  const edge = pm("facade-limestone");
  return [edge, edge, pm(top), pm(bottom), edge, edge];
}

interface FloorProps {
  level: CutawayLevelId;
  room: PlanRoom;
  handlers: RoomHandlers;
  finishes?: FinishOverrides;
}

function RoomFloor({ level, room, handlers, finishes }: FloorProps) {
  const { x, y, w, d } = room.rect;
  const events = {
    onPointerOver: handlers.onRoomOver
      ? (e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          handlers.onRoomOver?.(room, level);
        }
      : undefined,
    onPointerOut: handlers.onRoomOut ? () => handlers.onRoomOut?.(room, level) : undefined,
    onClick: handlers.onRoomClick
      ? (e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          handlers.onRoomClick?.(room, level);
        }
      : undefined,
  };

  if (room.kind === "void") {
    const shade = customMaterial("void-shade", () => new THREE.MeshBasicMaterial({ color: "#0D1B33", transparent: true, opacity: 0.32, depthWrite: false }));
    return <mesh rotation-x={-Math.PI / 2} position={[x + w / 2, UPPER_FLOOR_Y - 0.1, y + d / 2]} geometry={metricPlane(w, d)} material={shade} {...events} />;
  }

  if (level === "sky-villa-lower") {
    return <mesh rotation-x={-Math.PI / 2} position={[x + w / 2, 0.002, y + d / 2]} geometry={metricPlane(w, d)} material={pm(floorFinish(room, finishes))} receiveShadow {...events} />;
  }

  // Upper level: a 200 mm slab whose top is this floor and whose underside is the ceiling below.
  const under = finishes ? roomBelow(room) : null;
  const below: MaterialPresetId = (under && finishes?.[under.id]?.ceiling) || (room.kind === "deck" ? "ceiling-cedar" : "ceiling-plaster");
  const materials = slabMaterials(floorFinish(room, finishes), below);
  const slab = (sx: number, sw: number, sz: number, sd: number, key: string) => (
    <mesh key={key} position={[sx + sw / 2, UPPER_FLOOR_Y - 0.1, sz + sd / 2]} geometry={metricBox(sw, 0.2, sd)} material={materials} castShadow receiveShadow {...events} />
  );
  if (room.id === "stair") {
    // Landing and gallery; the flight rises through the opening between them.
    return (
      <group>
        {slab(x, w, y, 0.6, "landing")}
        {slab(10.6, x + w - 10.6, y + 0.6, d - 0.6, "gallery")}
      </group>
    );
  }
  if (room.kind === "deck") {
    // Pergola opening over the daybed on the ridge deck below.
    return (
      <group>
        {slab(6, x + w - 6, y, d, "terrace")}
        {Array.from({ length: 13 }, (_, i) => (
          <Bx key={i} x={[0.2 + i * 0.45, 0.28 + i * 0.45]} y={[LOWER_CEILING_Y - 0.1, UPPER_FLOOR_Y]} z={[0, 3]} m="ceiling-cedar" />
        ))}
        <Bx x={[0, 6]} y={[LOWER_CEILING_Y - 0.1, UPPER_FLOOR_Y]} z={[2.92, 3.0]} m="ceiling-cedar" />
        <Bx x={[5.98, 6.01]} y={[UPPER_FLOOR_Y, UPPER_FLOOR_Y + 1.1]} z={[0, 3]} m="glass-clear" cast={false} />
      </group>
    );
  }
  return slab(x, w, y, d, "slab");
}

function Ceilings({ level, finishes }: { level: CutawayLevelId; finishes?: FinishOverrides }) {
  if (level !== "sky-villa-upper") return null;
  const roof = pm("facade-limestone");
  return (
    <group>
      {planFor(level).rooms
        .filter((r) => r.kind !== "deck")
        .map((room) => {
          const { x, y, w, d } = room.rect;
          const top = ceilingY(level, room);
          const finish = ceilingFinish(room, finishes);
          return (
            <group key={room.id}>
              <mesh rotation-x={Math.PI / 2} position={[x + w / 2, top - 0.001, y + d / 2]} geometry={metricPlane(w, d)} material={pm(finish)} receiveShadow />
              <mesh position={[x + w / 2, top + 0.175, y + d / 2]} geometry={metricBox(w, 0.35, d)} material={roof} castShadow />
            </group>
          );
        })}
      {/* Bulkheads where the pavilion ceiling (6.2 m) meets the higher upper rooms */}
      <Bx x={[0, 8]} y={[PAVILION_CEILING_Y, UPPER_FLOOR_Y + 3.2]} z={[10.34, 10.46]} m="wall-limewash" />
      <Bx x={[7.94, 8.06]} y={[PAVILION_CEILING_Y, UPPER_FLOOR_Y + 3.2]} z={[8.4, 10.4]} m="wall-limewash" />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Interior lighting                                                   */
/* ------------------------------------------------------------------ */

interface LampSpec {
  p: [number, number, number];
  base: number;
  gain: number;
  distance: number;
  fixed?: string;
}

const LAMPS: Record<CutawayLevelId, LampSpec[]> = {
  "sky-villa-lower": [
    { p: [4.0, 4.6, 7.0], base: 1.5, gain: 9, distance: 14 },
    { p: [10.8, 2.3, 5.6], base: 0.8, gain: 6, distance: 8 },
    { p: [1.15, 0.75, 7.0], base: 1.2, gain: 1.2, distance: 4.5, fixed: "#FF9A4D" },
    { p: [14.6, 2.6, 9.6], base: 0.4, gain: 3, distance: 6 },
  ],
  "sky-villa-upper": [
    { p: [10.8, UPPER_FLOOR_Y + 2.6, 5.8], base: 0.8, gain: 6, distance: 8 },
    { p: [15.3, UPPER_FLOOR_Y + 2.8, 8.4], base: 0.7, gain: 5, distance: 7 },
    { p: [2.4, UPPER_FLOOR_Y + 2.4, 12.4], base: 0.5, gain: 4, distance: 6 },
    { p: [3.8, UPPER_FLOOR_Y + 1.4, 13.4], base: 0.3, gain: 1.4, distance: 2.4 },
    // Bedside lamps: warm pools on the walnut tables and the fluted wall.
    ...BEDSIDE_Z.map((z): LampSpec => ({ p: [8.45, UPPER_FLOOR_Y + 0.8, z + 0.25], base: 0.45, gain: 2.2, distance: 2.8 })),
  ],
};

function InteriorLights({ level }: { level: CutawayLevelId }) {
  const lamps = LAMPS[level];
  const refs = useRef<(THREE.PointLight | null)[]>([]);
  const scope = useMoodScope();
  useFrame(() => {
    const liveMood = liveMoodFor(scope);
    lamps.forEach((lamp, i) => {
      const light = refs.current[i];
      if (!light) return;
      light.intensity = lamp.base + lamp.gain * liveMood.glow;
      if (!lamp.fixed) light.color.copy(liveMood.glowColor);
    });
  });
  return (
    <group>
      {lamps.map((lamp, i) => (
        <pointLight
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          position={lamp.p}
          distance={lamp.distance}
          decay={2}
          intensity={lamp.base}
          color={lamp.fixed ?? "#FFD2A0"}
        />
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Building around the villa (seen from the deck)                      */
/* ------------------------------------------------------------------ */

/** The building's levels below the Sky Villas, shown under the deck in world coordinates. */
const BELOW_VILLA: readonly LevelId[] = ["B2", "B1", "F1", "F2", "F3", "F4"];
/** Tour frame → world frame: plan (0, 0) of the west villa sits at world (−17.2, 22.6, −13). */
const WORLD_IN_TOUR: [number, number, number] = [17.2, -22.6, 13];

/**
 * What the villa looks out over: the real building below it (B2 to F4, with its decks,
 * planters and pool), the ridge with its forest, rock and understorey, the curved
 * Ganga, the 360-degree foothills and the valley lights after dusk. All of it is the
 * same world the exterior shows, placed through one transform.
 */
function Surroundings() {
  return (
    <group>
      {/* Party fin between the two villas, and the east villa's mass */}
      <Bx x={[17.05, 17.35]} y={[-0.45, 6.95]} z={[0, 3]} m="facade-limestone" />
      <Bx x={[17.4, 34.4]} y={[-0.45, 6.9]} z={[3, 14]} m="facade-limestone" />
      <group position={WORLD_IN_TOUR}>
        <Building focus={null} reducedMotion only={BELOW_VILLA} poolMirror={false} />
        <Landscape still />
        <ValleyContext />
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */

interface LevelProps {
  level: CutawayLevelId;
  cut: number | null;
  enclosed: boolean;
  handlers: RoomHandlers;
  overrides?: ResidenceOverrides;
}

function Level({ level, cut, enclosed, handlers, overrides }: LevelProps) {
  const plan = planFor(level);
  const walls = useMemo(() => wallsFor(level), [level]);
  const finishes = overrides?.finishes;
  const furnishing = overrides?.furnishing;
  const feature = overrides?.ceiling;
  const featureRoom = feature ? plan.rooms.find((r) => r.id === feature.room) : undefined;
  return (
    <group>
      {level === "sky-villa-lower" && <Bx x={[0, RESIDENCE_WIDTH]} y={[-0.45, 0]} z={[0, RESIDENCE_DEPTH]} m="facade-limestone" />}
      {plan.rooms.map((room) => (
        <RoomFloor key={room.id} level={level} room={room} handlers={handlers} finishes={finishes} />
      ))}
      {walls.map((w) => (
        <Wall key={w.id} wall={w} cut={cut} finishes={finishes} />
      ))}
      {enclosed && <Ceilings level={level} finishes={finishes} />}
      {enclosed && feature && featureRoom && <CeilingFeature rect={featureRoom.rect} top={ceilingY(level, featureRoom)} form={feature.form} />}
      <group position-y={floorY(level)}>{level === "sky-villa-lower" ? <LowerFurnishings config={furnishing} /> : <UpperFurnishings config={furnishing} />}</group>
      <InteriorLights level={level} />
    </group>
  );
}

/** One sunbeam per glazed pane (1.5 m mullion bays), pointing into the room behind the glass. */
function sunWindows(levels: readonly CutawayLevelId[]): SunWindow[] {
  const out: SunWindow[] = [];
  for (const level of levels) {
    for (const w of wallsFor(level)) {
      if (w.kind !== "glazing") continue;
      // sideA is north (h) or west (v); the room that is not the deck is inside.
      const sign = w.sideB && w.sideB.kind !== "deck" ? 1 : -1;
      const len = w.to - w.from;
      const panes = Math.max(1, Math.round(len / MULLION_STEP));
      const step = len / panes;
      const h = w.top - w.bottom - 0.12;
      for (let i = 0; i < panes; i++) {
        const a = w.from + i * step + 0.05;
        const width = step - 0.1;
        if (w.orient === "h") out.push({ origin: [a, w.bottom + 0.06, w.c], u: [width, 0, 0], v: [0, h, 0], inward: [0, 0, sign] });
        else out.push({ origin: [w.c, w.bottom + 0.06, a], u: [0, 0, width], v: [0, h, 0], inward: [sign, 0, 0] });
      }
    }
  }
  return out;
}

export function ShowResidence({ levels, cut = null, enclosed = true, overrides, onRoomOver, onRoomOut, onRoomClick }: ShowResidenceProps) {
  const handlers = useMemo(() => ({ onRoomOver, onRoomOut, onRoomClick }), [onRoomOver, onRoomOut, onRoomClick]);
  const levelKey = levels.join("|");
  const windows = useMemo(() => sunWindows(levelKey.split("|") as CutawayLevelId[]), [levelKey]);
  return (
    <group>
      {levels.map((level) => (
        <Level key={level} level={level} cut={cut} enclosed={enclosed} handlers={handlers} overrides={overrides} />
      ))}
      {enclosed && <Surroundings />}
      {enclosed && <Sunbeams windows={windows} />}
    </group>
  );
}
