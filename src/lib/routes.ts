/**
 * Typed link builders for the deep-linkable routes (typedRoutes is on, so every
 * <Link href> and router.push is checked against the real route tree).
 *
 * /explore                          exterior (Mode A)
 * /explore?level=F3                 floor plate for a level (Aaroha flow)
 * /explore?unit=302                 unit card + dimensioned plan
 * /explore?cutaway=sky-villa-upper  isometric show-residence cutaway (Rehan flow)
 * /explore?scene=living-pavilion    360° room (Mode B)
 * /studio?room=master-suite&d=…     Decor Studio, optionally restoring a shared design
 * /residences?type=3bhk&unit=302    residence ledger: filters and a selected residence
 * /inquire?intent=virtual&design=…&unit=…  concierge form with attachments (?d= is read too)
 *
 * URL parsing lives in route-params.ts so these builders stay free of data imports
 * and cheap to use in client components.
 */
import type { Route } from "next";
import type { CutawayLevelId, LevelId, StudioRoomId, TourSceneId } from "@/data/ids";

type Params = Record<string, string | undefined>;

function withQuery(path: string, params: Params): Route {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
  const s = q.toString();
  return (s ? `${path}?${s}` : path) as Route;
}

export type ExploreState =
  | { view: "exterior" }
  | { view: "level"; level: LevelId }
  | { view: "unit"; unitId: string }
  | { view: "cutaway"; level: CutawayLevelId }
  | { view: "scene"; scene: TourSceneId };

export function exploreHref(state: ExploreState = { view: "exterior" }): Route {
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

export function studioHref(opts: { room?: StudioRoomId; design?: string } = {}): Route {
  return withQuery("/studio", { room: opts.room, d: opts.design });
}

/** /residences?type=3bhk&level=F3&status=available&unit=302 (every part optional). */
export function residencesHref(opts: { unit?: string; filter?: string; level?: string; status?: string } = {}): Route {
  return withQuery("/residences", { type: opts.filter, level: opts.level, status: opts.status, unit: opts.unit });
}

export type InquiryIntent = "virtual" | "on-site" | "price-sheet";

export function inquireHref(opts: { design?: string; unit?: string; intent?: InquiryIntent } = {}): Route {
  return withQuery("/inquire", { design: opts.design, unit: opts.unit, intent: opts.intent });
}

/** Primary navigation, in header order. */
export const primaryNav = [
  { href: "/residences", label: "Residences" },
  { href: "/explore", label: "360° Tour" },
  { href: "/studio", label: "Decor Studio" },
  { href: "/wellness", label: "Wellness" },
  { href: "/location", label: "Location" },
] as const satisfies readonly { href: Route; label: string }[];

/** Routes whose top edge is a full-bleed hero; the header starts transparent over them. */
export const overlayHeaderRoutes: ReadonlySet<string> = new Set(["/"]);

/** Full-viewport app routes: no footer, page scroll locked while the 3D canvas owns input. */
export const appRoutes: ReadonlySet<string> = new Set(["/explore", "/studio"]);
