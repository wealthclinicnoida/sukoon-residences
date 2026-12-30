/**
 * Physical material presets shared by the exterior, the tours and the studio.
 * Textured presets reference a procedural `TextureKind`; untextured ones are
 * plain PBR (metals, glass, emissive). Values are tuned for MeshPhysicalMaterial.
 *
 * Presets with a `pbr` binding use the photographic CC0 sets in lib/pbr-sets.ts
 * (map, normal, roughness) and keep their procedural texture as the fallback.
 */
import type { PbrSetId } from "@/lib/pbr-sets";
import type { TextureKind } from "@/lib/texture-synth";

export type MaterialPresetId =
  // Floors
  | "floor-travertine"
  | "floor-oak"
  | "floor-river-stone"
  | "floor-terrazzo"
  // Walls
  | "wall-limewash"
  | "wall-clay"
  | "wall-fluted-timber"
  | "wall-sage-plaster"
  // Ceilings
  | "ceiling-plaster"
  | "ceiling-cedar"
  // Upholstery
  | "fabric-linen"
  | "fabric-boucle"
  | "fabric-saddle-leather"
  | "fabric-charcoal-linen"
  // Tables and casegoods
  | "stone-travertine-block"
  | "wood-walnut"
  | "wood-ash"
  // Rugs
  | "rug-jute"
  | "rug-wool-abstract"
  // Architecture and exterior
  | "stone-basalt"
  | "facade-limestone"
  | "facade-cedar"
  | "concrete-board"
  | "pool-water"
  | "paving-slate"
  | "deck-teak"
  | "mulch-gravel"
  // Untextured
  | "metal-brushed-brass"
  | "metal-matte-bronze"
  | "glass-clear"
  | "glass-warm-glow";

/** Photographic texture binding: which CC0 set, and how to grade it to the preset. */
export interface PbrBinding {
  set: PbrSetId;
  /** Linear RGB multiplier applied to the photographed albedo (matches the preset colour). */
  tint: [number, number, number];
  /** Scalar on the roughness map. Default 1. */
  roughness?: number;
  /** Normal-map strength. Default 1. */
  normalScale?: number;
}

export interface MaterialPreset {
  id: MaterialPresetId;
  label: string;
  /** Procedural texture source; omitted for untextured presets. */
  texture?: TextureKind;
  /** Base colour. Tints the texture when present, otherwise the flat colour. */
  color: string;
  /** Real-world size covered by one texture tile, metres [u, v]. */
  tileSizeM?: [number, number];
  roughness: number;
  metalness: number;
  bumpScale?: number;
  /** Fabric sheen (MeshPhysicalMaterial.sheen). */
  sheen?: number;
  clearcoat?: number;
  /** Glass transmission. */
  transmission?: number;
  emissive?: string;
  emissiveIntensity?: number;
  pbr?: PbrBinding;
}

