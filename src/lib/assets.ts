/**
 * Every static image slot on the site, in one place.
 *
 * Each slot points at a local, free-licence placeholder photograph (public/assets/photos, credited
 * in ASSET_CREDITS.md) and keeps a procedural plate as the fallback when `src` is removed.
 * To replace a placeholder with a client render, overwrite the file (same name and aspect) and
 * update or drop its `credit`. See ASSET_REPLACEMENT_GUIDE.md.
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

export interface PhotoCredit {
  author: string;
  source: "Unsplash" | "Wikimedia Commons";
  license: "Unsplash License" | "CC BY 4.0" | "CC BY-SA 4.0";
  /** Source page the file was downloaded from. */
  url: string;
  /** Set when the file is an edited derivative (crop excluded). */
  modified?: string;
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
  /** Licence record for the current placeholder photograph (see ASSET_CREDITS.md). */
  credit?: PhotoCredit;
  plate: PlateSpec;
}

const DAWN = ["#B9C4CF", "#9AA6B2", "#7D8A93", "#5E6B6A", "#3E4A44"] as const;
const GOLD = ["#E9C9A3", "#C9A98A", "#9C8A78", "#6E665A", "#3F3B33"] as const;
const NAVY = ["#071224", "#0D1B33", "#1A2A45", "#2B3A52", "#3C4A5E"] as const;
const FOREST = ["#C8D0C2", "#8E9C88", "#5F7160", "#3E5143", "#2F3E35"] as const;
const LIMESTONE = ["#F4F1EA", "#E8E2D6", "#D8CDB9", "#B9AA92", "#807A64"] as const;

const UNSPLASH = "Unsplash License" as const;
const u = (author: string, url: string, modified?: string): PhotoCredit => ({ author, source: "Unsplash", license: UNSPLASH, url, ...(modified ? { modified } : {}) });
const wc = (author: string, license: "CC BY 4.0" | "CC BY-SA 4.0", url: string, modified?: string): PhotoCredit => ({ author, source: "Wikimedia Commons", license, url, ...(modified ? { modified } : {}) });

/** Licence deeds, for attribution links. */
export const LICENCE_URL: Record<PhotoCredit["license"], string> = {
  "Unsplash License": "https://unsplash.com/license",
  "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
  "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
};

