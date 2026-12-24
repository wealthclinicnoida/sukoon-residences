/**
 * Typologies, plans, the building's levels and demo inventory.
 *
 * Supports the Aaroha-style flow: exterior → level list (live availability) →
 * floor plate → unit card → dimensioned plan → "Enter 360° Tour".
 *
 * Plans are drawn in PLAN SPACE (see ./types). Room rectangles tile each plan
 * exactly, and carpet areas are computed from them, so the dimensioned plan and the
 * quoted area can never disagree.
 *
 * ALL areas, prices, statuses and levels are DEMO PLACEHOLDERS awaiting the client's
 * approved drawings and price sheet. Building configuration: 2B+5F (see `building`).
 */
import type { AssetSlotId } from "@/lib/assets";
import { sqmToSqft } from "@/lib/format";
import type { LevelId, StudioRoomId, TourSceneId, TypologyId, ZoneId } from "./ids";
import { rectArea, type PlanPoint, type PlanRect } from "./types";

/* ------------------------------------------------------------------ */
/* Plans                                                               */
/* ------------------------------------------------------------------ */

export type RoomKind =
  | "living"
  | "dining"
  | "kitchen"
  | "bedroom"
  | "bath"
  | "wardrobe"
  | "utility"
  | "foyer"
  | "study"
  | "wellness"
  | "stair"
  | "deck"
  | "service"
  | "void";

/** Kinds excluded from carpet area (outdoor, shafts, double-height voids). */
const NON_CARPET: ReadonlySet<RoomKind> = new Set(["deck", "service", "void"]);

export interface PlanRoom {
  id: string;
  label: string;
  kind: RoomKind;
  rect: PlanRect;
  /** Representative 360° scene for this room (tours show the Sky Villa show residence). */
  tourScene?: TourSceneId;
  /** Studio room that customises this space. */
  studioRoom?: StudioRoomId;
}

export interface PlanLevel {
  id: string;
  label: string;
  /** Plan extent, metres. Deck edge is the top (y = 0) of every plan. */
  width: number;
  depth: number;
  rooms: PlanRoom[];
}

const room = (
  id: string,
  label: string,
  kind: RoomKind,
  x: number,
  y: number,
  w: number,
  d: number,
  links: { tour?: TourSceneId; studio?: StudioRoomId } = {},
): PlanRoom => ({ id, label, kind, rect: { x, y, w, d }, tourScene: links.tour, studioRoom: links.studio });

const LIVING = { tour: "living-pavilion", studio: "living-pavilion" } as const;
const DINING = { tour: "dining-atelier", studio: "dining-kitchen" } as const;
const MASTER = { tour: "master-sanctuary", studio: "master-suite" } as const;
const SPA = { tour: "spa-bath", studio: "master-suite" } as const;
const DECK = { tour: "ridge-deck", studio: "wellness-deck" } as const;
const ALCOVE = { tour: "meditation-alcove", studio: "wellness-deck" } as const;

const forestSuitePlan: PlanLevel = {
  id: "forest-suite",
  label: "Residence",
  width: 11.4,
  depth: 10.2,
  rooms: [
    room("deck", "Forest Deck", "deck", 0, 0, 11.4, 1.8, DECK),
    room("living", "Living & Dining", "living", 0, 1.8, 6.4, 4.6, LIVING),
    room("kitchen", "Kitchen", "kitchen", 6.4, 1.8, 3.0, 3.0, DINING),
    room("utility", "Utility", "utility", 9.4, 1.8, 2.0, 3.0),
    room("foyer", "Foyer", "foyer", 6.4, 4.8, 5.0, 1.6),
    room("master", "Master Bedroom", "bedroom", 0, 6.4, 4.2, 3.8, MASTER),
    room("master-bath", "Master Bath", "bath", 4.2, 6.4, 2.2, 2.0, SPA),
    room("wardrobe", "Wardrobe", "wardrobe", 4.2, 8.4, 2.2, 1.8),
    room("bed-2", "Bedroom 2", "bedroom", 6.4, 6.4, 3.2, 3.8),
    room("bath-2", "Bath 2", "bath", 9.6, 6.4, 1.8, 2.4),
    room("powder", "Powder", "bath", 9.6, 8.8, 1.8, 1.4),
  ],
};

