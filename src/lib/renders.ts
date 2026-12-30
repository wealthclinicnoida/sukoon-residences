/**
 * Photoreal pre-rendered layer for /explore (and, later, /studio): a typed registry of
 * offline renders the agency drops into public/assets/renders/.
 *
 * Every slot ships with `src: undefined`. While a slot is empty its view runs on the
 * Live 3D model exactly as before. Once a file exists, set its `src` (for example
 * "/assets/renders/exterior-dawn-mist.webp") and /explore opens on that render by
 * default, with a hairline Render / Live 3D toggle beside the view tabs.
 *
 * The interactive regions below (floor polygons, room hotspots) are normalized to the
 * image: x and y run 0..1 from the top-left corner. The defaults were computed by
 * projecting the Live 3D model through the documented cameras, so a render shot from the
 * same camera lines up with them. A render framed differently needs its own regions:
 * open /explore?calibrate in development to read coordinates off the image.
 *
 * Kept apart from lib/assets.ts (photography slots) on purpose: these images carry
 * geometry contracts (camera, aspect, regions) that photography does not.
 */
import type { CutawayLevelId, LevelId, StudioRoomId } from "@/data/ids";
import type { TimeOfDay } from "@/data/customizer";
import type { ExteriorMoodId } from "@/data/tours";

export interface RenderImage {
  /** Public path, e.g. "/assets/renders/exterior-dawn-mist.webp". Undefined until the file is supplied. */
  src: string | undefined;
  /** Intrinsic pixel size of the supplied file. The frame's aspect ratio follows it. */
  width: number;
  height: number;
  alt: string;
}

/** Normalized image point: [x, y], 0..1 from the top-left corner. */
export type RenderPoint = readonly [number, number];

/* ------------------------------------------------------------------ */
/* Exterior: one camera, four light moods                              */
/* ------------------------------------------------------------------ */

export type ExteriorRenderKey = "dawnMist" | "highSun" | "goldenHour" | "twilight";

export const exteriorRenderKeyOf: Record<ExteriorMoodId, ExteriorRenderKey> = {
  "dawn-mist": "dawnMist",
  "high-sun": "highSun",
  "golden-hour": "goldenHour",
  twilight: "twilight",
};

/**
 * Exterior camera, shared by all four moods (identical framing, only the light changes):
 * 16:9, 2560×1440 .webp, vertical field of view 38°, aimed at the building centre
 * (x 0, y 11 m, z −3 m) from 92 m away on bearing 330° (north-north-west, the valley
 * side), 8° above the horizon. This is the Live 3D opening shot (`exteriorHomeShot`).
 */
export const EXTERIOR_RENDER_CAMERA = {
  aspect: "16:9",
  pixels: "2560×1440",
  verticalFovDeg: 38,
  target: [0, 11, -3],
  bearingDeg: 330,
  distanceM: 92,
  elevationDeg: 8,
} as const;

/**
 * Visible face of each level from the exterior camera (north and west faces plus any
 * exposed terrace or roof), normalized to the 16:9 frame. Neighbouring levels share edges.
 */
export const exteriorFloorRegions: Record<LevelId, readonly RenderPoint[]> = {
  F5: [[0.6172, 0.1772], [0.7147, 0.2083], [0.7134, 0.3139], [0.6278, 0.3206], [0.3097, 0.3161], [0.2884, 0.3139], [0.2866, 0.2028]],
  F4: [[0.7072, 0.315], [0.7184, 0.315], [0.7172, 0.3683], [0.6228, 0.395], [0.2809, 0.3739], [0.2778, 0.3728], [0.2766, 0.3261], [0.2766, 0.3161], [0.6278, 0.3217]],
  F3: [[0.7141, 0.3694], [0.7172, 0.3694], [0.7159, 0.4217], [0.6203, 0.4683], [0.2791, 0.4306], [0.2778, 0.3739], [0.6228, 0.3961]],
  F2: [[0.7147, 0.4228], [0.7159, 0.4228], [0.7153, 0.4739], [0.6184, 0.5406], [0.2803, 0.4872], [0.2797, 0.4728], [0.2791, 0.4317], [0.6203, 0.4694]],
  F1: [[0.7147, 0.475], [0.7134, 0.5272], [0.6178, 0.6117], [0.2847, 0.5439], [0.2816, 0.5428], [0.2809, 0.5317], [0.2803, 0.4883], [0.2859, 0.4883], [0.6184, 0.5417]],
  B1: [[0.6953, 0.5439], [0.6947, 0.5939], [0.5678, 0.7283], [0.2622, 0.6394], [0.2603, 0.5594], [0.2941, 0.5472], [0.6178, 0.6128]],
  B2: [[0.6941, 0.595], [0.6934, 0.6483], [0.6084, 0.755], [0.3234, 0.6706], [0.3216, 0.6694], [0.3209, 0.6606], [0.3216, 0.6572], [0.5678, 0.7294]],
};

