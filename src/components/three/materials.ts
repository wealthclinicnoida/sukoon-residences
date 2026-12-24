/**
 * Cached MeshPhysicalMaterials built from the presets in src/data/materials.ts.
 *
 * Geometry in these scenes carries METRIC UVs (1 UV unit = 1 metre, see geometry.ts),
 * so each preset needs exactly one texture repeat (1 / tileSizeM) and one material
 * can dress a surface of any size. Materials render immediately in their flat preset
 * colour; the procedural texture set arrives from the worker pool and is attached to
 * every variant of that preset in place (no React re-render).
 *
 * Variants (e.g. one per building level) are separate instances sharing the same GPU
 * textures, so their opacity can animate independently.
 */
import * as THREE from "three";
import { getMaterialPreset, type MaterialPreset, type MaterialPresetId } from "@/data/materials";
import { loadTextureSet } from "@/lib/texture-client";
import type { TextureSet } from "@/lib/textures";

const HERO_SIZE: ReadonlySet<MaterialPresetId> = new Set(["floor-travertine", "floor-oak", "floor-river-stone", "floor-terrazzo", "wall-limewash", "wall-fluted-timber", "facade-limestone", "pool-water"]);

const materials = new Map<string, THREE.MeshPhysicalMaterial>();
const variantsByPreset = new Map<MaterialPresetId, Set<THREE.MeshPhysicalMaterial>>();
const texturesByPreset = new Map<MaterialPresetId, TextureSet>();
const requestedPresets = new Set<MaterialPresetId>();
const custom = new Map<string, THREE.Material>();

function hashSeed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (h >>> 0) % 997;
}

function applyTextures(preset: MaterialPreset, material: THREE.MeshPhysicalMaterial, set: TextureSet) {
  material.map = set.map;
  material.roughnessMap = set.roughnessMap;
  material.bumpMap = set.normalMap ? null : set.bumpMap;
  material.bumpScale = preset.bumpScale ?? 0.5;
  material.normalMap = set.normalMap ?? null;
  if (set.normalMap) material.normalScale.set(0.6, 0.6);
  // The texture is synthesised in the preset colour, so the material colour goes neutral.
  material.color.set("#ffffff");
  material.roughness = Math.min(1, preset.roughness + 0.35);
  material.needsUpdate = true;
}

function requestTextures(preset: MaterialPreset) {
  if (!preset.texture || requestedPresets.has(preset.id)) return;
  requestedPresets.add(preset.id);
  const tile = preset.tileSizeM ?? [1, 1];
  loadTextureSet(preset.texture, {
    size: HERO_SIZE.has(preset.id) ? 512 : 256,
    seed: hashSeed(preset.id),
    tint: preset.color,
    normals: preset.texture === "water" || preset.texture === "fluted-timber",
  })
    .then((set) => {
      if (!requestedPresets.has(preset.id)) return; // Disposed meanwhile.
      for (const tex of [set.map, set.roughnessMap, set.bumpMap, set.normalMap]) tex?.repeat.set(1 / tile[0], 1 / tile[1]);
      texturesByPreset.set(preset.id, set);
      for (const material of variantsByPreset.get(preset.id) ?? []) applyTextures(preset, material, set);
    })
    .catch(() => {
      // Flat preset colour stays: the scene still reads correctly without the texture.
    });
}

function build(preset: MaterialPreset): THREE.MeshPhysicalMaterial {
  const material = new THREE.MeshPhysicalMaterial({
    color: preset.color,
    roughness: preset.roughness,
    metalness: preset.metalness,
    clearcoat: preset.clearcoat ?? 0,
    clearcoatRoughness: 0.35,
    sheen: preset.sheen ?? 0,
    sheenRoughness: 0.8,
    sheenColor: new THREE.Color(preset.color).multiplyScalar(1.15),
    envMapIntensity: 1,
  });
  if (preset.emissive) {
    material.emissive.set(preset.emissive);
    material.emissiveIntensity = preset.emissiveIntensity ?? 1;
  }
  if (preset.transmission !== undefined) {
    // Real transmission costs a second scene pass; a thin reflective sheet reads the same here.
    material.transparent = true;
    material.opacity = 0.14;
    material.depthWrite = false;
    material.side = THREE.DoubleSide;
    material.envMapIntensity = 1.6;
  }
  return material;
}

/** Shared material for a preset. `variant` gives an independent instance (own opacity), sharing textures. */
export function presetMaterial(id: MaterialPresetId, variant = "base"): THREE.MeshPhysicalMaterial {
  const key = `${id}|${variant}`;
  const existing = materials.get(key);
  if (existing) return existing;
  const preset = getMaterialPreset(id);
  const material = build(preset);
  materials.set(key, material);
  let set = variantsByPreset.get(id);
  if (!set) variantsByPreset.set(id, (set = new Set()));
  set.add(material);
  const textures = texturesByPreset.get(id);
  if (textures) applyTextures(preset, material, textures);
  else requestTextures(preset);
  return material;
}

/** Cache for one-off materials (sky, foliage, ghost overlays). Disposed with the presets. */
export function customMaterial<T extends THREE.Material>(key: string, create: () => T): T {
  const existing = custom.get(key);
  if (existing) return existing as T;
  const material = create();
  custom.set(key, material);
  return material;
}

/** Free every material (GPU programs and uniforms). Textures are disposed separately. */
export function disposeMaterials(): void {
  for (const m of materials.values()) m.dispose();
  for (const m of custom.values()) m.dispose();
  materials.clear();
  custom.clear();
  variantsByPreset.clear();
  texturesByPreset.clear();
  requestedPresets.clear();
}
