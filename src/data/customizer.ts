/**
 * Decor Studio: rooms, options, curated themes, lighting and indicative pricing.
 *
 * Option `code`s are single characters used in share links (see lib/design-code.ts).
 * They must stay stable once links are in the wild: add new codes, never reuse old ones.
 *
 * Costs are INDICATIVE PLACEHOLDERS, expressed as the delta over the Sukoon Standard
 * specification, which is included in the base residence price.
 */
import { sqmToSqft } from "@/lib/format";
import { kelvinRange } from "@/lib/tokens";
import type { StudioRoomId, TourSceneId } from "./ids";
import type { MaterialPresetId } from "./materials";
import { skyVillaLower, skyVillaUpper, type PlanLevel } from "./residences";
import type { CameraShot, PlanRect } from "./types";

/* ------------------------------------------------------------------ */
/* Options                                                             */
/* ------------------------------------------------------------------ */

export type FlooringId = "travertine" | "oak" | "river-stone" | "terrazzo";
export type WallId = "limewash" | "clay" | "fluted-timber" | "sage-plaster";
export type CeilingId = "plaster" | "cedar-beams" | "recessed-cove";
export type SeatingId = "low-linen" | "curved-boucle" | "saddle-leather";
export type TableId = "monolithic-travertine" | "sculpted-walnut" | "travertine-brass";
export type RugId = "jute" | "wool-abstract" | "bare-stone";
export type AccentId = "accentChair" | "planter" | "art" | "curtains";
export type TimeOfDay = "morning" | "afternoon" | "sunset" | "night";
export type ThemeId = "japandi-teak" | "wabi-sabi-travertine" | "himalayan-obsidian" | "monsoon-mist";

export type CostBasis = "per-sqft-floor" | "per-sqft-wall" | "per-sqft-ceiling" | "flat";

export interface OptionDef<Id extends string> {
  id: Id;
  /** Stable single-character share-link code. */
  code: string;
  label: string;
  note: string;
  /** Material applied in the 3D room; null when the option removes the element. */
  material: MaterialPresetId | null;
  /** Geometry variant for the 3D room (sofa silhouette, ceiling form, table form). */
  form?: string;
  costInr: number;
  basis: CostBasis;
  swatch: string;
}

export const flooringOptions: OptionDef<FlooringId>[] = [
  { id: "river-stone", code: "r", label: "River Stone Matte", note: "Honed Kota stone, 600 × 600", material: "floor-river-stone", costInr: 0, basis: "per-sqft-floor", swatch: "#6E766F" },
  { id: "terrazzo", code: "z", label: "Terrazzo Alabaster", note: "Poured, hand-polished", material: "floor-terrazzo", costInr: 340, basis: "per-sqft-floor", swatch: "#ECE6DA" },
  { id: "oak", code: "o", label: "Wide-Plank European Oak", note: "240 mm planks, hard-wax oil", material: "floor-oak", costInr: 620, basis: "per-sqft-floor", swatch: "#B48C5F" },
  { id: "travertine", code: "t", label: "Italian Travertine", note: "Honed and filled, 1200 × 600", material: "floor-travertine", costInr: 880, basis: "per-sqft-floor", swatch: "#D8C9AF" },
];

export const wallOptions: OptionDef<WallId>[] = [
  { id: "limewash", code: "l", label: "Limewash Warm Chalk", note: "Mineral limewash, two coats", material: "wall-limewash", costInr: 0, basis: "per-sqft-wall", swatch: "#E7DFD0" },
  { id: "sage-plaster", code: "s", label: "Muted Sage Plaster", note: "Polished lime plaster", material: "wall-sage-plaster", costInr: 140, basis: "per-sqft-wall", swatch: "#A9B09C" },
  { id: "clay", code: "c", label: "Textured Clay", note: "Hand-trowelled clay render", material: "wall-clay", costInr: 190, basis: "per-sqft-wall", swatch: "#C2A68E" },
  { id: "fluted-timber", code: "f", label: "Fluted Timber Slats", note: "Smoked walnut, 45 mm flutes", material: "wall-fluted-timber", costInr: 980, basis: "per-sqft-wall", swatch: "#4F3B2D" },
];