const riverfrontPlan: PlanLevel = {
  id: "riverfront-sanctuary",
  label: "Residence",
  width: 14.0,
  depth: 11.6,
  rooms: [
    room("deck", "Riverfront Deck", "deck", 0, 0, 14.0, 2.0, DECK),
    room("living", "Living & Dining", "living", 0, 2.0, 7.4, 4.8, LIVING),
    room("kitchen", "Kitchen", "kitchen", 7.4, 2.0, 3.2, 3.2, DINING),
    room("utility", "Utility", "utility", 10.6, 2.0, 1.8, 3.2),
    room("powder", "Powder", "bath", 12.4, 2.0, 1.6, 1.6),
    room("store", "Store", "utility", 12.4, 3.6, 1.6, 1.6),
    room("foyer", "Foyer", "foyer", 7.4, 5.2, 6.6, 1.6),
    room("master", "Master Bedroom", "bedroom", 0, 6.8, 4.4, 4.8, MASTER),
    room("master-bath", "Master Bath", "bath", 4.4, 6.8, 2.4, 2.4, SPA),
    room("wardrobe", "Walk-in Wardrobe", "wardrobe", 4.4, 9.2, 2.4, 2.4),
    room("bed-2", "Bedroom 2", "bedroom", 6.8, 6.8, 3.6, 3.4),
    room("bath-2", "Bath 2", "bath", 6.8, 10.2, 3.6, 1.4),
    room("bed-3", "Bedroom 3", "bedroom", 10.4, 6.8, 3.6, 3.4),
    room("bath-3", "Bath 3", "bath", 10.4, 10.2, 3.6, 1.4),
  ],
};

const ridgePlan: PlanLevel = {
  id: "ridge-residence",
  label: "Residence",
  width: 16.4,
  depth: 12.8,
  rooms: [
    room("deck", "Ridge Deck", "deck", 0, 0, 16.4, 2.2, DECK),
    room("living", "Living", "living", 0, 2.2, 6.0, 5.2, LIVING),
    room("dining", "Dining", "dining", 6.0, 2.2, 3.6, 5.2, DINING),
    room("kitchen", "Kitchen", "kitchen", 9.6, 2.2, 3.4, 3.4, DINING),
    room("utility", "Utility", "utility", 13.0, 2.2, 1.8, 3.4),
    room("powder", "Powder", "bath", 14.8, 2.2, 1.6, 1.7),
    room("store", "Store", "utility", 14.8, 3.9, 1.6, 1.7),
    room("foyer", "Foyer", "foyer", 9.6, 5.6, 6.8, 1.8),
    room("master", "Master Bedroom", "bedroom", 0, 7.4, 4.6, 5.4, MASTER),
    room("master-bath", "Master Bath", "bath", 4.6, 7.4, 2.6, 2.6, SPA),
    room("wardrobe", "Walk-in Wardrobe", "wardrobe", 4.6, 10.0, 2.6, 2.8),
    room("bed-2", "Bedroom 2", "bedroom", 7.2, 7.4, 3.4, 3.8),
    room("bath-2", "Bath 2", "bath", 7.2, 11.2, 3.4, 1.6),
    room("bed-3", "Bedroom 3", "bedroom", 10.6, 7.4, 3.2, 3.8),
    room("bath-3", "Bath 3", "bath", 10.6, 11.2, 3.2, 1.6),
    room("study", "Study / Bedroom 4", "study", 13.8, 7.4, 2.6, 5.4, ALCOVE),
  ],
};

