/**
 * 360° tour engine data: exterior moods, isolation zones and hotspots (Mode A),
 * the show-residence cutaway (Rehan-style floor picker → isometric rooms), and the
 * six connected interior scenes (Mode B).
 *
 * Every interior scene sits in the Sky Villa show residence. Positions are given
 * in that residence's PLAN SPACE (see ./types). Yaw and pitch for doors and pins
 * are derived from those positions, so the volumetric rooms and any future
 * equirectangular panoramas share one set of coordinates.
 *
 * To drop in real 360° photography for a room, set `equirectangularUrl`, e.g.
 *   equirectangularUrl: "/assets/tours/<scene-id>.webp",   // a 2:1 equirectangular photo you supply
 * and adjust `panoramaNorthYaw` so the photo's north lines up with the plan.
 */
import { anglesBetween, rectCentre, type CameraShot, type PlanPoint, type PlanPoint3, type Vec3, type ViewAngles } from "./types";
import type { CutawayLevelId, LevelId, StudioRoomId, TourSceneId, ZoneId } from "./ids";
import type { AssetSlotId } from "@/lib/assets";
import { building, getLevel, MEZZANINE_HEIGHT_M, skyVillaLower, skyVillaUpper, skyVillaPlate, residentialPlate, slotFootprint, type PlanLevel, type PlanRoom } from "./residences";

/* ------------------------------------------------------------------ */
/* Mode A: exterior lighting moods                                     */
/* ------------------------------------------------------------------ */

export type ExteriorMoodId = "dawn-mist" | "high-sun" | "golden-hour" | "twilight";

export interface LightingMood {
  id: ExteriorMoodId;
  label: string;
  /** Short HUD caption, e.g. "Dawn · Mist · 2700K". */
  caption: string;
  sun: { azimuth: number; elevation: number; color: string; intensity: number };
  ambient: { color: string; intensity: number };
  sky: { zenith: string; horizon: string };
  fog: { color: string; density: number };
  /** 0–1: how strongly interior glazing glows. */
  interiorGlow: number;
  /** Interior colour temperature shown through the glazing. */
  kelvin: number;
  exposure: number;
}

export const exteriorMoods: LightingMood[] = [
  {
    id: "dawn-mist",
    label: "Dawn Mist",
    caption: "Dawn · Mist · 2700K",
    sun: { azimuth: 95, elevation: 6, color: "#F6C9A0", intensity: 1.2 },
    ambient: { color: "#C9D2DA", intensity: 0.55 },
    sky: { zenith: "#8FA3B8", horizon: "#E9D8C6" },
    fog: { color: "#D9DCDA", density: 0.018 },
    interiorGlow: 0.55,
    kelvin: 2700,
    exposure: 0.95,
  },
  {
    id: "high-sun",
    label: "High Sun",
    caption: "Noon · Clear · 4000K",
    sun: { azimuth: 180, elevation: 62, color: "#FFF4E2", intensity: 3.2 },
    ambient: { color: "#DCE6EE", intensity: 0.7 },
    sky: { zenith: "#5E89B4", horizon: "#CFDDE8" },
    fog: { color: "#CBD8E2", density: 0.006 },
    interiorGlow: 0.05,
    kelvin: 4000,
    exposure: 1,
  },
  {
    id: "golden-hour",
    label: "Golden Hour",
    caption: "Dusk · Gold · 2400K",
    sun: { azimuth: 282, elevation: 7, color: "#FFB26B", intensity: 2.4 },
    ambient: { color: "#E3C3A4", intensity: 0.45 },
    sky: { zenith: "#6F7FA0", horizon: "#F1B585" },
    fog: { color: "#E6C2A0", density: 0.01 },
    interiorGlow: 0.6,
    kelvin: 2400,
    exposure: 1.05,
  },
  {
    id: "twilight",
    label: "Twilight",
    caption: "Twilight · Still · 2700K",
    sun: { azimuth: 300, elevation: -8, color: "#7D8FC0", intensity: 0.25 },
    ambient: { color: "#3A4A6B", intensity: 0.35 },
    sky: { zenith: "#071224", horizon: "#33456A" },
    fog: { color: "#1E2A44", density: 0.014 },
    interiorGlow: 1,
    kelvin: 2700,
    exposure: 1.1,
  },
];

