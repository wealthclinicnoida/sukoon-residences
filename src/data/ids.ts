/**
 * Identifier unions shared across residences, tours and the studio.
 * Kept separate so data modules can reference each other without import cycles.
 * These ids appear in URLs (`/explore?scene=…`, `/studio?room=…`): never rename casually.
 */

export const TOUR_SCENE_IDS = [
  "living-pavilion",
  "dining-atelier",
  "ridge-deck",
  "master-sanctuary",
  "spa-bath",
  "meditation-alcove",
] as const;
export type TourSceneId = (typeof TOUR_SCENE_IDS)[number];

export const STUDIO_ROOM_IDS = ["living-pavilion", "master-suite", "dining-kitchen", "wellness-deck"] as const;
export type StudioRoomId = (typeof STUDIO_ROOM_IDS)[number];

export const TYPOLOGY_IDS = ["forest-suite", "riverfront-sanctuary", "ridge-residence", "sky-villa"] as const;
export type TypologyId = (typeof TYPOLOGY_IDS)[number];

/** 2 basements + 5 floors (2B+5F), bottom to top. B1 daylights onto the valley side of the slope. */
export const LEVEL_IDS = ["B2", "B1", "F1", "F2", "F3", "F4", "F5"] as const;
export type LevelId = (typeof LEVEL_IDS)[number];

/** Exterior floor-isolation groups: F5 sky villas, F1–F4 residences, B1 wellness club, B2 basement. */
export const ZONE_IDS = ["all", "sky-villa", "residences", "wellness-deck", "basements"] as const;
export type ZoneId = (typeof ZONE_IDS)[number];

/** Show-residence levels available in the isometric cutaway. */
export const CUTAWAY_LEVEL_IDS = ["sky-villa-upper", "sky-villa-lower"] as const;
export type CutawayLevelId = (typeof CUTAWAY_LEVEL_IDS)[number];

function guard<T extends string>(list: readonly T[]) {
  return (value: unknown): value is T => typeof value === "string" && (list as readonly string[]).includes(value);
}

export const isTourSceneId = guard(TOUR_SCENE_IDS);
export const isStudioRoomId = guard(STUDIO_ROOM_IDS);
export const isTypologyId = guard(TYPOLOGY_IDS);
export const isLevelId = guard(LEVEL_IDS);
export const isZoneId = guard(ZONE_IDS);
export const isCutawayLevelId = guard(CUTAWAY_LEVEL_IDS);