const SHIVALIKS = wc("Timothy A. Gonsalves", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Shivaliks_Himalayas_Aerial_Dehaze_Himachal_Feb20_R16_02827.jpg");
const LIVING_ROOM = "https://unsplash.com/photos/modern-living-room-with-large-windows-overlooking-garden-BOYGjCdPx9o";
const P = "/assets/photos";

const slots = [
  { id: "hero", label: "Hero", alt: "Layered Shivalik ridges in morning haze, the snow line of the Great Himalaya beyond", aspect: 16 / 9, recommended: "3840 × 2160 .webp (hero render or drone still)", src: `${P}/hero.webp`, credit: SHIVALIKS, plate: { kind: "ridge", palette: DAWN, light: { x: 0.72, y: 0.3 }, mist: 0.7, seed: 11 } },
  { id: "manifesto", label: "Manifesto", alt: "A timber-lined glass pavilion under a deep roof overhang, opening onto a wooded slope", aspect: 4 / 5, recommended: "1600 × 2000 .webp (architectural detail)", src: `${P}/manifesto.webp`, credit: u("Johannes Sejer", "https://unsplash.com/photos/modern-house-with-large-windows-overlooking-forest-lHq7CTK3t6U"), plate: { kind: "forest", palette: FOREST, light: { x: 0.3, y: 0.2 }, mist: 0.4, seed: 23 } },
  { id: "pause-courtyard", label: "Pause band", alt: "An infinity pool's still edge meeting a green valley and a far mountain wall", aspect: 21 / 9, recommended: "3840 × 1646 .webp (courtyard or water still)", src: `${P}/pause-courtyard.webp`, credit: u("Andreas Conrad", "https://unsplash.com/photos/infinity-pool-overlooking-the-dolomites-pCZSCG60oYQ"), plate: { kind: "water", palette: GOLD, light: { x: 0.5, y: 0.25 }, mist: 0.5, seed: 37 } },
  { id: "studio-before", label: "Studio before", alt: "A calm living room of oak-framed glass, linen and walnut, graded in the Japandi Teak mood", aspect: 16 / 10, recommended: "2400 × 1500 .webp (interior render)", src: `${P}/studio-before.webp`, credit: u("Clay Banks", LIVING_ROOM, "Tone-graded (Japandi Teak Mood)"), plate: { kind: "interior", palette: ["#E7DFD0", "#CDB89A", "#B48C5F", "#7A6048", "#3F3328"], light: { x: 0.2, y: 0.3 }, floor: "planks", seed: 41 } },
  { id: "studio-after", label: "Studio after", alt: "The same living room, same camera, graded in the Wabi-Sabi Travertine mood", aspect: 16 / 10, recommended: "2400 × 1500 .webp (interior render, same camera)", src: `${P}/studio-after.webp`, credit: u("Clay Banks", LIVING_ROOM, "Tone-graded (Wabi-Sabi Travertine Mood)"), plate: { kind: "interior", palette: ["#EFE7DA", "#D8C9AF", "#C2A68E", "#B07B5B", "#5E4A3C"], light: { x: 0.2, y: 0.3 }, floor: "slabs", seed: 41 } },
  { id: "closing", label: "Closing band", alt: "Mountain flanks dissolving into cloud at dusk", aspect: 16 / 9, recommended: "3840 × 2160 .webp", src: `${P}/closing.webp`, credit: u("Santanu Deb", "https://unsplash.com/photos/dark-mountain-peaks-shrouded-in-mist-and-clouds-5VKZ7ncEU48"), plate: { kind: "ridge", palette: NAVY, light: { x: 0.5, y: 0.6 }, mist: 0.5, seed: 53 } },
  { id: "og-default", label: "Open Graph", alt: "Layered Himalayan foothills in morning haze", aspect: 1200 / 630, recommended: "1200 × 630 .jpg", src: `${P}/og-default.jpg`, credit: SHIVALIKS, plate: { kind: "ridge", palette: DAWN, light: { x: 0.7, y: 0.35 }, mist: 0.6, seed: 61 } },

  { id: "typology-forest-suite", label: "Forest Suite", alt: "A timber-lined living and dining room opening onto a forested slope", aspect: 4 / 3, recommended: "1920 × 1440 .webp", src: `${P}/typology-forest-suite.webp`, credit: u("Lachlan Wang", "https://unsplash.com/photos/vPLaL8HXkno"), plate: { kind: "forest", palette: FOREST, light: { x: 0.6, y: 0.2 }, mist: 0.3, seed: 71 } },
  { id: "typology-riverfront-sanctuary", label: "Riverfront Sanctuary", alt: "A calm living room with a run of tall windows onto open country", aspect: 4 / 3, recommended: "1920 × 1440 .webp", src: `${P}/typology-riverfront-sanctuary.webp`, credit: u("Clay Banks", "https://unsplash.com/photos/mPWyHHHhyEo"), plate: { kind: "water", palette: DAWN, light: { x: 0.4, y: 0.3 }, mist: 0.5, seed: 73 } },
  { id: "typology-ridge-residence", label: "Ridge Residence", alt: "A low sofa facing a timber balcony and snow-dusted ridges", aspect: 4 / 3, recommended: "1920 × 1440 .webp", src: `${P}/typology-ridge-residence.webp`, credit: u("Andreas Conrad", "https://unsplash.com/photos/Xs_SejNp_ew"), plate: { kind: "ridge", palette: GOLD, light: { x: 0.65, y: 0.35 }, mist: 0.5, seed: 79 } },
  { id: "typology-sky-villa", label: "Sky Villa", alt: "A vaulted timber living and dining room with a central hearth and mountain views", aspect: 4 / 3, recommended: "1920 × 1440 .webp", src: `${P}/typology-sky-villa.webp`, credit: u("Valentin Ducrettet", "https://unsplash.com/photos/gdhAPf_kZ14"), plate: { kind: "interior", palette: ["#0D1B33", "#2B3A52", "#8A6E52", "#D9B98A", "#F4E6CC"], light: { x: 0.5, y: 0.4 }, seed: 83 } },

  { id: "pillar-hydrotherapy", label: "Hydrotherapy", alt: "A terraced infinity pool among planting, mountains beyond", aspect: 4 / 5, recommended: "1200 × 1500 .webp", src: `${P}/pillar-hydrotherapy.webp`, credit: u("Pavel Gromov", "https://unsplash.com/photos/infinity-pool-overlooking-mountains-at-a-modern-luxury-resort-R4zdwYplZJ4"), plate: { kind: "water", palette: LIMESTONE, light: { x: 0.5, y: 0.2 }, mist: 0.6, seed: 101 } },
  { id: "pillar-yoga-deck", label: "Yoga deck", alt: "A seated twist on a timber deck facing snow-capped peaks", aspect: 4 / 5, recommended: "1200 × 1500 .webp", src: `${P}/pillar-yoga-deck.webp`, credit: u("madison lavern", "https://unsplash.com/photos/P7lvG75V6V4"), plate: { kind: "ridge", palette: GOLD, light: { x: 0.3, y: 0.4 }, mist: 0.5, seed: 103 } },
  { id: "pillar-breathwork-library", label: "Breathwork library", alt: "A reading nook under a window, framed by floor-to-ceiling timber shelves", aspect: 4 / 5, recommended: "1200 × 1500 .webp", src: `${P}/pillar-breathwork-library.webp`, credit: u("Clay Banks", "https://unsplash.com/photos/z_DkoUqgx6M"), plate: { kind: "interior", palette: ["#E8E2D6", "#C9B79C", "#8A6E52", "#4F3B2D", "#2A211B"], light: { x: 0.8, y: 0.2 }, seed: 107 } },
  { id: "pillar-forest-dining", label: "Forest dining", alt: "A timber table in a clearing under tall trees", aspect: 4 / 5, recommended: "1200 × 1500 .webp", src: `${P}/pillar-forest-dining.webp`, credit: u("Lee Milo", "https://unsplash.com/photos/wooden-picnic-table-in-a-forest-setting-iDeNJ57PnoE"), plate: { kind: "forest", palette: FOREST, light: { x: 0.5, y: 0.15 }, mist: 0.3, seed: 109 } },
  { id: "pillar-ayurveda-atelier", label: "Ayurveda atelier", alt: "Warm oil drawn from an amber dropper bottle into the palm", aspect: 4 / 5, recommended: "1200 × 1500 .webp", src: `${P}/pillar-ayurveda-atelier.webp`, credit: u("Christin Hume", "https://unsplash.com/photos/person-holding-amber-glass-bottle-0MoF-Fe0w0A"), plate: { kind: "courtyard", palette: LIMESTONE, light: { x: 0.25, y: 0.25 }, seed: 113 } },
  { id: "pillar-orchard-trail", label: "Orchard trail", alt: "A sunlit path between old orchard trees", aspect: 4 / 5, recommended: "1200 × 1500 .webp", src: `${P}/pillar-orchard-trail.webp`, credit: u("Nikita Pishchugin", "https://unsplash.com/photos/a-path-through-a-sunlit-orchard-with-fallen-leaves-dxhryQvsHOg"), plate: { kind: "forest", palette: ["#E4E4D2", "#B5BD9C", "#7F8F68", "#55654A", "#2F3E35"], light: { x: 0.7, y: 0.2 }, mist: 0.4, seed: 127 } },

  { id: "tour-living-pavilion", label: "Living Pavilion", alt: "Living Pavilion: a glazed living room opening to a terrace and the hills", aspect: 16 / 10, recommended: "1280 × 800 .webp (scene-strip thumbnail and full-screen WebGL fallback)", src: `${P}/tour-living-pavilion.webp`, credit: u("Maverick Frame", "https://unsplash.com/photos/tRQGuk9YvEA"), plate: { kind: "interior", palette: ["#E7DFD0", "#CDB89A", "#9C8A78", "#5E4A3C", "#2B2520"], light: { x: 0.5, y: 0.2 }, seed: 131 } },
  { id: "tour-dining-atelier", label: "Dining Atelier", alt: "Dining & Culinary Atelier: a long oak table beneath clerestory windows", aspect: 16 / 10, recommended: "1280 × 800 .webp (scene-strip thumbnail and full-screen WebGL fallback)", src: `${P}/tour-dining-atelier.webp`, credit: u("Clay Banks", "https://unsplash.com/photos/y8j0gmhtS-4"), plate: { kind: "interior", palette: ["#EFE7DA", "#D8C9AF", "#B08D57", "#6F5A43", "#2B2520"], light: { x: 0.4, y: 0.2 }, seed: 137 } },
  { id: "tour-ridge-deck", label: "Ridge Deck", alt: "Ridge Deck: an outdoor lounge and plunge pool above a mountain valley", aspect: 16 / 10, recommended: "1280 × 800 .webp (scene-strip thumbnail and full-screen WebGL fallback)", src: `${P}/tour-ridge-deck.webp`, credit: u("Andreas Conrad", "https://unsplash.com/photos/outdoor-sofa-on-deck-with-mountain-view-hcegZddT1Kc"), plate: { kind: "ridge", palette: DAWN, light: { x: 0.6, y: 0.3 }, mist: 0.7, seed: 139 } },
  { id: "tour-master-sanctuary", label: "Master Sanctuary", alt: "Master Sanctuary Suite: linen cushions on a bed beside a deep window", aspect: 16 / 10, recommended: "1280 × 800 .webp (scene-strip thumbnail and full-screen WebGL fallback)", src: `${P}/tour-master-sanctuary.webp`, credit: u("Clay Banks", "https://unsplash.com/photos/open-book-on-cozy-window-seat-sqggboKNcjU"), plate: { kind: "interior", palette: ["#F4F1EA", "#E8E2D6", "#A88B5D", "#4F3B2D", "#1C1B19"], light: { x: 0.3, y: 0.25 }, seed: 149 } },
  { id: "tour-spa-bath", label: "Spa Bath", alt: "Spa Bathroom: a freestanding tub, stone basins and an oak vanity", aspect: 16 / 10, recommended: "1280 × 800 .webp (scene-strip thumbnail and full-screen WebGL fallback)", src: `${P}/tour-spa-bath.webp`, credit: u("Clay Banks", "https://unsplash.com/photos/j7Uv1Y_A7dY"), plate: { kind: "courtyard", palette: LIMESTONE, light: { x: 0.5, y: 0.15 }, seed: 151 } },
  { id: "tour-meditation-alcove", label: "Meditation Alcove", alt: "Meditation Alcove: a round window onto green leaves above a tatami floor", aspect: 16 / 10, recommended: "1280 × 800 .webp (scene-strip thumbnail and full-screen WebGL fallback)", src: `${P}/tour-meditation-alcove.webp`, credit: u("Sunao Noguchi", "https://unsplash.com/photos/traditional-japanese-room-with-circular-window-overlooking-lush-greenery-6aem_R8-nPw"), plate: { kind: "interior", palette: ["#E8E2D6", "#C9B79C", "#8A5E3F", "#3B2C22", "#1C1B19"], light: { x: 0.7, y: 0.3 }, seed: 157 } },

  { id: "view-dawn-mist", label: "05:45 · Dawn Mist", alt: "Ridge after ridge fading into dawn mist", aspect: 21 / 9, recommended: "3840 × 1646 .webp (plot-verified view, dawn)", src: `${P}/view-dawn-mist.webp`, credit: u("Sushanta Rokka", "https://unsplash.com/photos/misty-mountain-range-under-a-clear-blue-sky-_zjP5PcwK38"), plate: { kind: "ridge", palette: DAWN, light: { x: 0.7, y: 0.3 }, mist: 0.8, seed: 211 } },
  { id: "view-clear-ridge", label: "11:00 · Clear Ridge", alt: "Blue ridgelines rising to the Nanda Devi massif in clear late-morning light", aspect: 21 / 9, recommended: "3840 × 1646 .webp (plot-verified view, late morning)", src: `${P}/view-clear-ridge.webp`, credit: wc("Ashwani Kumar", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Nanda_Devi_peak.jpg"), plate: { kind: "ridge", palette: DAWN, light: { x: 0.5, y: 0.2 }, mist: 0.3, seed: 223 } },
  { id: "view-golden-valley", label: "17:30 · Golden Valley", alt: "Alpenglow on a long Himalayan range above darkening valleys", aspect: 21 / 9, recommended: "3840 × 1646 .webp (plot-verified view, evening)", src: `${P}/view-golden-valley.webp`, credit: wc("Shivam Maini", "CC BY 4.0", "https://commons.wikimedia.org/wiki/File:Panorama_showing_Alpenglow_on_Himalayan_Peaks.jpg"), plate: { kind: "ridge", palette: GOLD, light: { x: 0.4, y: 0.4 }, mist: 0.5, seed: 227 } },
  { id: "view-blue-hour", label: "20:30 · Blue Hour", alt: "Last light on a snow massif under a deep blue sky", aspect: 21 / 9, recommended: "3840 × 1646 .webp (plot-verified view, blue hour)", src: `${P}/view-blue-hour.webp`, credit: u("Embla Voss", "https://unsplash.com/photos/a-snow-covered-mountain-with-a-blue-sky-in-the-background-1MpOowQFfn0"), plate: { kind: "ridge", palette: NAVY, light: { x: 0.5, y: 0.5 }, mist: 0.4, seed: 229 } },
] as const satisfies readonly AssetSlot[];

export type AssetSlotId = (typeof slots)[number]["id"];

export const assetSlots = {} as Record<AssetSlotId, AssetSlot>;
for (const slot of slots) assetSlots[slot.id] = slot;

export function getAsset(id: AssetSlotId): AssetSlot {
  return assetSlots[id];
}

/**
 * Real Himalayan panorama (wide cylindrical, ~3.4:1) wrapped behind the ridges and outside the
 * windows of the /explore tour. Placeholder until a survey-verified panorama from the plot exists.
 */
export const valleyPanorama = {
  src: "/assets/tours/valley-panorama.webp",
  fallback: "/assets/tours/valley-panorama.jpg",
  width: 4096,
  height: 1190,
  credit: wc(
    "Harshit SR (derivative: UnpetitproleX)",
    "CC BY-SA 4.0",
    "https://commons.wikimedia.org/wiki/File:Panorama_of_Himalayas_from_Ranikhet,_Uttarakhand,_India.jpg",
    "Resized; sky keyed to transparency; colour-graded live by lighting mood",
  ),
} as const;

/** Every licence record in use, one per source photograph, for the site's image-credit list. */
export function photoCredits(): PhotoCredit[] {
  const seen = new Map<string, PhotoCredit>();
  for (const slot of Object.values(assetSlots) as AssetSlot[]) {
    if (slot.credit && !seen.has(slot.credit.url)) seen.set(slot.credit.url, { ...slot.credit, modified: undefined });
  }
  seen.set(valleyPanorama.credit.url, valleyPanorama.credit);
  return [...seen.values()];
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

/**
 * The preloader's crest textures, generated from `logo.gold` by scripts/build-intro-crest.py
 * (re-run it when the crest changes): the crest itself (alpha pixel-identical, colour WebP q92)
 * and the draw-time map the reveal shader lights the lotus medallions by.
 */
export const introCrest = {
  crest: "/assets/intro/crest-gold.webp",
  draw: "/assets/intro/crest-draw.webp",
} as const;
