/**
 * Compact, versioned share codes for Decor Studio designs.
 *
 *   1.LJ.tfcslj.9.a27.402
 *   │ ││ ││││││ │ │└┴─ kelvin ÷ 100     └── optional unit id
 *   │ ││ ││││││ │ └─── time of day code
 *   │ ││ ││││││ └───── accent bitmask (hex)
 *   │ ││ └┴┴┴┴┴─────── flooring, wall, ceiling, seating, table, rug codes
 *   │ │└───────────── theme code, or "_" for a custom mix
 *   │ └────────────── studio room code
 *   └──────────────── format version
 *
 * Decoding validates every field and returns null on anything unexpected, so a
 * mangled link falls back to the Standard specification instead of throwing.
 */
import {
  accentOptions,
  layerOptions,
  studioRooms,
  themes,
  timesOfDay,
  type AccentId,
  type DesignConfig,
  type LayerKey,
} from "@/data/customizer";
import { kelvinRange } from "./tokens";

const VERSION = "1";
const LAYERS: LayerKey[] = ["flooring", "wall", "ceiling", "seating", "table", "rug"];

type Coded = { id: string; code: string };

/** The option list for a layer, widened so all six layers share one shape. */
function layerList(layer: LayerKey): readonly Coded[] {
  return layerOptions[layer];
}

function codeOf<T extends Coded>(list: readonly T[], id: string): string {
  const item = list.find((x) => x.id === id);
  if (!item) throw new Error(`No code for ${id}`);
  return item.code;
}

function idOf<T extends Coded>(list: readonly T[], code: string): T["id"] | null {
  return list.find((x) => x.code === code)?.id ?? null;
}

export function encodeDesign(config: DesignConfig): string {
  const room = codeOf(studioRooms, config.room);
  const theme = config.theme ? codeOf(themes, config.theme) : "_";
  const layers = LAYERS.map((layer) => codeOf(layerList(layer), config[layer])).join("");
  const mask = accentOptions.reduce((m, a) => (config.accents[a.id] ? m | (1 << a.bit) : m), 0);
  const time = codeOf(timesOfDay, config.timeOfDay);
  const kelvin = Math.round(config.kelvin / 100);
  const parts = [VERSION, room + theme, layers, mask.toString(16), `${time}${kelvin}`];
  if (config.unitId) parts.push(config.unitId);
  return parts.join(".");
}

export function decodeDesign(code: string | null | undefined): DesignConfig | null {
  if (!code) return null;
  const parts = code.trim().split(".");
  if (parts.length < 5 || parts.length > 6 || parts[0] !== VERSION) return null;
  const [, roomTheme, layerCodes, maskHex, timeKelvin, unitId] = parts;
  if (roomTheme.length !== 2 || layerCodes.length !== LAYERS.length) return null;

  const room = idOf(studioRooms, roomTheme[0]);
  const theme = roomTheme[1] === "_" ? null : idOf(themes, roomTheme[1]);
  if (!room || (roomTheme[1] !== "_" && !theme)) return null;

  const layerIds: Partial<Record<LayerKey, string>> = {};
  for (let i = 0; i < LAYERS.length; i++) {
    const id = idOf(layerList(LAYERS[i]), layerCodes[i]);
    if (!id) return null;
    layerIds[LAYERS[i]] = id;
  }

  if (!/^[0-9a-f]$/i.test(maskHex)) return null;
  const mask = parseInt(maskHex, 16);
  const accents = Object.fromEntries(accentOptions.map((a) => [a.id, (mask & (1 << a.bit)) !== 0])) as Record<AccentId, boolean>;

  const timeOfDay = idOf(timesOfDay, timeKelvin[0]);
  const kelvin = Number(timeKelvin.slice(1)) * 100;
  if (!timeOfDay || !Number.isFinite(kelvin) || kelvin < kelvinRange.min || kelvin > kelvinRange.max) return null;

  if (unitId !== undefined && !/^[a-z0-9-]{1,16}$/i.test(unitId)) return null;

  return {
    room,
    theme,
    ...(layerIds as Pick<DesignConfig, LayerKey>),
    accents,
    timeOfDay,
    kelvin,
    unitId: unitId ?? null,
  };
}

/** Short, human-quotable reference for a design (used on the dossier and inquiry). */
export function designReference(config: DesignConfig): string {
  const code = encodeDesign(config);
  let h = 2166136261;
  for (let i = 0; i < code.length; i++) {
    h ^= code.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `SK-${(h >>> 0).toString(36).toUpperCase().padStart(7, "0").slice(0, 7)}`;
}