/**
 * The Sky Villa Penthouse is also the show residence every 360° tour scene sits in.
 *
 * ASSUMPTION (Phase 4.5, pending the architect's sections): the building is 2B+5F, so the
 * penthouse is not a two-floor duplex. Each F5 Sky Villa is a Main Level plus a Private
 * Mezzanine Loft held inside the tall F5 roof volume (≈ 6.8 m floor-to-roof). The loft sits
 * 3.4 m above the main floor and overlooks the double-height living pavilion. The plan ids
 * "sky-villa-lower" / "sky-villa-upper" are kept because they appear in shared URLs
 * (`/explore?cutaway=sky-villa-lower`).
 */
export const skyVillaLower: PlanLevel = {
  id: "sky-villa-lower",
  label: "Main Level",
  width: 17.0,
  depth: 14.0,
  rooms: [
    room("ridge-deck", "Ridge Deck", "deck", 0, 0, 17.0, 3.0, DECK),
    room("living-pavilion", "Living Pavilion", "living", 0, 3.0, 8.0, 7.4, LIVING),
    room("dining-atelier", "Dining & Culinary Atelier", "dining", 8.0, 3.0, 5.6, 5.4, DINING),
    room("scullery", "Scullery", "kitchen", 13.6, 3.0, 3.4, 2.8),
    room("powder", "Powder", "bath", 13.6, 5.8, 3.4, 2.6),
    room("stair", "Stair Hall", "stair", 8.0, 8.4, 4.0, 5.6),
    room("foyer", "Foyer", "foyer", 12.0, 8.4, 5.0, 2.6),
    room("lift", "Lift & Service", "service", 12.0, 11.0, 5.0, 3.0),
    room("guest-suite", "Guest Suite", "bedroom", 0, 10.4, 5.0, 3.6),
    room("guest-bath", "Guest Bath", "bath", 5.0, 10.4, 3.0, 3.6),
  ],
};

export const skyVillaUpper: PlanLevel = {
  id: "sky-villa-upper",
  label: "Private Mezzanine Loft",
  width: 17.0,
  depth: 14.0,
  rooms: [
    room("sunrise-terrace", "Sunrise Terrace", "deck", 0, 0, 17.0, 3.0),
    room("void", "Open to Living Pavilion", "void", 0, 3.0, 8.0, 7.4),
    room("master-sanctuary", "Master Sanctuary Suite", "bedroom", 8.0, 3.0, 5.6, 5.4, MASTER),
    room("dressing", "Dressing Room", "wardrobe", 13.6, 3.0, 3.4, 3.0),
    room("spa-bath", "Spa Bathroom", "bath", 13.6, 6.0, 3.4, 5.0, SPA),
    room("stair", "Stair Hall", "stair", 8.0, 8.4, 4.0, 5.6),
    room("landing", "Gallery Landing", "foyer", 12.0, 8.4, 1.6, 2.6),
    room("lift", "Lift & Service", "service", 12.0, 11.0, 5.0, 3.0),
    room("meditation-alcove", "Meditation Alcove", "wellness", 0, 10.4, 4.4, 3.6, ALCOVE),
    room("reading-loft", "Reading Loft", "study", 4.4, 10.4, 3.6, 3.6),
  ],
};

/* ------------------------------------------------------------------ */
/* Typologies                                                          */
/* ------------------------------------------------------------------ */

export type TypologyFilter = "2bhk" | "3bhk" | "4bhk" | "sky-villa";

export interface Typology {
  id: TypologyId;
  name: string;
  /** "2 BHK", "Sky Villa". */
  bhkLabel: string;
  filter: TypologyFilter;
  tagline: string;
  description: string;
  bedrooms: number;
  /** Full bathrooms; a powder room is listed separately. */
  bathrooms: number;
  powderRoom: boolean;
  decks: number;
  ceilingHeightM: number;
  plans: PlanLevel[];
  /** Computed from the plan rectangles. */
  carpetSqft: number;
  /** Computed from deck rectangles. */
  deckSqft: number;
  /** Carpet × loading factor. Indicative. */
  superBuiltUpSqft: number;
  /** Indicative starting price before floor and view premiums. */
  basePriceInr: number;
  /** First scene for "Enter 360° Tour". */
  tourEntry: TourSceneId;
  studioRoom: StudioRoomId;
  previewPlate: AssetSlotId;
  highlights: string[];
}

