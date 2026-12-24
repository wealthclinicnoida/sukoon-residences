/**
 * Show residence (Sky Villa: F5 main level plus mezzanine loft) as buildable geometry, derived from the plan
 * rectangles in src/data/residences.ts. World space for interiors uses plan
 * coordinates directly: world x = plan x (east), world z = plan y (south), y up.
 *
 * Walls come from a planar graph of every room edge: each edge piece is classified
 * by the rooms on its two sides (glazing to the deck, balustrades at the slab
 * edge, low glass around the double-height void, solid exterior walls, partitions),
 * and doors are cut wherever a tour portal sits on a wall.
 */
import type { MaterialPresetId } from "@/data/materials";
import type { CutawayLevelId } from "@/data/ids";
import { skyVillaLower, skyVillaUpper, type PlanLevel, type PlanRoom, type RoomKind } from "@/data/residences";
import { tourScenes } from "@/data/tours";

export const LOWER_FLOOR_Y = 0;
export const UPPER_FLOOR_Y = 3.4;
/** Underside of the slab between the two levels. */
export const LOWER_CEILING_Y = 3.2;
export const PAVILION_CEILING_Y = 6.2;

export const RESIDENCE_WIDTH = skyVillaLower.width;
export const RESIDENCE_DEPTH = skyVillaLower.depth;

export function planFor(level: CutawayLevelId): PlanLevel {
  return level === "sky-villa-upper" ? skyVillaUpper : skyVillaLower;
}

export const floorY = (level: CutawayLevelId) => (level === "sky-villa-upper" ? UPPER_FLOOR_Y : LOWER_FLOOR_Y);

/** Absolute ceiling height of a room (world y). Decks are open: their "ceiling" is the balustrade. */
export function ceilingY(level: CutawayLevelId, room: PlanRoom): number {
  if (room.id === "living-pavilion" || room.kind === "void") return PAVILION_CEILING_Y;
  if (level === "sky-villa-lower") return LOWER_CEILING_Y;
  if (room.id === "meditation-alcove") return UPPER_FLOOR_Y + 3.0;
  return UPPER_FLOOR_Y + 3.2;
}

const GLAZED: ReadonlySet<RoomKind> = new Set(["living", "dining", "bedroom", "wellness", "study"]);
const OPEN: ReadonlySet<RoomKind> = new Set(["deck"]);

/* ------------------------------------------------------------------ */
/* Finishes                                                            */
/* ------------------------------------------------------------------ */

/** Studio finish choices for one room. `ceiling` dresses the ceiling over the room. */
export interface RoomFinishes {
  floor?: MaterialPresetId;
  wall?: MaterialPresetId;
  ceiling?: MaterialPresetId;
}

/** Finish overrides keyed by plan room id. Absent rooms keep the show-residence finishes. */
export type FinishOverrides = Readonly<Partial<Record<string, RoomFinishes>>>;

/** The double-height void belongs to the living pavilion below it: its walls and ceiling follow the pavilion. */
const finishKey = (room: PlanRoom) => (room.kind === "void" ? "living-pavilion" : room.id);

/** Lower-level room beneath an upper-level room (whose slab underside is that room's ceiling). */
export function roomBelow(room: PlanRoom): PlanRoom | null {
  const x = room.rect.x + room.rect.w / 2;
  const y = room.rect.y + room.rect.d / 2;
  return roomAt(skyVillaLower, x, y);
}

export function floorFinish(room: PlanRoom, overrides?: FinishOverrides): MaterialPresetId {
  const chosen = overrides?.[room.id]?.floor;
  if (chosen) return chosen;
  switch (room.id) {
    case "master-sanctuary":
    case "meditation-alcove":
    case "reading-loft":
    case "guest-suite":
    case "dressing":
      return "floor-oak";
    case "ridge-deck":
    case "sunrise-terrace":
      return "floor-river-stone";
    case "scullery":
    case "lift":
      return "floor-terrazzo";
    default:
      return "floor-travertine";
  }
}

export function wallFinish(room: PlanRoom | null, overrides?: FinishOverrides): MaterialPresetId {
  if (!room) return "facade-limestone";
  const chosen = overrides?.[finishKey(room)]?.wall;
  if (chosen) return chosen;
  switch (room.id) {
    case "spa-bath":
    case "powder":
    case "guest-bath":
      return "wall-sage-plaster";
    case "meditation-alcove":
    case "reading-loft":
      return "wall-clay";
    default:
      return room.kind === "deck" ? "facade-limestone" : "wall-limewash";
  }
}

export function ceilingFinish(room: PlanRoom, overrides?: FinishOverrides): MaterialPresetId {
  const id = finishKey(room);
  const chosen = overrides?.[id]?.ceiling;
  if (chosen) return chosen;
  return id === "living-pavilion" || id === "meditation-alcove" || room.kind === "deck" ? "ceiling-cedar" : "ceiling-plaster";
}