export const ceilingOptions: OptionDef<CeilingId>[] = [
  { id: "plaster", code: "p", label: "Smooth Plaster", note: "Seamless skim finish", material: "ceiling-plaster", form: "flat", costInr: 0, basis: "per-sqft-ceiling", swatch: "#EFEAE0" },
  { id: "recessed-cove", code: "v", label: "Recessed Cove Lighting", note: "Perimeter cove, tunable white", material: "ceiling-plaster", form: "cove", costInr: 260, basis: "per-sqft-ceiling", swatch: "#F4E6CC" },
  { id: "cedar-beams", code: "b", label: "Exposed Cedar Beams", note: "Deodar cedar at 900 mm centres", material: "ceiling-cedar", form: "beams", costInr: 540, basis: "per-sqft-ceiling", swatch: "#8A5E3F" },
];

export const seatingOptions: OptionDef<SeatingId>[] = [
  { id: "low-linen", code: "n", label: "Low Modular Linen", note: "Oat linen, feather-wrapped", material: "fabric-linen", form: "low-modular", costInr: 0, basis: "flat", swatch: "#CFC3AD" },
  { id: "curved-boucle", code: "b", label: "Curved Bouclé", note: "Cream bouclé, sculpted back", material: "fabric-boucle", form: "curved", costInr: 3_80_000, basis: "flat", swatch: "#EEE7DA" },
  { id: "saddle-leather", code: "l", label: "Structured Saddle Leather", note: "Vegetable-tanned, cognac", material: "fabric-saddle-leather", form: "structured", costInr: 5_60_000, basis: "flat", swatch: "#8A5A3B" },
];

export const tableOptions: OptionDef<TableId>[] = [
  { id: "sculpted-walnut", code: "w", label: "Sculpted Walnut", note: "Solid walnut, oiled", material: "wood-walnut", form: "sculpted", costInr: 0, basis: "flat", swatch: "#5B4131" },
  { id: "monolithic-travertine", code: "m", label: "Monolithic Travertine", note: "Single block, honed", material: "stone-travertine-block", form: "monolith", costInr: 1_60_000, basis: "flat", swatch: "#D3C2A5" },
  { id: "travertine-brass", code: "x", label: "Travertine + Brass", note: "Travertine top, brass inlay", material: "stone-travertine-block", form: "inlay", costInr: 2_40_000, basis: "flat", swatch: "#B08D57" },
];

export const rugOptions: OptionDef<RugId>[] = [
  { id: "jute", code: "j", label: "Hand-Knotted Jute", note: "Natural jute, basket weave", material: "rug-jute", costInr: 0, basis: "flat", swatch: "#B39B73" },
  { id: "bare-stone", code: "s", label: "Bare Floor", note: "No rug; the floor finish shows", material: null, costInr: 0, basis: "flat", swatch: "#9A958B" },
  { id: "wool-abstract", code: "a", label: "Wool Abstract", note: "Hand-tufted wool, tonal", material: "rug-wool-abstract", costInr: 1_90_000, basis: "flat", swatch: "#DCD1BF" },
];

export interface AccentDef {
  id: AccentId;
  label: string;
  note: string;
  costInr: number;
  /** Bit position in the share-link accent mask. */
  bit: number;
}

export const accentOptions: AccentDef[] = [
  { id: "accentChair", label: "Accent Lounge Chair", note: "Low lounge chair in matching upholstery", costInr: 1_40_000, bit: 0 },
  { id: "planter", label: "Olive / Ficus Planter", note: "Indoor olive in a terracotta urn", costInr: 45_000, bit: 1 },
  { id: "art", label: "Sculptural Art", note: "Minimal stone sculpture on a plinth", costInr: 2_20_000, bit: 2 },
  { id: "curtains", label: "Sheer Linen Curtains", note: "Floor-to-ceiling ivory sheers", costInr: 90_000, bit: 3 },
];

/* ------------------------------------------------------------------ */
/* Lighting                                                            */
/* ------------------------------------------------------------------ */

export interface InteriorLighting {
  /** Compass bearing the sunlight comes from. */
  sunAzimuth: number;
  sunElevation: number;
  sunColor: string;
  sunIntensity: number;
  skyColor: string;
  ambientIntensity: number;
  /** 0–1 contribution of interior fittings (coves, pendants, lamps). */
  artificial: number;
  exposure: number;
}

export interface TimeOfDayDef {
  id: TimeOfDay;
  code: string;
  label: string;
  lighting: InteriorLighting;
}

