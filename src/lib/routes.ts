/**
 * Typed links and URL parsing for the deep-linkable routes.
 *
 * /explore                          exterior (Mode A)
 * /explore?level=L4                 floor plate for a level (Aaroha flow)
 * /explore?unit=402                 unit card + dimensioned plan
 * /explore?cutaway=sky-villa-upper  isometric show-residence cutaway (Rehan flow)
 * /explore?scene=living-pavilion    360° room (Mode B)
 * /studio?room=master-suite&d=…     Decor Studio, optionally restoring a shared design
 * /residences?unit=402              residence ledger with a unit selected
 * /inquire?design=…&unit=…          concierge form with attachments
 */
import {
  isCutawayLevelId,
  isLevelId,
  isStudioRoomId,
  isTourSceneId,
  type CutawayLevelId,
  type LevelId,
  type StudioRoomId,
  type TourSceneId,
} from "@/data/ids";
import { getUnit } from "@/data/residences";

type Params = Record<string, string | undefined>;

function withQuery(path: string, params: Params): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}

export type ExploreState =
  | { view: "exterior" }
  | { view: "level"; level: LevelId }
  | { view: "unit"; unitId: string }
  | { view: "cutaway"; level: CutawayLevelId }
  | { view: "scene"; scene: TourSceneId };

export function exploreHref(state: ExploreState = { view: "exterior" }): string {
  switch (state.view) {
    case "exterior":
      return "/explore";
    case "level":
      return withQuery("/explore", { level: state.level });
    case "unit":
      return withQuery("/explore", { unit: state.unitId });
    case "cutaway":
      return withQuery("/explore", { cutaway: state.level });
    case "scene":
      return withQuery("/explore", { scene: state.scene });
  }
}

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

export function studioHref(opts: { room?: StudioRoomId; design?: string } = {}): string {
  return withQuery("/studio", { room: opts.room, d: opts.design });
}

export function parseStudioRoom(value: string | null | undefined): StudioRoomId | null {
  return isStudioRoomId(value) ? value : null;
}

export function residencesHref(opts: { unit?: string; filter?: string } = {}): string {
  return withQuery("/residences", { unit: opts.unit, type: opts.filter });
}

export function inquireHref(opts: { design?: string; unit?: string; intent?: "virtual" | "on-site" | "price-sheet" } = {}): string {
  return withQuery("/inquire", { design: opts.design, unit: opts.unit, intent: opts.intent });
}

/** Primary navigation, in header order. */
export const primaryNav = [
  { href: "/residences", label: "Residences" },
  { href: "/explore", label: "360° Tour" },
  { href: "/studio", label: "Decor Studio" },
  { href: "/wellness", label: "Wellness" },
  { href: "/location", label: "Location" },
] as const;