/* ------------------------------------------------------------------ */
/* Wall graph                                                          */
/* ------------------------------------------------------------------ */

export type WallKind = "exterior" | "partition" | "glazing" | "balustrade" | "low-glass" | "clerestory";

export interface Opening {
  /** Distance along the wall from its start, metres (centre of the opening). */
  at: number;
  width: number;
  /** Head height above the floor. */
  height: number;
}

export interface WallSpec {
  id: string;
  kind: WallKind;
  /** "h": runs along x at z = c. "v": runs along z at x = c. */
  orient: "h" | "v";
  c: number;
  from: number;
  to: number;
  bottom: number;
  top: number;
  thickness: number;
  /** Room on the north (h) or west (v) side, and on the south (h) or east (v) side. */
  sideA: PlanRoom | null;
  sideB: PlanRoom | null;
  openings: Opening[];
}

const EPS = 0.02;
const round = (n: number) => Math.round(n * 1000) / 1000;

function roomAt(plan: PlanLevel, x: number, y: number): PlanRoom | null {
  for (const r of plan.rooms) if (x > r.rect.x && x < r.rect.x + r.rect.w && y > r.rect.y && y < r.rect.y + r.rect.d) return r;
  return null;
}

interface Edge {
  orient: "h" | "v";
  c: number;
  from: number;
  to: number;
  a: PlanRoom | null;
  b: PlanRoom | null;
}

function edgesOf(plan: PlanLevel): Edge[] {
  const lines = new Map<string, { orient: "h" | "v"; c: number; spans: [number, number][] }>();
  const add = (orient: "h" | "v", c: number, from: number, to: number) => {
    const key = `${orient}|${round(c)}`;
    let line = lines.get(key);
    if (!line) lines.set(key, (line = { orient, c: round(c), spans: [] }));
    line.spans.push([round(from), round(to)]);
  };
  for (const { rect: r } of plan.rooms) {
    add("h", r.y, r.x, r.x + r.w);
    add("h", r.y + r.d, r.x, r.x + r.w);
    add("v", r.x, r.y, r.y + r.d);
    add("v", r.x + r.w, r.y, r.y + r.d);
  }
  const edges: Edge[] = [];
  for (const line of lines.values()) {
    const cuts = [...new Set(line.spans.flat())].sort((p, q) => p - q);
    let open: Edge | null = null;
    for (let i = 0; i < cuts.length - 1; i++) {
      const p = cuts[i];
      const q = cuts[i + 1];
      const m = (p + q) / 2;
      const covered = line.spans.some(([s, e]) => s <= p + 1e-6 && e >= q - 1e-6);
      const a = covered ? (line.orient === "h" ? roomAt(plan, m, line.c - EPS) : roomAt(plan, line.c - EPS, m)) : null;
      const b = covered ? (line.orient === "h" ? roomAt(plan, m, line.c + EPS) : roomAt(plan, line.c + EPS, m)) : null;
      if (!covered || a === b) {
        if (open) edges.push(open);
        open = null;
        continue;
      }
      if (open && open.a === a && open.b === b && Math.abs(open.to - p) < 1e-6) {
        open.to = q;
      } else {
        if (open) edges.push(open);
        open = { orient: line.orient, c: line.c, from: p, to: q, a, b };
      }
    }
    if (open) edges.push(open);
  }
  return edges;
}

/** Extra doorways (not tour portals) so circulation reads correctly in the cutaway. */
const EXTRA_DOORS: Record<CutawayLevelId, { x: number; y: number; width: number }[]> = {
  "sky-villa-lower": [
    { x: 13.6, y: 4.4, width: 0.9 },
    { x: 15.3, y: 8.4, width: 0.9 },
    { x: 12, y: 9.7, width: 1.4 },
    { x: 14.5, y: 11, width: 1.2 },
    { x: 2.6, y: 10.4, width: 1.0 },
    { x: 5, y: 12.4, width: 0.9 },
  ],
  "sky-villa-upper": [
    { x: 13.6, y: 4.5, width: 0.9 },
    { x: 12, y: 9.7, width: 1.2 },
    { x: 12.8, y: 11, width: 0.9 },
    { x: 8, y: 12.2, width: 1.0 },
  ],
};