export const timesOfDay: TimeOfDayDef[] = [
  { id: "morning", code: "m", label: "Morning", lighting: { sunAzimuth: 100, sunElevation: 18, sunColor: "#FFE2BF", sunIntensity: 2.2, skyColor: "#CFE0EA", ambientIntensity: 0.5, artificial: 0.15, exposure: 1 } },
  { id: "afternoon", code: "a", label: "Afternoon", lighting: { sunAzimuth: 200, sunElevation: 52, sunColor: "#FFF6E8", sunIntensity: 3, skyColor: "#DCE8F0", ambientIntensity: 0.65, artificial: 0.05, exposure: 1 } },
  { id: "sunset", code: "s", label: "Sunset", lighting: { sunAzimuth: 285, sunElevation: 6, sunColor: "#FFB070", sunIntensity: 2, skyColor: "#F2C7A0", ambientIntensity: 0.35, artificial: 0.45, exposure: 1.05 } },
  { id: "night", code: "n", label: "Night", lighting: { sunAzimuth: 300, sunElevation: -12, sunColor: "#6F86B8", sunIntensity: 0.15, skyColor: "#0D1B33", ambientIntensity: 0.12, artificial: 1, exposure: 1.1 } },
];

/** Named stops on the Kelvin slider. */
export const kelvinStops = [
  { kelvin: 2400, label: "Candlelight" },
  { kelvin: 3000, label: "Warm Gallery" },
  { kelvin: 4000, label: "Daylight Crisp" },
] as const;

/* ------------------------------------------------------------------ */
/* Design configuration                                                */
/* ------------------------------------------------------------------ */

export interface DesignConfig {
  room: StudioRoomId;
  /** Theme the config was last set from; null once any layer is changed by hand. */
  theme: ThemeId | null;
  flooring: FlooringId;
  wall: WallId;
  ceiling: CeilingId;
  seating: SeatingId;
  table: TableId;
  rug: RugId;
  accents: Record<AccentId, boolean>;
  timeOfDay: TimeOfDay;
  kelvin: number;
  /** Residence used for the base price; null uses the show residence (Sky Villa). */
  unitId: string | null;
}

export type DesignLayers = Omit<DesignConfig, "room" | "theme" | "unitId">;

/** The Sukoon Standard specification, included in every residence price. */
export const standardLayers: DesignLayers = {
  flooring: "river-stone",
  wall: "limewash",
  ceiling: "plaster",
  seating: "low-linen",
  table: "sculpted-walnut",
  rug: "jute",
  accents: { accentChair: false, planter: false, art: false, curtains: false },
  timeOfDay: "afternoon",
  kelvin: kelvinRange.default,
};

export const standardConfig: DesignConfig = { room: "living-pavilion", theme: null, ...standardLayers, unitId: null };

/* ------------------------------------------------------------------ */
/* Themes                                                              */
/* ------------------------------------------------------------------ */

export interface Theme {
  id: ThemeId;
  code: string;
  name: string;
  mood: string;
  description: string;
  swatches: string[];
  layers: DesignLayers;
}

export const themes: Theme[] = [
  {
    id: "japandi-teak",
    code: "J",
    name: "Japandi Teak",
    mood: "Warm, quiet, tactile",
    description: "Warm oak, cream bouclé and matte bronze under exposed cedar.",
    swatches: ["#B48C5F", "#EEE7DA", "#6F5A43", "#E7DFD0"],
    layers: {
      flooring: "oak",
      wall: "limewash",
      ceiling: "cedar-beams",
      seating: "curved-boucle",
      table: "sculpted-walnut",
      rug: "jute",
      accents: { accentChair: true, planter: true, art: false, curtains: true },
      timeOfDay: "afternoon",
      kelvin: 2700,
    },
  },
  {
    id: "wabi-sabi-travertine",
    code: "W",
    name: "Wabi-Sabi Travertine",
    mood: "Earthen, imperfect, calm",
    description: "Honed travertine, hand-trowelled clay and raw terracotta accents.",
    swatches: ["#D8C9AF", "#C2A68E", "#B07B5B", "#CFC3AD"],
    layers: {
      flooring: "travertine",
      wall: "clay",
      ceiling: "plaster",
      seating: "low-linen",
      table: "monolithic-travertine",
      rug: "wool-abstract",
      accents: { accentChair: false, planter: true, art: true, curtains: true },
      timeOfDay: "morning",
      kelvin: 2900,
    },
  },
  {
    id: "himalayan-obsidian",
    code: "H",
    name: "Himalayan Obsidian",
    mood: "Nocturnal, enveloping, amber",
    description: "Smoked walnut flutes, dark river stone, saddle leather and a soft amber cove.",
    swatches: ["#4F3B2D", "#6E766F", "#8A5A3B", "#F4C98A"],
    layers: {
      flooring: "river-stone",
      wall: "fluted-timber",
      ceiling: "recessed-cove",
      seating: "saddle-leather",
      table: "travertine-brass",
      rug: "wool-abstract",
      accents: { accentChair: true, planter: false, art: true, curtains: false },
      timeOfDay: "night",
      kelvin: 2400,
    },
  },
  {
    id: "monsoon-mist",
    code: "M",
    name: "Monsoon Mist",
    mood: "Pale, airy, rain-washed",
    description: "Alabaster terrazzo, sage plaster and sheer ivory drapes in cool daylight.",
    swatches: ["#ECE6DA", "#A9B09C", "#D4C2A3", "#F4F1EA"],
    layers: {
      flooring: "terrazzo",
      wall: "sage-plaster",
      ceiling: "plaster",
      seating: "low-linen",
      table: "monolithic-travertine",
      rug: "bare-stone",
      accents: { accentChair: false, planter: true, art: false, curtains: true },
      timeOfDay: "afternoon",
      kelvin: 3400,
    },
  },
];