export const defaultExteriorMood: ExteriorMoodId = "dawn-mist";

/* ------------------------------------------------------------------ */
/* Mode A: floor isolation and hotspots                                */
/* ------------------------------------------------------------------ */

export interface IsolationZone {
  id: ZoneId;
  label: string;
  levels: LevelId[];
}

export const isolationZones: IsolationZone[] = [
  { id: "all", label: "All Levels", levels: building.levels.map((l) => l.id) },
  ...(["sky-villa", "residences", "wellness-deck", "basements"] as const).map((zone) => ({
    id: zone,
    label: { "sky-villa": "F5 · Sky Villas", residences: "F1–F4 · Residences", "wellness-deck": "B1 · Wellness Club", basements: "B2 · Basement" }[zone],
    levels: building.levels.filter((l) => l.zone === zone).map((l) => l.id),
  })),
];

/** Plan-space point on a building level → world position. Building is centred on the origin. */
export function buildingToWorld(p: PlanPoint, levelId: LevelId, heightAboveFloor = 0): Vec3 {
  return [p.x - building.plate.width / 2, getLevel(levelId).elevationM + heightAboveFloor, p.y - building.plate.depth / 2];
}

/** Camera placed on a compass bearing from a target, for smooth fly-to shots. */
export function orbitShot(target: Vec3, bearing: number, distance: number, elevationDeg: number): CameraShot {
  const b = (bearing * Math.PI) / 180;
  const e = (elevationDeg * Math.PI) / 180;
  const flat = Math.cos(e) * distance;
  return {
    target,
    position: [target[0] + Math.sin(b) * flat, target[1] + Math.sin(e) * distance, target[2] - Math.cos(b) * flat],
  };
}

export type HotspotAction =
  | { kind: "scene"; scene: TourSceneId }
  | { kind: "level"; level: LevelId }
  | { kind: "cutaway"; level: CutawayLevelId }
  | { kind: "info" };

export interface ExteriorHotspot {
  id: string;
  /** Number shown on the beacon. */
  index: number;
  label: string;
  caption: string;
  zone: Exclude<ZoneId, "all">;
  position: Vec3;
  shot: CameraShot;
  action: HotspotAction;
}

/** Sky Villa A sits at the plate's north-west; offsets put plan rooms onto the building. */
const villaA = skyVillaPlate.slots[0].origin;
const onVilla = (room: PlanRoom): PlanPoint => {
  const c = rectCentre(room.rect);
  return { x: villaA.x + c.x, y: villaA.y + c.y };
};
const villaRoom = (plan: PlanLevel, id: string) => {
  const r = plan.rooms.find((x) => x.id === id);
  if (!r) throw new Error(`Missing room ${id} in ${plan.id}`);
  return r;
};

const slotB = slotFootprint(residentialPlate.slots[1]);