function doorsFor(level: CutawayLevelId) {
  const portals = tourScenes
    .filter((s) => s.level === level)
    .flatMap((s) => s.portals.map((p) => ({ x: p.door.x, y: p.door.y, width: p.kind === "slider" ? 2.4 : p.kind === "stair" ? 1.4 : 1.1, kind: p.kind })));
  const all = [...portals, ...EXTRA_DOORS[level].map((d) => ({ ...d, kind: "door" as const }))];
  // Two scenes often share one doorway (each lists the other as a portal).
  const seen = new Set<string>();
  return all.filter((d) => {
    const key = `${round(d.x)}|${round(d.y)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const isOutside = (r: PlanRoom | null) => r === null;
const isDeck = (r: PlanRoom | null) => !!r && OPEN.has(r.kind);
const isVoid = (r: PlanRoom | null) => !!r && r.kind === "void";

function classify(level: CutawayLevelId, a: PlanRoom | null, b: PlanRoom | null): { kind: WallKind; top: number } | null {
  const fy = floorY(level);
  const pair = [a, b];
  const inner = pair.filter((r): r is PlanRoom => !!r && !OPEN.has(r.kind) && r.kind !== "void");
  const deck = pair.find(isDeck) ?? null;

  if (pair.some(isVoid)) {
    const other = isVoid(a) ? b : a;
    // The lower level's double-height walls already rise past the void.
    if (isOutside(other) || isDeck(other)) return null;
    if (other && other.kind === "bedroom") return { kind: "partition", top: ceilingY(level, other) };
    return { kind: "low-glass", top: fy + 1.1 };
  }
  if (deck && pair.some(isOutside)) return { kind: "balustrade", top: fy + 1.1 };
  if (deck && inner.length === 1) {
    const room = inner[0];
    return GLAZED.has(room.kind) ? { kind: "glazing", top: ceilingY(level, room) } : { kind: "exterior", top: ceilingY(level, room) };
  }
  if (inner.length === 1 && pair.some(isOutside)) {
    const room = inner[0];
    if (room.id === "spa-bath") return { kind: "clerestory", top: ceilingY(level, room) };
    return { kind: "exterior", top: ceilingY(level, room) };
  }
  if (inner.length === 2) {
    // Partitions next to the pavilion stop at the slab; the upper level carries on above.
    const tops = inner.map((r) => (r.id === "living-pavilion" ? LOWER_CEILING_Y : ceilingY(level, r)));
    return { kind: "partition", top: Math.max(...tops) };
  }
  return null;
}

const THICKNESS: Record<WallKind, number> = {
  exterior: 0.24,
  partition: 0.12,
  glazing: 0.06,
  balustrade: 0.03,
  "low-glass": 0.03,
  clerestory: 0.24,
};

const cache = new Map<CutawayLevelId, WallSpec[]>();

export function wallsFor(level: CutawayLevelId): WallSpec[] {
  const hit = cache.get(level);
  if (hit) return hit;
  const plan = planFor(level);
  const fy = floorY(level);
  const doors = doorsFor(level);
  const walls: WallSpec[] = [];
  edgesOf(plan).forEach((e, i) => {
    const spec = classify(level, e.a, e.b);
    if (!spec) return;
    const openings: Opening[] = [];
    for (const d of doors) {
      const onLine = e.orient === "h" ? Math.abs(d.y - e.c) < 0.05 && d.x > e.from && d.x < e.to : Math.abs(d.x - e.c) < 0.05 && d.y > e.from && d.y < e.to;
      if (!onLine) continue;
      const along = (e.orient === "h" ? d.x : d.y) - e.from;
      const span = e.to - e.from;
      const width = Math.min(d.width, span - 0.3);
      if (spec.kind === "glazing" && d.kind !== "slider") continue;
      if (spec.kind === "low-glass" || spec.kind === "balustrade") continue;
      openings.push({ at: Math.min(Math.max(along, width / 2 + 0.15), span - width / 2 - 0.15), width, height: spec.kind === "glazing" ? Math.min(3.0, spec.top - fy) : 2.4 });
    }
    walls.push({
      id: `${level}-${i}`,
      kind: spec.kind,
      orient: e.orient,
      c: e.c,
      from: e.from,
      to: e.to,
      bottom: fy,
      top: spec.top,
      thickness: THICKNESS[spec.kind],
      sideA: e.a,
      sideB: e.b,
      openings,
    });
  });
  cache.set(level, walls);
  return walls;
}

/** Solid pieces of a wall once its openings are cut: [from, to, bottom, top] along the wall. */
export function wallPieces(wall: WallSpec, cut: number | null): [number, number, number, number][] {
  const top = cut === null ? wall.top : Math.min(wall.top, wall.bottom + cut);
  const length = wall.to - wall.from;
  const pieces: [number, number, number, number][] = [];
  const holes = [...wall.openings].sort((p, q) => p.at - q.at);
  let cursor = 0;
  for (const h of holes) {
    const s = h.at - h.width / 2;
    const e = h.at + h.width / 2;
    if (s > cursor) pieces.push([cursor, s, wall.bottom, top]);
    const head = wall.bottom + h.height;
    if (head < top - 0.01) pieces.push([s, e, head, top]);
    cursor = e;
  }
  if (cursor < length) pieces.push([cursor, length, wall.bottom, top]);
  return pieces.filter(([s, e, b, t]) => e - s > 0.01 && t - b > 0.01);
}

/** Rooms of a level that host a 360° scene. */
export function tourRooms(level: CutawayLevelId): PlanRoom[] {
  return planFor(level).rooms.filter((r) => r.tourScene && tourScenes.some((s) => s.id === r.tourScene && s.level === level && s.planRoomId === r.id));
}
