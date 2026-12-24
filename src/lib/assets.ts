/**
 * Every static image slot on the site, in one place.
 *
 * Each slot renders a procedural atmospheric plate (no network, never broken) until
 * a real file is dropped in. To replace a placeholder, put the file in
 * `public/assets/…` and set that slot's `src`. See ASSET_REPLACEMENT_GUIDE.md.
 */

export type PlateKind = "ridge" | "water" | "interior" | "forest" | "courtyard";

/** Recipe for a procedural plate. Colours run from sky (top) to foreground. */
export interface PlateSpec {
  kind: PlateKind;
  palette: readonly string[];
  /** Light source position, 0–1 in the frame. */
  light?: { x: number; y: number };
  mist?: number;
  /** Interior plates only: plank joints (timber) or large-format slab joints (stone). */
  floor?: "planks" | "slabs";
  seed: number;
}

export interface AssetSlot {
  id: string;
  label: string;
  alt: string;
  /** Width ÷ height. */
  aspect: number;
  /** What to commission or export for this slot. */
  recommended: string;
  /** Drop-in image path under /public. Undefined = procedural plate. */
  src?: string;
  plate: PlateSpec;
}

const DAWN = ["#B9C4CF", "#9AA6B2", "#7D8A93", "#5E6B6A", "#3E4A44"] as const;
const GOLD = ["#E9C9A3", "#C9A98A", "#9C8A78", "#6E665A", "#3F3B33"] as const;
const NAVY = ["#071224", "#0D1B33", "#1A2A45", "#2B3A52", "#3C4A5E"] as const;
const FOREST = ["#C8D0C2", "#8E9C88", "#5F7160", "#3E5143", "#2F3E35"] as const;
const LIMESTONE = ["#F4F1EA", "#E8E2D6", "#D8CDB9", "#B9AA92", "#807A64"] as const;

