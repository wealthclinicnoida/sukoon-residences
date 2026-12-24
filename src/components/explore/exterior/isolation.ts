/**
 * Floor isolation ("maquette" mode): which levels stay solid, which lift away and
 * which dim. Building animates toward these targets; hotspots read the live lift
 * so their beacons travel with the floors they sit on.
 */
import type { LevelId, ZoneId } from "@/data/ids";
import { building, getLevel, type BuildingLevel } from "@/data/residences";
import { isolationZones } from "@/data/tours";

export interface IsolationTarget {
  lift: number;
  fade: number;
}

const ABOVE_LIFT = 9;
const ABOVE_FADE = 0.1;
const BELOW_FADE = 0.28;

export function isolationTarget(zone: ZoneId, focus: LevelId | null, level: BuildingLevel): IsolationTarget {
  let lo: number;
  let hi: number;
  if (focus) {
    lo = hi = getLevel(focus).index;
  } else if (zone !== "all") {
    const ids = isolationZones.find((z) => z.id === zone)?.levels ?? [];
    const idx = ids.map((id) => getLevel(id).index);
    lo = Math.min(...idx);
    hi = Math.max(...idx);
  } else {
    return { lift: 0, fade: 1 };
  }
  if (level.index > hi) return { lift: ABOVE_LIFT + (level.index - hi - 1) * 0.4, fade: ABOVE_FADE };
  if (level.index < lo) return { lift: 0, fade: BELOW_FADE };
  return { lift: 0, fade: 1 };
}

/** Live lift per level (metres), written by Building every frame. */
export const liveLift: Record<LevelId, number> = Object.fromEntries(building.levels.map((l) => [l.id, 0])) as Record<LevelId, number>;

/** Live fade per level (0–1), written by Building every frame. */
export const liveFade: Record<LevelId, number> = Object.fromEntries(building.levels.map((l) => [l.id, 1])) as Record<LevelId, number>;

/** Level a world-space height belongs to. */
export function levelAtHeight(y: number): LevelId {
  let found: LevelId = "B2";
  for (const l of building.levels) if (y >= l.elevationM - 0.01) found = l.id;
  return found;
}
