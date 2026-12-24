/**
 * Maps a Decor Studio DesignConfig onto the shared show residence: which plan room
 * a studio room dresses, the finish/furniture overrides for it, and a lighting mood
 * built from the time of day and the colour temperature.
 *
 * Three-free (types only from the 3D layer), so the inspector can use it too.
 */
import {
  ceilingOptions,
  flooringOptions,
  rugOptions,
  seatingOptions,
  tableOptions,
  timesOfDay,
  wallOptions,
  type DesignConfig,
  type OptionDef,
  type TimeOfDay,
} from "@/data/customizer";
import type { CutawayLevelId, StudioRoomId } from "@/data/ids";
import type { MaterialPresetId } from "@/data/materials";
import { exteriorMoods, type ExteriorMoodId, type LightingMood } from "@/data/tours";
import { mixHex } from "@/lib/color";
import type { CeilingForm, FurnishedRoomId, ResidenceOverrides, SeatingForm, TableForm } from "@/components/explore/residence/overrides";

export const PLAN_ROOM: Record<StudioRoomId, FurnishedRoomId> = {
  "living-pavilion": "living-pavilion",
  "master-suite": "master-sanctuary",
  "dining-kitchen": "dining-atelier",
  "wellness-deck": "meditation-alcove",
};

export const ROOM_LEVEL: Record<StudioRoomId, CutawayLevelId> = {
  "living-pavilion": "sky-villa-lower",
  "master-suite": "sky-villa-upper",
  "dining-kitchen": "sky-villa-lower",
  "wellness-deck": "sky-villa-upper",
};

/** Finished floor height of a studio room (its camera presets are floor-relative). */
export const roomFloorY = (room: StudioRoomId) => (ROOM_LEVEL[room] === "sky-villa-upper" ? 3.4 : 0);

function pick<Id extends string>(list: readonly OptionDef<Id>[], id: Id): OptionDef<Id> {
  return list.find((o) => o.id === id) ?? list[0];
}

const material = <Id extends string>(list: readonly OptionDef<Id>[], id: Id, fallback: MaterialPresetId): MaterialPresetId => pick(list, id).material ?? fallback;

/** Residence overrides for the design's room. Pure: memoise on the design object. */
export function residenceOverrides(design: DesignConfig): ResidenceOverrides {
  const room = PLAN_ROOM[design.room];
  const ceiling = pick(ceilingOptions, design.ceiling);
  const seating = pick(seatingOptions, design.seating);
  const table = pick(tableOptions, design.table);
  return {
    finishes: {
      [room]: {
        floor: material(flooringOptions, design.flooring, "floor-river-stone"),
        wall: material(wallOptions, design.wall, "wall-limewash"),
        ceiling: ceiling.material ?? "ceiling-plaster",
      },
    },
    furnishing: {
      room,
      seating: { form: (seating.form ?? "low-modular") as SeatingForm, fabric: seating.material ?? "fabric-linen" },
      table: { form: (table.form ?? "sculpted") as TableForm, material: table.material ?? "wood-walnut" },
      rug: pick(rugOptions, design.rug).material,
      accents: { ...design.accents },
    },
    ceiling: { room, form: (ceiling.form ?? "flat") as CeilingForm },
  };
}

/* ------------------------------------------------------------------ */
/* Lighting                                                            */
/* ------------------------------------------------------------------ */

/** Sky, mist and ambient colour come from the matching exterior mood. */
const EXTERIOR_FOR: Record<TimeOfDay, ExteriorMoodId> = {
  morning: "dawn-mist",
  afternoon: "high-sun",
  sunset: "golden-hour",
  night: "twilight",
};

const envCache = new Map<TimeOfDay, LightingMood>();
const rigCache = new Map<string, LightingMood>();

/**
 * Mood for the environment map: depends on the time of day only, so dragging the
 * Kelvin slider never re-renders the reflections.
 */
export function studioEnvMood(time: TimeOfDay): LightingMood {
  const hit = envCache.get(time);
  if (hit) return hit;
  const ext = exteriorMoods.find((m) => m.id === EXTERIOR_FOR[time]) ?? exteriorMoods[0];
  const l = (timesOfDay.find((t) => t.id === time) ?? timesOfDay[1]).lighting;
  const mood: LightingMood = {
    ...ext,
    sun: { azimuth: l.sunAzimuth, elevation: l.sunElevation, color: l.sunColor, intensity: l.sunIntensity },
    ambient: { color: mixHex(ext.ambient.color, l.skyColor, 0.45), intensity: l.ambientIntensity },
    sky: { zenith: ext.sky.zenith, horizon: mixHex(ext.sky.horizon, l.skyColor, 0.35) },
    // A show flat keeps its lamps on: artificial light never drops below a fifth.
    interiorGlow: 0.2 + 0.8 * l.artificial,
    exposure: l.exposure,
  };
  envCache.set(time, mood);
  return mood;
}

/** Mood for the rig (sun, sky, lamps): time of day plus the chosen colour temperature. */
export function studioMood(time: TimeOfDay, kelvin: number): LightingMood {
  const k = Math.round(kelvin / 50) * 50;
  const key = `${time}|${k}`;
  const hit = rigCache.get(key);
  if (hit) return hit;
  const mood: LightingMood = { ...studioEnvMood(time), kelvin: k };
  rigCache.set(key, mood);
  return mood;
}