const slots = [
  { id: "hero", label: "Hero", alt: "Sukoon Residences on a Himalayan foothill at dawn, mist in the valley below", aspect: 16 / 9, recommended: "3840 × 2160 .webp (hero render or drone still)", plate: { kind: "ridge", palette: DAWN, light: { x: 0.72, y: 0.3 }, mist: 0.7, seed: 11 } },
  { id: "manifesto", label: "Manifesto", alt: "Limestone and cedar terraces stepping into the forest", aspect: 4 / 5, recommended: "1600 × 2000 .webp (architectural detail)", plate: { kind: "forest", palette: FOREST, light: { x: 0.3, y: 0.2 }, mist: 0.4, seed: 23 } },
  { id: "pause-courtyard", label: "Pause band", alt: "A still reflection pool in the arrival courtyard", aspect: 21 / 9, recommended: "3840 × 1646 .webp (courtyard or water still)", plate: { kind: "water", palette: GOLD, light: { x: 0.5, y: 0.25 }, mist: 0.5, seed: 37 } },
  { id: "studio-before", label: "Studio before", alt: "Living pavilion finished in Japandi Teak", aspect: 16 / 10, recommended: "2400 × 1500 .webp (interior render)", plate: { kind: "interior", palette: ["#E7DFD0", "#CDB89A", "#B48C5F", "#7A6048", "#3F3328"], light: { x: 0.2, y: 0.3 }, floor: "planks", seed: 41 } },
  { id: "studio-after", label: "Studio after", alt: "Living pavilion finished in Wabi-Sabi Travertine", aspect: 16 / 10, recommended: "2400 × 1500 .webp (interior render, same camera)", plate: { kind: "interior", palette: ["#EFE7DA", "#D8C9AF", "#C2A68E", "#B07B5B", "#5E4A3C"], light: { x: 0.2, y: 0.3 }, floor: "slabs", seed: 41 } },
  { id: "closing", label: "Closing band", alt: "The Ganga valley at dusk from the ridge deck", aspect: 16 / 9, recommended: "3840 × 2160 .webp", plate: { kind: "ridge", palette: NAVY, light: { x: 0.5, y: 0.6 }, mist: 0.5, seed: 53 } },
  { id: "og-default", label: "Open Graph", alt: "Sukoon Residences, Rishikesh", aspect: 1200 / 630, recommended: "1200 × 630 .jpg", plate: { kind: "ridge", palette: DAWN, light: { x: 0.7, y: 0.35 }, mist: 0.6, seed: 61 } },

  { id: "typology-forest-suite", label: "Forest Suite", alt: "Forest Suite deck facing the sal canopy", aspect: 4 / 3, recommended: "1920 × 1440 .webp", plate: { kind: "forest", palette: FOREST, light: { x: 0.6, y: 0.2 }, mist: 0.3, seed: 71 } },
  { id: "typology-riverfront-sanctuary", label: "Riverfront Sanctuary", alt: "Riverfront Sanctuary living room above the Ganga valley", aspect: 4 / 3, recommended: "1920 × 1440 .webp", plate: { kind: "water", palette: DAWN, light: { x: 0.4, y: 0.3 }, mist: 0.5, seed: 73 } },
  { id: "typology-ridge-residence", label: "Ridge Residence", alt: "Ridge Residence corner deck facing the Shivalik ridge", aspect: 4 / 3, recommended: "1920 × 1440 .webp", plate: { kind: "ridge", palette: GOLD, light: { x: 0.65, y: 0.35 }, mist: 0.5, seed: 79 } },
  { id: "typology-sky-villa", label: "Sky Villa", alt: "Sky Villa double-height living pavilion at twilight", aspect: 4 / 3, recommended: "1920 × 1440 .webp", plate: { kind: "interior", palette: ["#0D1B33", "#2B3A52", "#8A6E52", "#D9B98A", "#F4E6CC"], light: { x: 0.5, y: 0.4 }, seed: 83 } },

  { id: "pillar-hydrotherapy", label: "Hydrotherapy", alt: "Thermal pool under a timber canopy", aspect: 4 / 5, recommended: "1200 × 1500 .webp", plate: { kind: "water", palette: LIMESTONE, light: { x: 0.5, y: 0.2 }, mist: 0.6, seed: 101 } },
  { id: "pillar-yoga-deck", label: "Yoga deck", alt: "Timber yoga deck facing the ridge at sunrise", aspect: 4 / 5, recommended: "1200 × 1500 .webp", plate: { kind: "ridge", palette: GOLD, light: { x: 0.3, y: 0.4 }, mist: 0.5, seed: 103 } },
  { id: "pillar-breathwork-library", label: "Breathwork library", alt: "A quiet library lined in cedar", aspect: 4 / 5, recommended: "1200 × 1500 .webp", plate: { kind: "interior", palette: ["#E8E2D6", "#C9B79C", "#8A6E52", "#4F3B2D", "#2A211B"], light: { x: 0.8, y: 0.2 }, seed: 107 } },
  { id: "pillar-forest-dining", label: "Forest dining", alt: "A dining pavilion among the trees", aspect: 4 / 5, recommended: "1200 × 1500 .webp", plate: { kind: "forest", palette: FOREST, light: { x: 0.5, y: 0.15 }, mist: 0.3, seed: 109 } },
  { id: "pillar-ayurveda-atelier", label: "Ayurveda atelier", alt: "Treatment room with lime-plaster walls", aspect: 4 / 5, recommended: "1200 × 1500 .webp", plate: { kind: "courtyard", palette: LIMESTONE, light: { x: 0.25, y: 0.25 }, seed: 113 } },
  { id: "pillar-orchard-trail", label: "Orchard trail", alt: "A path through the orchard", aspect: 4 / 5, recommended: "1200 × 1500 .webp", plate: { kind: "forest", palette: ["#E4E4D2", "#B5BD9C", "#7F8F68", "#55654A", "#2F3E35"], light: { x: 0.7, y: 0.2 }, mist: 0.4, seed: 127 } },

  { id: "tour-living-pavilion", label: "Living Pavilion", alt: "Living Pavilion", aspect: 16 / 10, recommended: "640 × 400 .webp thumbnail", plate: { kind: "interior", palette: ["#E7DFD0", "#CDB89A", "#9C8A78", "#5E4A3C", "#2B2520"], light: { x: 0.5, y: 0.2 }, seed: 131 } },
  { id: "tour-dining-atelier", label: "Dining Atelier", alt: "Dining & Culinary Atelier", aspect: 16 / 10, recommended: "640 × 400 .webp thumbnail", plate: { kind: "interior", palette: ["#EFE7DA", "#D8C9AF", "#B08D57", "#6F5A43", "#2B2520"], light: { x: 0.4, y: 0.2 }, seed: 137 } },
  { id: "tour-ridge-deck", label: "Ridge Deck", alt: "Ridge Deck", aspect: 16 / 10, recommended: "640 × 400 .webp thumbnail", plate: { kind: "ridge", palette: DAWN, light: { x: 0.6, y: 0.3 }, mist: 0.7, seed: 139 } },
  { id: "tour-master-sanctuary", label: "Master Sanctuary", alt: "Master Sanctuary Suite", aspect: 16 / 10, recommended: "640 × 400 .webp thumbnail", plate: { kind: "interior", palette: ["#F4F1EA", "#E8E2D6", "#A88B5D", "#4F3B2D", "#1C1B19"], light: { x: 0.3, y: 0.25 }, seed: 149 } },
  { id: "tour-spa-bath", label: "Spa Bath", alt: "Spa Bathroom", aspect: 16 / 10, recommended: "640 × 400 .webp thumbnail", plate: { kind: "courtyard", palette: LIMESTONE, light: { x: 0.5, y: 0.15 }, seed: 151 } },
  { id: "tour-meditation-alcove", label: "Meditation Alcove", alt: "Meditation Alcove", aspect: 16 / 10, recommended: "640 × 400 .webp thumbnail", plate: { kind: "interior", palette: ["#E8E2D6", "#C9B79C", "#8A5E3F", "#3B2C22", "#1C1B19"], light: { x: 0.7, y: 0.3 }, seed: 157 } },
] as const satisfies readonly AssetSlot[];

export type AssetSlotId = (typeof slots)[number]["id"];

export const assetSlots = {} as Record<AssetSlotId, AssetSlot>;
for (const slot of slots) assetSlots[slot.id] = slot;

export function getAsset(id: AssetSlotId): AssetSlot {
  return assetSlots[id];
}

/**
 * Logo placeholders cut from the brand deck (slide 3 navy, slide 2 gold) with transparent
 * backgrounds. Swap `src` for the client's vector files when supplied (logo.svg / logo-gold.svg).
 * Gold is reserved for the crest on navy grounds; use navy on light grounds.
 */
export const logo = {
  navy: { src: "/assets/logo-placeholder.png", width: 1200, height: 1070, alt: "Sukoon Residences" },
  gold: { src: "/assets/logo-placeholder-gold.png", width: 1200, height: 1069, alt: "Sukoon Residences" },
  placeholder: true,
  note: "Raster cut from Sukoon Branding.pdf. Replace with the client's SVG master.",
} as const;