/* ------------------------------------------------------------------ */
/* Cutaway: the Sky Villa show residence on a studio backdrop          */
/* ------------------------------------------------------------------ */

export type CutawayRenderKey = "lower" | "upper";

export const cutawayRenderKeyOf: Record<CutawayLevelId, CutawayRenderKey> = {
  "sky-villa-lower": "lower",
  "sky-villa-upper": "upper",
};

/**
 * Cutaway camera: 4:3, 2400×1800 .webp, vertical field of view 28°, aimed at the centre of
 * the cut floor (plan x 8.5 m, y 7 m, at that floor's level) from 46 m away on bearing 160°
 * (south-south-east), 50° above the horizon. The roof and the level above are removed;
 * the model stands on a soft slate-to-alabaster studio backdrop with about a tenth of the
 * frame clear on every side (the page feathers the outer band into its own backdrop).
 * Slightly wider than the Live 3D cutaway's opening shot, to leave room for that margin.
 */
export const CUTAWAY_RENDER_CAMERA = {
  aspect: "4:3",
  pixels: "2400×1800",
  verticalFovDeg: 28,
  bearingDeg: 160,
  distanceM: 46,
  elevationDeg: 50,
} as const;

export interface RoomHotspot {
  /** Plan room id (skyVillaLower / skyVillaUpper); each one is also its 360° scene id. */
  room: string;
  at: RenderPoint;
}

/** Room markers, normalized to the 4:3 frame (projected room centres, about a metre above the floor). */
export const cutawayRoomHotspots: Record<CutawayLevelId, readonly RoomHotspot[]> = {
  "sky-villa-lower": [
    { room: "living-pavilion", at: [0.3658, 0.4061] },
    { room: "dining-atelier", at: [0.5861, 0.457] },
    { room: "ridge-deck", at: [0.5579, 0.3217] },
  ],
  "sky-villa-upper": [
    { room: "master-sanctuary", at: [0.5858, 0.4628] },
    { room: "spa-bath", at: [0.7056, 0.6095] },
    { room: "meditation-alcove", at: [0.2351, 0.5754] },
  ],
};

/* ------------------------------------------------------------------ */
/* Registry                                                            */
/* ------------------------------------------------------------------ */

export interface StudioRoomRenders {
  /** Hero view of the room in its show-residence finishes. 16:9, 2560×1440 .webp. */
  base: RenderImage;
  /** Same camera, one file per Studio time of day. 16:9, 2560×1440 .webp each. */
  moods: Record<TimeOfDay, RenderImage>;
}

export interface RenderRegistry {
  exterior: Record<ExteriorRenderKey, RenderImage>;
  cutaway: Record<CutawayRenderKey, RenderImage>;
  /** Optional reference renders for /studio. Registered here; the live customizer does not show them yet. */
  studioRooms: Record<StudioRoomId, StudioRoomRenders>;
}

const exterior = (mood: string): RenderImage => ({
  src: undefined,
  width: 2560,
  height: 1440,
  alt: `Sukoon Residences from the valley side at ${mood}: seven terraced levels stepping down the Narendra Nagar ridge`,
});

const cutaway = (level: string): RenderImage => ({
  src: undefined,
  width: 2400,
  height: 1800,
  alt: `Cutaway of the Sky Villa show residence, ${level}, with its roof lifted away`,
});