const LOADING_FACTOR = 1.35;

const roundTo = (n: number, step: number) => Math.round(n / step) * step;

function areaSqft(plans: PlanLevel[], include: (kind: RoomKind) => boolean): number {
  const sqm = plans.flatMap((p) => p.rooms).filter((r) => include(r.kind)).reduce((sum, r) => sum + rectArea(r.rect), 0);
  return roundTo(sqmToSqft(sqm), 5);
}

type TypologySeed = Omit<Typology, "carpetSqft" | "deckSqft" | "superBuiltUpSqft">;

function typology(seed: TypologySeed): Typology {
  const carpetSqft = areaSqft(seed.plans, (k) => !NON_CARPET.has(k));
  return {
    ...seed,
    carpetSqft,
    deckSqft: areaSqft(seed.plans, (k) => k === "deck"),
    superBuiltUpSqft: roundTo(carpetSqft * LOADING_FACTOR, 5),
  };
}

export const typologies: Typology[] = [
  typology({
    id: "forest-suite",
    name: "Forest Suite",
    bhkLabel: "2 BHK",
    filter: "2bhk",
    tagline: "A canopy-level retreat that opens to the hillside forest.",
    description: "Two bedrooms arranged around a single generous living room, with a full-width deck facing the pine and oak canopy of the slope.",
    bedrooms: 2,
    bathrooms: 2,
    powderRoom: true,
    decks: 1,
    ceilingHeightM: 3.2,
    plans: [forestSuitePlan],
    basePriceInr: 1_48_00_000,
    tourEntry: "living-pavilion",
    studioRoom: "living-pavilion",
    previewPlate: "typology-forest-suite",
    highlights: ["Full-width forest deck", "Cross-ventilated plan", "Lime-plaster walls"],
  }),
  typology({
    id: "riverfront-sanctuary",
    name: "Riverfront Sanctuary",
    bhkLabel: "3 BHK",
    filter: "3bhk",
    tagline: "Three bedrooms oriented to the Ganga valley.",
    description: "Living, dining and the master suite share an unbroken river-facing edge; the bedrooms sit behind a quiet foyer.",
    bedrooms: 3,
    bathrooms: 3,
    powderRoom: true,
    decks: 1,
    ceilingHeightM: 3.2,
    plans: [riverfrontPlan],
    basePriceInr: 2_12_00_000,
    tourEntry: "living-pavilion",
    studioRoom: "living-pavilion",
    previewPlate: "typology-riverfront-sanctuary",
    highlights: ["Ganga valley aspect", "Walk-in wardrobe", "Two-metre deck"],
  }),
  typology({
    id: "ridge-residence",
    name: "Ridge Residence",
    bhkLabel: "4 BHK",
    filter: "4bhk",
    tagline: "A corner residence holding the Shivalik ridge in view.",
    description: "Separate living and dining rooms, a study that doubles as a fourth bedroom, and the deepest deck in the building.",
    bedrooms: 4,
    bathrooms: 3,
    powderRoom: true,
    decks: 1,
    ceilingHeightM: 3.3,
    plans: [ridgePlan],
    basePriceInr: 2_86_00_000,
    tourEntry: "living-pavilion",
    studioRoom: "living-pavilion",
    previewPlate: "typology-ridge-residence",
    highlights: ["Corner aspect", "Study / fourth bedroom", "2.2 m ridge deck"],
  }),
  typology({
    id: "sky-villa",
    name: "Sky Villa Penthouse",
    bhkLabel: "Sky Villa",
    filter: "sky-villa",
    tagline: "The Floor 05 penthouse, with a private mezzanine loft above a double-height pavilion.",
    description: "The show residence. On the main level, a double-height living pavilion, a culinary atelier and a wrap-around valley deck; on the private mezzanine loft within the penthouse roof volume, the master sanctuary, spa bath and meditation alcove.",
    bedrooms: 2,
    bathrooms: 2,
    powderRoom: true,
    decks: 2,
    ceilingHeightM: 6.2,
    plans: [skyVillaLower, skyVillaUpper],
    basePriceInr: 6_45_00_000,
    tourEntry: "living-pavilion",
    studioRoom: "living-pavilion",
    previewPlate: "typology-sky-villa",
    highlights: ["Double-height living pavilion", "Wrap-around valley decks", "Private mezzanine loft"],
  }),
];