const hotspotSeeds: Omit<ExteriorHotspot, "index" | "shot">[] = [
  {
    id: "living-pavilion",
    label: "Living Pavilion",
    caption: "Double-height pavilion · F5 Sky Villa",
    zone: "sky-villa",
    position: buildingToWorld(onVilla(villaRoom(skyVillaLower, "living-pavilion")), "F5", 3.2),
    action: { kind: "scene", scene: "living-pavilion" },
  },
  {
    id: "master-sanctuary",
    label: "Master Sanctuary",
    caption: "Private mezzanine loft · F5",
    zone: "sky-villa",
    position: buildingToWorld(onVilla(villaRoom(skyVillaUpper, "master-sanctuary")), "F5", MEZZANINE_HEIGHT_M + 1.6),
    action: { kind: "cutaway", level: "sky-villa-upper" },
  },
  {
    id: "ridge-deck",
    label: "Ridge Deck",
    caption: "Wrap-around deck over the valley",
    zone: "sky-villa",
    position: buildingToWorld(onVilla(villaRoom(skyVillaLower, "ridge-deck")), "F5", 1.2),
    action: { kind: "scene", scene: "ridge-deck" },
  },
  {
    id: "residences",
    label: "Residence Floors",
    caption: "F1–F4 · four homes per floor",
    zone: "residences",
    position: buildingToWorld({ x: slotB.x + slotB.w / 2, y: slotB.y + 1 }, "F3", 1.6),
    action: { kind: "level", level: "F3" },
  },
  {
    id: "wellness-deck",
    label: "Wellness & Spa Club",
    caption: "B1 · cantilevered hydrotherapy terrace",
    zone: "wellness-deck",
    position: buildingToWorld({ x: building.plate.width / 2, y: -3.4 }, "B1", 1.2),
    action: { kind: "info" },
  },
  {
    id: "arrival",
    label: "Arrival & Parking",
    caption: "B2 · parking, EV bays, rainwater and plant",
    zone: "basements",
    position: buildingToWorld({ x: building.plate.width + 1.5, y: building.plate.depth * 0.45 }, "B2", 1.4),
    action: { kind: "info" },
  },
];

/** Hotspots on the valley (north) face; fly-to shots approach from the north-north-west. */
export const exteriorHotspots: ExteriorHotspot[] = hotspotSeeds.map((h, i) => ({
  ...h,
  index: i + 1,
  shot: orbitShot(h.position, h.zone === "basements" ? 30 : 340, h.zone === "basements" ? 30 : 26, h.zone === "wellness-deck" ? 8 : 14),
}));

/**
 * Opening exterior shot: low and wide, from across the valley, so the long cantilevered
 * 2B+5F section reads against the ridge.
 */
export const exteriorHomeShot: CameraShot = orbitShot([0, 11, -3], 330, 92, 8);

/* ------------------------------------------------------------------ */
/* Cutaway: Rehan-style floor picker → isometric rooms                 */
/* ------------------------------------------------------------------ */

export interface CutawayLevel {
  id: CutawayLevelId;
  label: string;
  /** Mood tag shown beside the level name. */
  mood: string;
  plan: PlanLevel;
  wallHeightM: number;
}

/** Listed top-first, as in the floor picker. */
export const cutawayLevels: CutawayLevel[] = [
  { id: "sky-villa-upper", label: "Mezzanine Loft", mood: "Restore", plan: skyVillaUpper, wallHeightM: 3.2 },
  { id: "sky-villa-lower", label: "Main Level", mood: "Gather", plan: skyVillaLower, wallHeightM: 3.4 },
];

/* ------------------------------------------------------------------ */
/* Mode B: interior scenes                                             */
/* ------------------------------------------------------------------ */

export interface ScenePortal {
  to: TourSceneId;
  /** Door or opening position on the plan. */
  door: PlanPoint;
  label: string;
  kind: "door" | "slider" | "stair";
}

export interface InfoPin {
  id: string;
  title: string;
  body: string;
  at: PlanPoint3;
  specs?: { label: string; value: string }[];
}

export interface TourScene {
  id: TourSceneId;
  name: string;
  shortName: string;
  description: string;
  level: CutawayLevelId;
  /** Room id inside the level plan; supplies the rectangle for geometry and the minimap. */
  planRoomId: string;
  ceilingHeightM: number;
  /** True when the room is open to the sky (decks). */
  open: boolean;
  /** Camera position; h is eye height (seated in the meditation alcove). */
  eye: PlanPoint3;
  initialView: ViewAngles;
  /** Optional real 360° photograph or render (equirectangular, 2:1). */
  equirectangularUrl?: string;
  /** Yaw of the panorama's centre column, so photos line up with plan north. */
  panoramaNorthYaw?: number;
  portals: ScenePortal[];
  pins: InfoPin[];
  studioRoom: StudioRoomId;
  thumbnail: AssetSlotId;
  /** Guided tour: seconds to linger and the yaw sweep while lingering. */
  guided: { dwellSeconds: number; sweepDeg: number };
}