export function getTheme(id: ThemeId): Theme {
  const theme = themes.find((t) => t.id === id);
  if (!theme) throw new Error(`Unknown theme: ${id}`);
  return theme;
}

/* ------------------------------------------------------------------ */
/* Studio rooms                                                        */
/* ------------------------------------------------------------------ */

export type CameraPresetId = "hero" | "close-up" | "overhead" | "window";

export const cameraPresetLabels: Record<CameraPresetId, string> = {
  hero: "Hero Angle",
  "close-up": "Material Close-Up",
  overhead: "Overhead Plan",
  window: "Window View",
};

export interface StudioRoom {
  id: StudioRoomId;
  code: string;
  name: string;
  description: string;
  /** Tour scene whose geometry the studio room is built from. */
  scene: TourSceneId;
  /** Room rectangle in the show residence's plan space. */
  rect: PlanRect;
  ceilingHeightM: number;
  floorAreaSqft: number;
  wallAreaSqft: number;
  ceilingAreaSqft: number;
  /** What the shared furniture slots are called in this room. */
  slotLabels: { seating: string; table: string; rug: string };
  cameras: Record<CameraPresetId, CameraShot>;
}

function planRect(plan: PlanLevel, roomId: string): PlanRect {
  const r = plan.rooms.find((x) => x.id === roomId);
  if (!r) throw new Error(`Missing room ${roomId}`);
  return r.rect;
}

/** Camera presets derived from the room rectangle. World coords: (x, height, y). Glazing faces north (y = rect.y). */
function camerasFor(r: PlanRect, ceiling: number): Record<CameraPresetId, CameraShot> {
  const cx = r.x + r.w / 2;
  const cy = r.y + r.d / 2;
  return {
    hero: { position: [r.x + r.w * 0.88, 1.7, r.y + r.d * 0.92], target: [r.x + r.w * 0.35, 1.0, r.y + r.d * 0.35] },
    "close-up": { position: [cx + r.w * 0.18, 1.05, cy + r.d * 0.22], target: [cx, 0.45, cy] },
    overhead: { position: [cx, Math.max(ceiling - 0.25, 2.8), cy + 0.01], target: [cx, 0, cy] },
    window: { position: [cx, 1.5, r.y + r.d * 0.78], target: [cx, 1.4, r.y] },
  };
}

function studioRoom(
  seed: Omit<StudioRoom, "rect" | "floorAreaSqft" | "wallAreaSqft" | "ceilingAreaSqft" | "cameras">,
  plan: PlanLevel,
  roomId: string,
  /** Share of wall area that is glazing (not finished). */
  glazing: number,
): StudioRoom {
  const rect = planRect(plan, roomId);
  const floorSqm = rect.w * rect.d;
  const wallSqm = 2 * (rect.w + rect.d) * seed.ceilingHeightM * (1 - glazing);
  return {
    ...seed,
    rect,
    floorAreaSqft: Math.round(sqmToSqft(floorSqm)),
    wallAreaSqft: Math.round(sqmToSqft(wallSqm)),
    ceilingAreaSqft: Math.round(sqmToSqft(floorSqm)),
    cameras: camerasFor(rect, seed.ceilingHeightM),
  };
}