const typologyIndex = new Map(typologies.map((t) => [t.id, t]));

export function getTypology(id: TypologyId): Typology {
  const t = typologyIndex.get(id);
  if (!t) throw new Error(`Unknown typology: ${id}`);
  return t;
}

/* ------------------------------------------------------------------ */
/* Building and levels                                                 */
/* ------------------------------------------------------------------ */

export type LevelUse = "basement" | "wellness" | "residential" | "sky-villa";

export interface BuildingLevel {
  id: LevelId;
  /** −2, −1 for basements; 1–5 for floors. Unit numbers use it (F3 → 301). */
  index: number;
  /** Short name, e.g. "Floor 03", "Basement 02". */
  label: string;
  /** What the level holds, one line. */
  summary: string;
  use: LevelUse;
  /** Exterior isolation group. */
  zone: Exclude<ZoneId, "all">;
  /** Finished floor level above the B2 slab, metres. Indicative. */
  elevationM: number;
  floorToFloorM: number;
}

/**
 * 2B+5F hillside section (indicative, pending the architect's sections):
 * B2 is buried on the uphill side; B1 daylights onto the valley and carries the arrival lobby
 * and the Wellness & Spa Club with its cantilevered hydrotherapy terrace; F1–F4 hold four homes
 * each with deep view decks; F5 holds two Sky Villa Penthouses, each with a mezzanine loft
 * inside the tall roof volume.
 */
export const building = {
  id: "sukoon",
  name: "Sukoon",
  /** Residential floor-plate footprint, metres (plan space). */
  plate: { width: 34.4, depth: 26.0 },
  configuration: "2B + 5F",
  levels: [
    { id: "B2", index: -2, label: "Basement 02", summary: "Parking, EV bays, rainwater tanks and plant", use: "basement", zone: "basements", elevationM: 0, floorToFloorM: 3.8 },
    { id: "B1", index: -1, label: "Basement 01", summary: "Arrival lobby, Wellness & Spa Club, hydrotherapy terrace", use: "wellness", zone: "wellness-deck", elevationM: 3.8, floorToFloorM: 4.8 },
    { id: "F1", index: 1, label: "Floor 01", summary: "Four residences with deep view decks", use: "residential", zone: "residences", elevationM: 8.6, floorToFloorM: 3.5 },
    { id: "F2", index: 2, label: "Floor 02", summary: "Four residences with deep view decks", use: "residential", zone: "residences", elevationM: 12.1, floorToFloorM: 3.5 },
    { id: "F3", index: 3, label: "Floor 03", summary: "Four residences with deep view decks", use: "residential", zone: "residences", elevationM: 15.6, floorToFloorM: 3.5 },
    { id: "F4", index: 4, label: "Floor 04", summary: "Four residences with deep view decks", use: "residential", zone: "residences", elevationM: 19.1, floorToFloorM: 3.5 },
    { id: "F5", index: 5, label: "Floor 05", summary: "Two Sky Villa Penthouses with mezzanine lofts and wrap-around decks", use: "sky-villa", zone: "sky-villa", elevationM: 22.6, floorToFloorM: 6.8 },
  ] satisfies BuildingLevel[],
};

/** Height of the Sky Villa mezzanine loft above the F5 main floor, metres. */
export const MEZZANINE_HEIGHT_M = 3.4;

export function getLevel(id: LevelId): BuildingLevel {
  const level = building.levels.find((l) => l.id === id);
  if (!level) throw new Error(`Unknown level: ${id}`);
  return level;
}

/* ------------------------------------------------------------------ */
/* Floor plates                                                        */
/* ------------------------------------------------------------------ */

export type SlotId = "A" | "B" | "C" | "D";

