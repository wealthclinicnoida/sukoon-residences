/**
 * Photographic PBR texture sets and HDR environments stored under public/assets/3d/
 * (CC0, Poly Haven; logged in ASSET_CREDITS.md). Plain data, free of three.js, so the
 * credits and docs can import it without pulling the 3D bundle.
 *
 * Every set is 1024 × 1024, re-encoded from the 1K JPEGs as WebP. `sizeM` is the
 * real-world width one tile covers (from the asset's published dimensions), so the
 * metric UVs in components/three/geometry.ts tile each surface at true scale.
 *
 * The procedural worker textures (lib/texture-synth.ts) stay as the fallback: a preset
 * whose files fail to load quietly keeps its synthesised maps.
 */

export type PbrSetId =
  | "limestone"
  | "concrete"
  | "walnut"
  | "oak"
  | "grass"
  | "rock"
  | "earth"
  // Environment overhaul: bark, boulders, leaf litter, gravel, motor-court paving
  | "bark"
  | "mossyRock"
  | "litter"
  | "gravel"
  | "paving"
  // Interior finishes
  | "plaster"
  | "clay"
  | "linen"
  | "teak"
  | "leather";

export interface PbrSet {
  id: PbrSetId;
  /** Poly Haven slug (https://polyhaven.com/a/<slug>). */
  slug: string;
  label: string;
  /** Real-world tile width in metres. */
  sizeM: number;
  map: string;
  normal: string;
  /** Greyscale roughness map (every set ships one). */
  roughness?: string;
}

const T = "/assets/3d/textures";

function set(id: PbrSetId, slug: string, label: string, sizeM: number, withRoughness = true): PbrSet {
  return {
    id,
    slug,
    label,
    sizeM,
    map: `${T}/${slug}_diff_1k.webp`,
    normal: `${T}/${slug}_nor_gl_1k.webp`,
    roughness: withRoughness ? `${T}/${slug}_rough_1k.webp` : undefined,
  };
}

export const pbrSets: Record<PbrSetId, PbrSet> = {
  limestone: set("limestone", "sandstone_blocks_08", "Sandstone Blocks 08 (warm limestone cladding)", 3),
  concrete: set("concrete", "concrete", "Concrete (board-formed panels)", 4),
  walnut: set("walnut", "smoked_walnut_veneer", "Smoked Walnut Veneer (walnut, dark cedar)", 1),
  oak: set("oak", "oak_veneer_01", "Oak Veneer 01 (natural oak, pale ash)", 1.83),
  grass: set("grass", "leafy_grass", "Leafy Grass (terrain)", 2),
  rock: set("rock", "rock_face_03", "Rock Face 03 (terrain)", 2.7),
  earth: set("earth", "forest_ground_04", "Forest Ground 04 (terrain)", 3.15),
  bark: set("bark", "pine_bark", "Pine Bark (chir and deodar trunks)", 1),
  mossyRock: set("mossyRock", "mossy_rock", "Mossy Rock (boulders, outcrops)", 2),
  litter: set("litter", "forest_leaves_04", "Forest Leaves 04 (needle and leaf litter)", 2),
  gravel: set("gravel", "leaf_scattered_gravel", "Leaf Scattered Gravel (paths, verges)", 2),
  paving: set("paving", "slate_driveway", "Slate Driveway (Kota stone motor court)", 2.5),
  plaster: set("plaster", "white_plaster_02", "White Plaster 02 (limewash, ceilings)", 2),
  clay: set("clay", "clay_plaster", "Clay Plaster (textured clay walls)", 2),
  linen: set("linen", "rough_linen", "Rough Linen (upholstery; diffuse desaturated)", 0.5),
  teak: set("teak", "teak_veneer", "Teak Veneer (terrace decking)", 1.2),
  leather: set("leather", "fabric_leather_02", "Fabric Leather 02 (saddle leather)", 0.5),
};

export type HdriId = "sky" | "day" | "low" | "studio";

export interface HdriAsset {
  id: HdriId;
  slug: string;
  label: string;
  /** 1024 × 512 Radiance .hdr, loaded with three's HDRLoader and prefiltered by PMREM. */
  url: string;
}

export const hdris: Record<HdriId, HdriAsset> = {
  sky: { id: "sky", slug: "overcast_soil_puresky", label: "Overcast Soil (Pure Sky)", url: "/assets/3d/hdri/overcast_soil_puresky_1k.hdr" },
  /** High sun: broken cumulus, sun at about 48 degrees. */
  day: { id: "day", slug: "kloofendal_48d_partly_cloudy_puresky", label: "Kloofendal 48d Partly Cloudy (Pure Sky)", url: "/assets/3d/hdri/kloofendal_48d_partly_cloudy_puresky_1k.hdr" },
  /** Low sun: a clear sky with the sun about 6 degrees up (golden hour). */
  low: { id: "low", slug: "syferfontein_6d_clear_puresky", label: "Syferfontein 6d Clear (Pure Sky)", url: "/assets/3d/hdri/syferfontein_6d_clear_puresky_1k.hdr" },
  studio: { id: "studio", slug: "studio_small_09", label: "Studio Small 09", url: "/assets/3d/hdri/studio_small_09_1k.hdr" },
};