const presets: MaterialPreset[] = [
  { id: "floor-travertine", label: "Honed Italian Travertine", texture: "travertine", color: "#D8C9AF", tileSizeM: [1.2, 1.2], roughness: 0.55, metalness: 0, bumpScale: 0.6 },
  { id: "floor-oak", label: "Wide-Plank European Oak", texture: "oak", color: "#B48C5F", tileSizeM: [2.4, 1.2], roughness: 0.56, metalness: 0, bumpScale: 0.5, clearcoat: 0.08, pbr: { set: "oak", tint: [1.27, 1.25, 1.19], roughness: 0.85 } },
  { id: "floor-river-stone", label: "River Stone Matte (Kota)", texture: "river-stone", color: "#6E766F", tileSizeM: [0.6, 0.6], roughness: 0.68, metalness: 0, bumpScale: 0.4 },
  { id: "floor-terrazzo", label: "Terrazzo Alabaster", texture: "terrazzo", color: "#ECE6DA", tileSizeM: [1.0, 1.0], roughness: 0.45, metalness: 0, bumpScale: 0.2, clearcoat: 0.2 },

  { id: "wall-limewash", label: "Limewash, Warm Chalk", texture: "limewash", color: "#E7DFD0", tileSizeM: [2.5, 2.5], roughness: 0.9, metalness: 0, bumpScale: 0.6, pbr: { set: "plaster", tint: [2.75, 2.8, 3.0], normalScale: 0.45 } },
  { id: "wall-clay", label: "Textured Clay", texture: "clay", color: "#C2A68E", tileSizeM: [1.8, 1.8], roughness: 0.93, metalness: 0, bumpScale: 1.2, pbr: { set: "clay", tint: [3.0, 3.5, 5.4], normalScale: 0.9 } },
  { id: "wall-fluted-timber", label: "Fluted Timber Slats, Smoked Walnut", texture: "fluted-timber", color: "#4F3B2D", tileSizeM: [0.7, 0.7], roughness: 0.56, metalness: 0, bumpScale: 2.4 },
  { id: "wall-sage-plaster", label: "Muted Sage Plaster", texture: "sage-plaster", color: "#A9B09C", tileSizeM: [2.5, 2.5], roughness: 0.86, metalness: 0, bumpScale: 0.5, pbr: { set: "plaster", tint: [1.42, 1.72, 1.64], normalScale: 0.45 } },

  { id: "ceiling-plaster", label: "Smooth Plaster", texture: "limewash", color: "#EFEAE0", tileSizeM: [4, 4], roughness: 0.92, metalness: 0, bumpScale: 0.15, pbr: { set: "plaster", tint: [3.0, 3.15, 3.45], normalScale: 0.2 } },
  { id: "ceiling-cedar", label: "Exposed Cedar", texture: "walnut", color: "#8A5E3F", tileSizeM: [2.4, 1.2], roughness: 0.6, metalness: 0, bumpScale: 0.4, pbr: { set: "walnut", tint: [0.51, 0.344, 0.238] } },

  { id: "fabric-linen", label: "Oat Linen", texture: "linen", color: "#CFC3AD", tileSizeM: [0.25, 0.25], roughness: 0.92, metalness: 0, bumpScale: 0.4, sheen: 0.4, pbr: { set: "linen", tint: [1.58, 1.4, 1.08], normalScale: 0.6 } },
  { id: "fabric-boucle", label: "Cream Bouclé", texture: "boucle", color: "#EEE7DA", tileSizeM: [0.35, 0.35], roughness: 0.96, metalness: 0, bumpScale: 1, sheen: 0.6 },
  { id: "fabric-saddle-leather", label: "Saddle Leather", texture: "leather", color: "#8A5A3B", tileSizeM: [0.5, 0.5], roughness: 0.5, metalness: 0, bumpScale: 0.3, clearcoat: 0.15, pbr: { set: "leather", tint: [1.15, 1.3, 3.6], roughness: 0.75, normalScale: 0.7 } },
  { id: "fabric-charcoal-linen", label: "Charcoal Linen", texture: "linen", color: "#46443F", tileSizeM: [0.25, 0.25], roughness: 0.94, metalness: 0, bumpScale: 0.4, sheen: 0.3, pbr: { set: "linen", tint: [0.16, 0.15, 0.13], normalScale: 0.6 } },

  { id: "stone-travertine-block", label: "Monolithic Travertine", texture: "travertine", color: "#D3C2A5", tileSizeM: [0.9, 0.9], roughness: 0.5, metalness: 0, bumpScale: 0.5 },
  { id: "wood-walnut", label: "Sculpted Walnut", texture: "walnut", color: "#5B4131", tileSizeM: [1.2, 0.6], roughness: 0.48, metalness: 0, bumpScale: 0.3, clearcoat: 0.12, pbr: { set: "walnut", tint: [0.21, 0.162, 0.147], roughness: 0.9 } },
  { id: "wood-ash", label: "Pale Ash", texture: "ash", color: "#D4C2A3", tileSizeM: [1.2, 0.6], roughness: 0.6, metalness: 0, bumpScale: 0.3, pbr: { set: "oak", tint: [1.8, 2.2, 2.8] } },

  { id: "rug-jute", label: "Hand-Knotted Jute", texture: "jute", color: "#B39B73", tileSizeM: [0.6, 0.6], roughness: 1, metalness: 0, bumpScale: 1.4 },
  { id: "rug-wool-abstract", label: "Wool Abstract", texture: "wool", color: "#DCD1BF", tileSizeM: [2.4, 2.4], roughness: 1, metalness: 0, bumpScale: 0.6, sheen: 0.5 },

  { id: "stone-basalt", label: "Flamed Basalt", texture: "basalt", color: "#2C2E30", tileSizeM: [1.2, 1.2], roughness: 0.62, metalness: 0, bumpScale: 0.4 },
  { id: "facade-limestone", label: "Limestone Cladding", texture: "travertine", color: "#E2D6C2", tileSizeM: [3, 3], roughness: 0.7, metalness: 0, bumpScale: 0.4, pbr: { set: "limestone", tint: [2.0, 2.15, 2.5] } },
  { id: "facade-cedar", label: "Dark Cedar Louvres", texture: "fluted-timber", color: "#3B2C22", tileSizeM: [1.2, 1.2], roughness: 0.62, metalness: 0, bumpScale: 1.5, pbr: { set: "walnut", tint: [0.1, 0.085, 0.082], roughness: 0.95 } },
  { id: "concrete-board", label: "Board-Formed Concrete", texture: "concrete", color: "#B4AFA5", tileSizeM: [3, 3], roughness: 0.86, metalness: 0, bumpScale: 0.6, pbr: { set: "concrete", tint: [2.1, 2.25, 2.6] } },
  { id: "pool-water", label: "Infinity Pool Water", texture: "water", color: "#2F5F66", tileSizeM: [4, 4], roughness: 0.03, metalness: 0, clearcoat: 1 },
  { id: "paving-slate", label: "Split Slate Setts, Motor Court", texture: "river-stone", color: "#5F625B", tileSizeM: [2.5, 2.5], roughness: 0.8, metalness: 0, bumpScale: 0.6, pbr: { set: "paving", tint: [1.5, 1.66, 1.62] } },
  { id: "deck-teak", label: "Oiled Teak Decking", texture: "oak", color: "#8C6446", tileSizeM: [1.2, 1.2], roughness: 0.62, metalness: 0, bumpScale: 0.4, pbr: { set: "teak", tint: [0.66, 0.6, 0.62], roughness: 0.9, normalScale: 0.8 } },
  { id: "mulch-gravel", label: "Leaf-Scattered Gravel Mulch", texture: "river-stone", color: "#5A4A3C", tileSizeM: [2, 2], roughness: 0.95, metalness: 0, bumpScale: 0.6, pbr: { set: "gravel", tint: [1.3, 1.33, 1.29], normalScale: 0.8 } },

  { id: "metal-brushed-brass", label: "Brushed Antique Brass", color: "#B08D57", roughness: 0.34, metalness: 1 },
  { id: "metal-matte-bronze", label: "Matte Bronze", color: "#6F5A43", roughness: 0.55, metalness: 1 },
  { id: "glass-clear", label: "Low-Iron Glass", color: "#E8F0F0", roughness: 0.02, metalness: 0, transmission: 0.95 },
  { id: "glass-warm-glow", label: "Backlit Glazing", color: "#F1D9B0", roughness: 0.2, metalness: 0, emissive: "#F4C98A", emissiveIntensity: 1.4 },
];

export const materialPresets = Object.fromEntries(presets.map((p) => [p.id, p])) as Record<MaterialPresetId, MaterialPreset>;

export function getMaterialPreset(id: MaterialPresetId): MaterialPreset {
  return materialPresets[id];
}