export interface PlateSlot {
  slot: SlotId;
  typology: TypologyId;
  /** North-west corner of the unit's footprint on the plate. */
  origin: PlanPoint;
  /** 0: deck faces north; 180: plan rotated so the deck faces south. */
  rotation: 0 | 180;
  /** Bearing the deck faces. */
  facing: number;
  view: string;
  /** Indicative premium over the typology base price. */
  viewPremium: number;
}

export interface PlateFeature {
  label: string;
  kind: "core" | "corridor" | "garden";
  rect: PlanRect;
}

export interface FloorPlate {
  width: number;
  depth: number;
  slots: PlateSlot[];
  features: PlateFeature[];
}

export const residentialPlate: FloorPlate = {
  width: 34.4,
  depth: 26.0,
  slots: [
    { slot: "A", typology: "riverfront-sanctuary", origin: { x: 0, y: 0 }, rotation: 0, facing: 350, view: "Valley & Ganga", viewPremium: 0.05 },
    { slot: "B", typology: "ridge-residence", origin: { x: 18.0, y: 0 }, rotation: 0, facing: 20, view: "Valley & Himalayan Ridge", viewPremium: 0.06 },
    { slot: "C", typology: "forest-suite", origin: { x: 0, y: 14.4 }, rotation: 180, facing: 190, view: "Hillside Forest", viewPremium: 0 },
    { slot: "D", typology: "riverfront-sanctuary", origin: { x: 20.4, y: 14.4 }, rotation: 180, facing: 160, view: "Forest & Side Valley", viewPremium: 0.02 },
  ],
  features: [
    { label: "Lift & Stair Core", kind: "core", rect: { x: 14.0, y: 0, w: 4.0, d: 12.8 } },
    { label: "Corridor", kind: "corridor", rect: { x: 0, y: 12.8, w: 34.4, d: 1.6 } },
    { label: "Sky Garden", kind: "garden", rect: { x: 11.4, y: 14.4, w: 9.0, d: 11.6 } },
  ],
};

export const skyVillaPlate: FloorPlate = {
  width: 34.4,
  depth: 26.0,
  slots: [
    { slot: "A", typology: "sky-villa", origin: { x: 0, y: 0 }, rotation: 0, facing: 350, view: "Valley Panorama", viewPremium: 0 },
    { slot: "B", typology: "sky-villa", origin: { x: 17.4, y: 0 }, rotation: 0, facing: 20, view: "Valley & Himalayan Ridge", viewPremium: 0.03 },
  ],
  features: [{ label: "Wrap-around Decks & Roof Garden", kind: "garden", rect: { x: 0, y: 14.0, w: 34.4, d: 12.0 } }],
};

export function plateForLevel(levelId: LevelId): FloorPlate | null {
  const use = getLevel(levelId).use;
  if (use === "residential") return residentialPlate;
  if (use === "sky-villa") return skyVillaPlate;
  return null;
}

/** Footprint of a slot on its plate, from the typology's first plan level. */
export function slotFootprint(slot: PlateSlot): PlanRect {
  const plan = getTypology(slot.typology).plans[0];
  return { x: slot.origin.x, y: slot.origin.y, w: plan.width, d: plan.depth };
}

/* ------------------------------------------------------------------ */
/* Inventory                                                           */
/* ------------------------------------------------------------------ */

export type UnitStatus = "available" | "reserved" | "private-release" | "sold";

export const UNIT_STATUS_LABELS: Record<UnitStatus, string> = {
  available: "Available",
  reserved: "Reserved",
  "private-release": "Private Release",
  sold: "Sold",
};

export interface Unit {
  id: string;
  /** Display code, e.g. "302" or "PH-502". */
  code: string;
  levelId: LevelId;
  slot: SlotId;
  typologyId: TypologyId;
  status: UnitStatus;
  facing: number;
  view: string;
  /** Indicative price including floor and view premiums. */
  priceInr: number;
}

/** Demo status per slot (A–D), top level first. A available, R reserved, P private release, S sold. */
const STATUS_SEED: Partial<Record<LevelId, string>> = {
  F5: "PA",
  F4: "APAR",
  F3: "AASA",
  F2: "RAAP",
  F1: "SARA",
};