const EYE = 1.6;

export const tourScenes: TourScene[] = [
  {
    id: "living-pavilion",
    name: "Living Pavilion",
    shortName: "Living",
    description: "A double-height room that frames the ridge through a six-metre wall of glass, anchored by a basalt hearth.",
    level: "sky-villa-lower",
    planRoomId: "living-pavilion",
    ceilingHeightM: 6.2,
    open: false,
    eye: { x: 4.4, y: 7.4, h: EYE },
    initialView: { yaw: 350, pitch: 4, fov: 70 },
    portals: [
      { to: "ridge-deck", door: { x: 4.0, y: 3.0 }, label: "Ridge Deck", kind: "slider" },
      { to: "dining-atelier", door: { x: 8.0, y: 5.2 }, label: "Dining & Culinary Atelier", kind: "door" },
      { to: "master-sanctuary", door: { x: 8.0, y: 9.4 }, label: "Up to the Master Sanctuary", kind: "stair" },
    ],
    pins: [
      {
        id: "view-wall",
        title: "Double-height view wall",
        body: "Floor-to-ceiling low-iron glazing in slim bronze frames, sliding fully open to the ridge deck.",
        at: { x: 4.0, y: 3.0, h: 4.2 },
        specs: [
          { label: "Glazing height", value: "6.0 m" },
          { label: "Frame", value: "Thermally broken, matte bronze" },
        ],
      },
      {
        id: "hearth",
        title: "Basalt hearth",
        body: "A linear hearth set in a honed basalt plinth, with a limewash chimney breast rising the full height of the room.",
        at: { x: 0.2, y: 7.0, h: 0.9 },
        specs: [{ label: "Plinth", value: "Flamed basalt, 3.2 m" }],
      },
      {
        id: "lounge",
        title: "Lounge",
        body: "Low modular seating on a hand-knotted jute rug, arranged to face both the hearth and the view.",
        at: { x: 3.2, y: 8.2, h: 0.6 },
      },
    ],
    studioRoom: "living-pavilion",
    thumbnail: "tour-living-pavilion",
    guided: { dwellSeconds: 9, sweepDeg: 50 },
  },
  {
    id: "dining-atelier",
    name: "Dining & Culinary Atelier",
    shortName: "Dining",
    description: "A monolithic stone island, fluted cabinetry and a single linear pendant over a table for eight.",
    level: "sky-villa-lower",
    planRoomId: "dining-atelier",
    ceilingHeightM: 3.2,
    open: false,
    eye: { x: 11.4, y: 6.8, h: EYE },
    initialView: { yaw: 315, pitch: -4, fov: 70 },
    portals: [
      { to: "living-pavilion", door: { x: 8.0, y: 5.2 }, label: "Living Pavilion", kind: "door" },
      { to: "ridge-deck", door: { x: 10.8, y: 3.0 }, label: "Ridge Deck", kind: "slider" },
    ],
    pins: [
      {
        id: "island",
        title: "Monolithic island",
        body: "A single block of honed travertine with a recessed plinth, so it appears to float above the floor.",
        at: { x: 10.8, y: 5.6, h: 0.95 },
        specs: [{ label: "Island", value: "3.2 × 1.1 m" }],
      },
      {
        id: "pendant",
        title: "Linear pendant",
        body: "A 2.4 m brushed-brass linear pendant on a warm-dim driver, from 3000K down to 2200K.",
        at: { x: 10.8, y: 5.6, h: 2.5 },
      },
      {
        id: "cabinetry",
        title: "Fluted cabinetry",
        body: "Full-height fluted timber doors concealing the pantry, appliances and a coffee station.",
        at: { x: 13.6, y: 5.8, h: 1.4 },
      },
    ],
    studioRoom: "dining-kitchen",
    thumbnail: "tour-dining-atelier",
    guided: { dwellSeconds: 8, sweepDeg: 40 },
  },
  {
    id: "ridge-deck",
    name: "Ridge Deck",
    shortName: "Ridge Deck",
    description: "A seventeen-metre deck behind a frameless glass balustrade, with a daybed facing the Shivalik ridge.",
    level: "sky-villa-lower",
    planRoomId: "ridge-deck",
    ceilingHeightM: 3.2,
    open: true,
    eye: { x: 8.5, y: 1.8, h: EYE },
    initialView: { yaw: 10, pitch: 2, fov: 72 },
    portals: [
      { to: "living-pavilion", door: { x: 4.0, y: 3.0 }, label: "Living Pavilion", kind: "slider" },
      { to: "dining-atelier", door: { x: 10.8, y: 3.0 }, label: "Dining & Culinary Atelier", kind: "slider" },
    ],
    pins: [
      {
        id: "balustrade",
        title: "Frameless balustrade",
        body: "Laminated low-iron glass set into a concealed floor channel: nothing between you and the valley.",
        at: { x: 8.5, y: 0, h: 1.0 },
        specs: [{ label: "Height", value: "1.1 m" }],
      },
      {
        id: "daybed",
        title: "Daybed",
        body: "A deep outdoor daybed in solution-dyed linen under a cedar pergola.",
        at: { x: 3.0, y: 1.6, h: 0.5 },
      },
      {
        id: "horizon",
        title: "Shivalik horizon",
        body: "The ridge line sits roughly north-north-east. Bearings are indicative until the site survey is confirmed.",
        at: { x: 11.0, y: -60, h: 14 },
      },
    ],
    studioRoom: "wellness-deck",
    thumbnail: "tour-ridge-deck",
    guided: { dwellSeconds: 10, sweepDeg: 70 },
  },
  {
    id: "master-sanctuary",
    name: "Master Sanctuary Suite",
    shortName: "Master Suite",
    description: "A canopy bed against a fluted timber wall, with a sliding glass wall onto the sunrise terrace.",
    level: "sky-villa-upper",
    planRoomId: "master-sanctuary",
    ceilingHeightM: 3.2,
    open: false,
    eye: { x: 11.2, y: 7.2, h: EYE },
    initialView: { yaw: 340, pitch: 0, fov: 70 },
    portals: [
      { to: "spa-bath", door: { x: 13.6, y: 7.2 }, label: "Spa Bathroom", kind: "door" },
      { to: "meditation-alcove", door: { x: 9.2, y: 8.4 }, label: "Meditation Alcove", kind: "door" },
      { to: "living-pavilion", door: { x: 11.2, y: 8.4 }, label: "Down to the Living Pavilion", kind: "stair" },
    ],
    pins: [
      {
        id: "canopy-bed",
        title: "Canopy bed",
        body: "A slim blackened-bronze canopy frame with sheer linen, over an upholstered platform.",
        at: { x: 10.8, y: 5.4, h: 1.0 },
      },
      {
        id: "headboard-wall",
        title: "Fluted timber wall",
        body: "Smoked walnut flutes running floor to ceiling, concealing reading lights and a hidden door.",
        at: { x: 8.0, y: 5.6, h: 1.8 },
      },
      {
        id: "terrace-slider",
        title: "Terrace slider",
        body: "A four-panel lift-and-slide door opening onto the sunrise terrace.",
        at: { x: 10.8, y: 3.0, h: 1.4 },
        specs: [{ label: "Opening", value: "4.8 m clear" }],
      },
    ],
    studioRoom: "master-suite",
    thumbnail: "tour-master-sanctuary",
    guided: { dwellSeconds: 9, sweepDeg: 50 },
  },
  {
    id: "spa-bath",
    name: "Spa Bathroom",
    shortName: "Spa Bath",
    description: "A freestanding stone tub beneath a clerestory, lime-plaster walls and a walk-in rain shower.",
    level: "sky-villa-upper",
    planRoomId: "spa-bath",
    ceilingHeightM: 3.2,
    open: false,
    eye: { x: 15.0, y: 9.6, h: EYE },
    initialView: { yaw: 0, pitch: -8, fov: 72 },
    portals: [{ to: "master-sanctuary", door: { x: 13.6, y: 7.2 }, label: "Master Sanctuary", kind: "door" }],
    pins: [
      {
        id: "tub",
        title: "Freestanding stone tub",
        body: "Carved from a single block of travertine and set beneath a clerestory window.",
        at: { x: 15.3, y: 7.0, h: 0.55 },
        specs: [{ label: "Tub", value: "1.7 × 0.8 m" }],
      },
      {
        id: "rain-shower",
        title: "Rain shower",
        body: "A ceiling-flush rain head over a stepless travertine floor with a linear drain.",
        at: { x: 15.3, y: 10.6, h: 2.3 },
      },
      {
        id: "lime-plaster",
        title: "Lime-plaster walls",
        body: "Breathable tadelakt-style lime plaster, sealed with natural soap.",
        at: { x: 17.0, y: 8.8, h: 1.6 },
      },
    ],
    studioRoom: "master-suite",
    thumbnail: "tour-spa-bath",
    guided: { dwellSeconds: 8, sweepDeg: 40 },
  },
  {
    id: "meditation-alcove",
    name: "Meditation Alcove",
    shortName: "Alcove",
    description: "A low linen platform behind acoustic cedar slats, looking across the living pavilion to the ridge.",
    level: "sky-villa-upper",
    planRoomId: "meditation-alcove",
    ceilingHeightM: 3.0,
    open: false,
    // Seated eye height.
    eye: { x: 2.2, y: 12.4, h: 1.15 },
    initialView: { yaw: 10, pitch: 4, fov: 68 },
    portals: [{ to: "master-sanctuary", door: { x: 4.4, y: 12.2 }, label: "Master Sanctuary", kind: "door" }],
    pins: [
      {
        id: "platform",
        title: "Linen platform",
        body: "A low ash platform with a linen cushion and bolsters, raised just enough to sit cross-legged.",
        at: { x: 2.2, y: 12.8, h: 0.3 },
      },
      {
        id: "slats",
        title: "Acoustic cedar slats",
        body: "Cedar slats over an acoustic backing soften every echo in the alcove.",
        at: { x: 0, y: 12.2, h: 1.5 },
      },
      {
        id: "bonsai",
        title: "Bonsai",
        body: "A single juniper bonsai on a basalt plinth, lit by a narrow-beam spot.",
        at: { x: 3.8, y: 13.6, h: 0.6 },
      },
    ],
    studioRoom: "wellness-deck",
    thumbnail: "tour-meditation-alcove",
    guided: { dwellSeconds: 10, sweepDeg: 40 },
  },
];

const sceneIndex = new Map(tourScenes.map((s) => [s.id, s]));

export function getTourScene(id: TourSceneId): TourScene {
  const scene = sceneIndex.get(id);
  if (!scene) throw new Error(`Unknown tour scene: ${id}`);
  return scene;
}

export function sceneRoom(scene: TourScene): PlanRoom {
  const plan = scene.level === "sky-villa-upper" ? skyVillaUpper : skyVillaLower;
  const room = plan.rooms.find((r) => r.id === scene.planRoomId);
  if (!room) throw new Error(`Scene ${scene.id} points at missing room ${scene.planRoomId}`);
  return room;
}

/** Yaw/pitch of a portal or pin as seen from the scene's eye. */
export function viewAnglesTo(scene: TourScene, point: PlanPoint3 | PlanPoint) {
  const target: PlanPoint3 = "h" in point ? point : { ...point, h: 1.2 };
  return anglesBetween(scene.eye, target);
}

/** Order used by the guided tour. */
export const guidedTourOrder: TourSceneId[] = ["living-pavilion", "dining-atelier", "ridge-deck", "master-sanctuary", "spa-bath", "meditation-alcove"];
