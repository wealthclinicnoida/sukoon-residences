/**
 * URL parsing for the deep-linkable routes. Kept apart from routes.ts because it
 * validates against the inventory (residences.ts), which link builders don't need.
 */
import { isCutawayLevelId, isLevelId, isStudioRoomId, isTourSceneId, type StudioRoomId } from "@/data/ids";
import { getUnit } from "@/data/residences";
import type { ExploreState } from "./routes";

/** Accepts URLSearchParams or Next's `searchParams` record. Unknown values fall back to the exterior. */
export function parseExploreParams(input: URLSearchParams | Record<string, string | string[] | undefined>): ExploreState {
  const get = (k: string) => {
    if (input instanceof URLSearchParams) return input.get(k) ?? undefined;
    const v = input[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const scene = get("scene");
  if (isTourSceneId(scene)) return { view: "scene", scene };
  const cutaway = get("cutaway");
  if (isCutawayLevelId(cutaway)) return { view: "cutaway", level: cutaway };
  const unit = get("unit");
  if (unit && getUnit(unit)) return { view: "unit", unitId: unit.toLowerCase() };
  const level = get("level");
  if (isLevelId(level)) return { view: "level", level };
  return { view: "exterior" };
}

export function parseStudioRoom(value: string | null | undefined): StudioRoomId | null {
  return isStudioRoomId(value) ? value : null;
}