const STATUS_CODE: Record<string, UnitStatus> = { A: "available", R: "reserved", P: "private-release", S: "sold" };
const FLOOR_PREMIUM_PER_LEVEL = 0.015;
const LAKH = 1_00_000;

function buildInventory(): Unit[] {
  const units: Unit[] = [];
  for (const level of building.levels) {
    // Homes sit on F1–F5 only; B1 and B2 hold the club, arrival and services.
    if (level.use !== "residential" && level.use !== "sky-villa") continue;
    const plate = plateForLevel(level.id);
    const seed = STATUS_SEED[level.id];
    if (!plate || !seed) continue;
    plate.slots.forEach((slot, i) => {
      const t = getTypology(slot.typology);
      const floorPremium = level.use === "residential" ? (level.index - 1) * FLOOR_PREMIUM_PER_LEVEL : 0;
      const price = t.basePriceInr * (1 + floorPremium) * (1 + slot.viewPremium);
      const number = `${level.index}0${i + 1}`;
      const code = level.use === "sky-villa" ? `PH-${number}` : number;
      units.push({
        id: code.toLowerCase(),
        code,
        levelId: level.id,
        slot: slot.slot,
        typologyId: slot.typology,
        status: STATUS_CODE[seed[i]] ?? "available",
        facing: slot.facing,
        view: slot.view,
        priceInr: Math.round(price / LAKH) * LAKH,
      });
    });
  }
  return units;
}

/** Demo inventory. Replace with the client's live inventory feed. */
export const units: Unit[] = buildInventory();

const unitIndex = new Map(units.map((u) => [u.id, u]));

export function getUnit(id: string): Unit | undefined {
  return unitIndex.get(id.toLowerCase());
}

export function unitsOnLevel(levelId: LevelId): Unit[] {
  return units.filter((u) => u.levelId === levelId);
}

export interface Availability {
  total: number;
  available: number;
  reserved: number;
  privateRelease: number;
  sold: number;
}

export function availabilityOf(list: Unit[]): Availability {
  return {
    total: list.length,
    available: list.filter((u) => u.status === "available").length,
    reserved: list.filter((u) => u.status === "reserved").length,
    privateRelease: list.filter((u) => u.status === "private-release").length,
    sold: list.filter((u) => u.status === "sold").length,
  };
}

export const levelAvailability = (levelId: LevelId) => availabilityOf(unitsOnLevel(levelId));

/** Levels that hold homes, top first (for the level list): F5 penthouses, then F4–F1. */
export const residentialLevels = building.levels.filter((l) => unitsOnLevel(l.id).length > 0).reverse();

export function typologyUnits(id: TypologyId): Unit[] {
  return units.filter((u) => u.typologyId === id);
}

export function typologyPriceRange(id: TypologyId): [number, number] {
  const prices = typologyUnits(id).map((u) => u.priceInr);
  return [Math.min(...prices), Math.max(...prices)];
}

export function typologyLevelRange(id: TypologyId): [LevelId, LevelId] {
  const levels = typologyUnits(id)
    .map((u) => getLevel(u.levelId))
    .sort((a, b) => a.index - b.index);
  return [levels[0].id, levels[levels.length - 1].id];
}

/** "F1–F4", or "F5" when a typology sits on one floor. */
export function typologyLevelSpan(id: TypologyId): string {
  const [from, to] = typologyLevelRange(id);
  return from === to ? from : `${from}–${to}`;
}

/** Counts for copy, computed so the text always matches the demo inventory. */
export const inventorySummary = {
  homes: units.length,
  residences: units.filter((u) => getLevel(u.levelId).use === "residential").length,
  penthouses: units.filter((u) => getLevel(u.levelId).use === "sky-villa").length,
};

export const inventoryNote = {
  placeholder: true,
  note: "Demo inventory: typologies, areas, prices and statuses are illustrative until the client's price sheet and RERA-approved plans arrive.",
} as const;
