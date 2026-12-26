/**
 * URL parsing for the deep-linkable routes. Kept apart from routes.ts because it
 * validates against the inventory (residences.ts), which link builders don't need.
 */
import type { DesignConfig } from "@/data/customizer";
import { isCutawayLevelId, isLevelId, isStudioRoomId, isTourSceneId, isTypologyId, type LevelId, type StudioRoomId } from "@/data/ids";
import { getTypology, getUnit, type TypologyFilter, type UnitStatus } from "@/data/residences";
import { decodeDesign } from "./design-code";
import type { ExploreState, InquiryIntent } from "./routes";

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

/* ------------------------------------------------------------------ */
/* /residences                                                         */
/* ------------------------------------------------------------------ */

/** Levels that hold homes. B2 (parking) and B1 (Wellness Club) are not residential. */
export type ResidentialLevelId = Extract<LevelId, "F1" | "F2" | "F3" | "F4" | "F5">;
export const RESIDENTIAL_LEVEL_IDS: readonly ResidentialLevelId[] = ["F1", "F2", "F3", "F4", "F5"];

const TYPOLOGY_FILTERS: readonly TypologyFilter[] = ["2bhk", "3bhk", "4bhk", "sky-villa"];
const UNIT_STATUSES: readonly UnitStatus[] = ["available", "reserved", "private-release", "sold"];

export interface ResidencesAddress {
  type: TypologyFilter | null;
  level: ResidentialLevelId | null;
  status: UnitStatus | null;
  /** Lower-case unit id, only when it exists in the inventory. */
  unit: string | null;
}

/** ?type= takes a filter (3bhk) or a typology id (riverfront-sanctuary); anything unknown is ignored. */
export function parseResidencesParams(params: URLSearchParams): ResidencesAddress {
  const rawType = params.get("type")?.toLowerCase() ?? null;
  const type = TYPOLOGY_FILTERS.find((f) => f === rawType) ?? (isTypologyId(rawType) ? getTypology(rawType).filter : null);
  const rawLevel = params.get("level")?.toUpperCase() ?? null;
  const level = RESIDENTIAL_LEVEL_IDS.find((l) => l === rawLevel) ?? null;
  const rawStatus = params.get("status")?.toLowerCase() ?? null;
  const status = UNIT_STATUSES.find((s) => s === rawStatus) ?? null;
  const unit = getUnit(params.get("unit") ?? "")?.id ?? null;
  return { type, level, status, unit };
}

/* ------------------------------------------------------------------ */
/* /inquire                                                            */
/* ------------------------------------------------------------------ */

const INTENTS: readonly InquiryIntent[] = ["on-site", "virtual", "price-sheet"];

export interface InquireAddress {
  intent: InquiryIntent | null;
  /** Decoded share code from ?design= (or the Studio's short ?d=). */
  design: DesignConfig | null;
  /** True when a design code was present but could not be read. */
  designInvalid: boolean;
  unit: string | null;
  /** True when ?unit= named a residence that does not exist. */
  unitInvalid: boolean;
}

export function parseInquireParams(params: URLSearchParams): InquireAddress {
  const rawIntent = params.get("intent")?.toLowerCase() ?? null;
  const code = params.get("design") ?? params.get("d");
  const design = decodeDesign(code);
  const rawUnit = params.get("unit");
  const unit = rawUnit ? (getUnit(rawUnit)?.id ?? null) : null;
  return {
    intent: INTENTS.find((i) => i === rawIntent) ?? null,
    design,
    designInvalid: !!code && !design,
    unit,
    unitInvalid: !!rawUnit && !unit,
  };
}