export const studioRooms: StudioRoom[] = [
  studioRoom(
    {
      id: "living-pavilion",
      code: "L",
      name: "Living Pavilion",
      description: "The double-height living room of the Sky Villa show residence.",
      scene: "living-pavilion",
      ceilingHeightM: 6.2,
      slotLabels: { seating: "Sofa", table: "Centre Table", rug: "Rug" },
    },
    skyVillaLower,
    "living-pavilion",
    0.35,
  ),
  studioRoom(
    {
      id: "master-suite",
      code: "M",
      name: "Master Suite",
      description: "The master sanctuary suite, upper level.",
      scene: "master-sanctuary",
      ceilingHeightM: 3.2,
      slotLabels: { seating: "Bed & Bench Upholstery", table: "Bedside Tables", rug: "Rug" },
    },
    skyVillaUpper,
    "master-sanctuary",
    0.25,
  ),
  studioRoom(
    {
      id: "dining-kitchen",
      code: "D",
      name: "Dining & Kitchen",
      description: "The dining room and culinary atelier.",
      scene: "dining-atelier",
      ceilingHeightM: 3.2,
      slotLabels: { seating: "Dining Chairs", table: "Dining Table", rug: "Rug" },
    },
    skyVillaLower,
    "dining-atelier",
    0.2,
  ),
  studioRoom(
    {
      id: "wellness-deck",
      code: "W",
      name: "Wellness Deck",
      description: "The meditation alcove, opening towards the ridge.",
      scene: "meditation-alcove",
      ceilingHeightM: 3.0,
      slotLabels: { seating: "Daybed", table: "Tea Table", rug: "Floor Mat" },
    },
    skyVillaUpper,
    "meditation-alcove",
    0.2,
  ),
];

export function getStudioRoom(id: StudioRoomId): StudioRoom {
  const room = studioRooms.find((r) => r.id === id);
  if (!room) throw new Error(`Unknown studio room: ${id}`);
  return room;
}

/* ------------------------------------------------------------------ */
/* Pricing                                                             */
/* ------------------------------------------------------------------ */

export type LayerKey = "flooring" | "wall" | "ceiling" | "seating" | "table" | "rug";

export const layerOptions: { readonly [K in LayerKey]: readonly OptionDef<DesignConfig[K]>[] } = {
  flooring: flooringOptions,
  wall: wallOptions,
  ceiling: ceilingOptions,
  seating: seatingOptions,
  table: tableOptions,
  rug: rugOptions,
};

export const layerLabels: Record<LayerKey, string> = {
  flooring: "Flooring",
  wall: "Wall Finish",
  ceiling: "Ceiling",
  seating: "Seating",
  table: "Table",
  rug: "Rug",
};

export function getOption<K extends LayerKey>(layer: K, id: DesignConfig[K]): OptionDef<DesignConfig[K]> {
  const list: readonly OptionDef<DesignConfig[K]>[] = layerOptions[layer];
  const option = list.find((o) => o.id === id);
  if (!option) throw new Error(`Unknown ${layer} option: ${String(id)}`);
  return option;
}

export interface LineItem {
  key: LayerKey | AccentId;
  layer: string;
  selection: string;
  /** Quantity basis, e.g. "637 sq.ft." or "1 item". */
  quantity: string;
  /** Delta over the Sukoon Standard, INR. */
  deltaInr: number;
}

function basisArea(room: StudioRoom, basis: CostBasis): number {
  switch (basis) {
    case "per-sqft-floor":
      return room.floorAreaSqft;
    case "per-sqft-wall":
      return room.wallAreaSqft;
    case "per-sqft-ceiling":
      return room.ceilingAreaSqft;
    case "flat":
      return 1;
  }
}

/** Line-by-line upgrade schedule for the room in `config`, against the Sukoon Standard. */
export function lineItems(config: DesignConfig): LineItem[] {
  const room = getStudioRoom(config.room);
  const layers: LayerKey[] = ["flooring", "wall", "ceiling", "seating", "table", "rug"];
  const items: LineItem[] = layers.map((layer) => {
    const chosen = getOption(layer, config[layer]);
    const standard = getOption(layer, standardLayers[layer]);
    const qty = basisArea(room, chosen.basis);
    const label = layer === "seating" || layer === "table" || layer === "rug" ? room.slotLabels[layer] : layerLabels[layer];
    return {
      key: layer,
      layer: label,
      selection: chosen.label,
      quantity: chosen.basis === "flat" ? "1 item" : `${qty} sq.ft.`,
      deltaInr: (chosen.costInr - standard.costInr) * qty,
    };
  });
  for (const accent of accentOptions) {
    if (!config.accents[accent.id]) continue;
    items.push({ key: accent.id, layer: "Accent", selection: accent.label, quantity: "1 item", deltaInr: accent.costInr });
  }
  return items;
}

export function upgradeTotal(config: DesignConfig): number {
  return lineItems(config).reduce((sum, item) => sum + item.deltaInr, 0);
}

export const pricingNote = {
  placeholder: true,
  note: "Indicative Upgrade Estimate over the Sukoon Standard specification. Final costs follow the client's vendor schedule.",
} as const;