const studio = (room: string, when: string): RenderImage => ({
  src: undefined,
  width: 2560,
  height: 1440,
  alt: `${room} in the Sky Villa show residence, ${when}`,
});

const studioRoom = (room: string): StudioRoomRenders => ({
  base: studio(room, "show finishes"),
  moods: { morning: studio(room, "morning"), afternoon: studio(room, "afternoon"), sunset: studio(room, "sunset"), night: studio(room, "night") },
});

export const renders: RenderRegistry = {
  exterior: {
    dawnMist: exterior("dawn, in valley mist"), // /assets/renders/exterior-dawn-mist.webp
    highSun: exterior("high sun"), // /assets/renders/exterior-high-sun.webp
    goldenHour: exterior("golden hour"), // /assets/renders/exterior-golden-hour.webp
    twilight: exterior("twilight"), // /assets/renders/exterior-twilight.webp
  },
  cutaway: {
    lower: cutaway("main level"), // /assets/renders/cutaway-sky-villa-lower.webp
    upper: cutaway("mezzanine loft"), // /assets/renders/cutaway-sky-villa-upper.webp
  },
  studioRooms: {
    "living-pavilion": studioRoom("The Living Pavilion"), // /assets/renders/studio-living-pavilion[-morning|-afternoon|-sunset|-night].webp
    "master-suite": studioRoom("The Master Sanctuary"), // /assets/renders/studio-master-suite[...].webp
    "dining-kitchen": studioRoom("The Dining & Culinary Atelier"), // /assets/renders/studio-dining-kitchen[...].webp
    "wellness-deck": studioRoom("The Wellness Deck"), // /assets/renders/studio-wellness-deck[...].webp
  },
};

/* ------------------------------------------------------------------ */
/* Availability                                                        */
/* ------------------------------------------------------------------ */

/** Renders that failed to load this session: their views fall back to Live 3D. */
const broken = new Set<string>();

export function markRenderBroken(image: RenderImage) {
  if (image.src) broken.add(image.src);
}

/** A slot is usable once its file is supplied and has not failed to load. */
export function isSupplied(image: RenderImage): image is RenderImage & { src: string } {
  return typeof image.src === "string" && image.src.length > 0 && !broken.has(image.src);
}

/**
 * The exterior render for a mood. A mood without its own file borrows the nearest
 * supplied one (`exact: false`) so the view never shows a gap; null when none is supplied.
 */
export function exteriorRenderFor(mood: ExteriorMoodId): { key: ExteriorRenderKey; image: RenderImage & { src: string }; exact: boolean } | null {
  const want = exteriorRenderKeyOf[mood];
  const own = renders.exterior[want];
  if (isSupplied(own)) return { key: want, image: own, exact: true };
  const order: ExteriorRenderKey[] = want === "twilight" || want === "goldenHour" ? ["goldenHour", "twilight", "dawnMist", "highSun"] : ["dawnMist", "highSun", "goldenHour", "twilight"];
  for (const key of order) {
    const image = renders.exterior[key];
    if (isSupplied(image)) return { key, image, exact: false };
  }
  return null;
}

export function cutawayRenderFor(level: CutawayLevelId): (RenderImage & { src: string }) | null {
  const image = renders.cutaway[cutawayRenderKeyOf[level]];
  return isSupplied(image) ? image : null;
}

export const hasExteriorRender = () => Object.values(renders.exterior).some(isSupplied);

/** Which views of /explore have a photoreal render to show. The 360° tour is always Live 3D. */
export function renderAvailableFor(view: { mode: "exterior" } | { mode: "cutaway"; level: CutawayLevelId } | { mode: "scene" }): boolean {
  if (view.mode === "exterior") return hasExteriorRender();
  if (view.mode === "cutaway") return cutawayRenderFor(view.level) !== null;
  return false;
}

/** Optional studio reference render: the time-of-day file when supplied, else the base, else null. */
export function studioRoomRender(room: StudioRoomId, time?: TimeOfDay): (RenderImage & { src: string }) | null {
  const set = renders.studioRooms[room];
  const timed = time ? set.moods[time] : undefined;
  if (timed && isSupplied(timed)) return timed;
  return isSupplied(set.base) ? set.base : null;
}
