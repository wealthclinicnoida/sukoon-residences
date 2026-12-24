/**
 * Three.js texture sets built from the procedural synthesiser.
 *
 * Texture sets are cached by (kind, size, seed, tint) so every mesh that shares a
 * material shares one GPU upload. Nothing is created at import time: call
 * `getTextureSet` from client components only (inside an R3F <Canvas>).
 *
 * Disposal is explicit. Scenes call `disposeAllTextureSets()` when their <Canvas>
 * unmounts or the WebGL context is lost, so GPU memory never leaks across routes.
 */
import * as THREE from "three";
import { synthesize, type Pixels, type SynthMaps, type TextureKind } from "./texture-synth";

export type { TextureKind } from "./texture-synth";

export interface TextureSetOptions {
  /** Power of two. 512 for hero surfaces, 256 for small props. Default 512. */
  size?: number;
  seed?: number;
  /** Base colour override as `#RRGGBB`. */
  tint?: string;
  /** Build a normal map as well as the bump map (water, fluted timber). */
  normals?: boolean;
}

export interface TextureSet {
  key: string;
  /** sRGB albedo. */
  map: THREE.DataTexture;
  /** Linear roughness (read from the green channel by Three.js). */
  roughnessMap: THREE.DataTexture;
  /** Linear height, for `bumpMap`. */
  bumpMap: THREE.DataTexture;
  normalMap?: THREE.DataTexture;
}

const cache = new Map<string, TextureSet>();

export function textureKey(kind: TextureKind, options: TextureSetOptions = {}): string {
  const { size = 512, seed = 1, tint = "", normals = false } = options;
  return `${kind}|${size}|${seed}|${tint.toLowerCase()}|${normals ? "n" : ""}`;
}

function toTexture(data: Pixels, size: number, colorSpace: THREE.ColorSpace): THREE.DataTexture {
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.colorSpace = colorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** Wrap already-synthesised maps (for example from a worker) as a cached texture set. */
export function textureSetFromMaps(key: string, maps: SynthMaps): TextureSet {
  const existing = cache.get(key);
  if (existing) return existing;
  const set: TextureSet = {
    key,
    map: toTexture(maps.albedo, maps.size, THREE.SRGBColorSpace),
    roughnessMap: toTexture(maps.roughness, maps.size, THREE.NoColorSpace),
    bumpMap: toTexture(maps.height, maps.size, THREE.NoColorSpace),
    normalMap: maps.normal ? toTexture(maps.normal, maps.size, THREE.NoColorSpace) : undefined,
  };
  cache.set(key, set);
  return set;
}

/**
 * Get (or synthesise once) the texture set for a material.
 * Synthesis costs roughly 80–330 ms per 512 px set on the main thread.
 */
export function getTextureSet(kind: TextureKind, options: TextureSetOptions = {}): TextureSet {
  const key = textureKey(kind, options);
  const cached = cache.get(key);
  if (cached) return cached;
  return textureSetFromMaps(key, synthesize(kind, options));
}

/**
 * A clone that shares the GPU upload but carries its own repeat.
 * `tileSizeM` is the real-world size one texture tile covers; `surfaceM` is the surface size.
 */
export function repeatedTexture(texture: THREE.Texture, surfaceM: [number, number], tileSizeM: [number, number]): THREE.Texture {
  const clone = texture.clone();
  clone.repeat.set(surfaceM[0] / tileSizeM[0], surfaceM[1] / tileSizeM[1]);
  clone.needsUpdate = true;
  return clone;
}

function disposeSet(set: TextureSet) {
  set.map.dispose();
  set.roughnessMap.dispose();
  set.bumpMap.dispose();
  set.normalMap?.dispose();
}

export function disposeTextureSet(key: string): void {
  const set = cache.get(key);
  if (!set) return;
  disposeSet(set);
  cache.delete(key);
}

/** Free every cached texture set. Call when a scene's <Canvas> unmounts or the context is lost. */
export function disposeAllTextureSets(): void {
  for (const set of cache.values()) disposeSet(set);
  cache.clear();
}

export function cachedTextureCount(): number {
  return cache.size;
}
