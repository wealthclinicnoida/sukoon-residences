/**
 * Loader and cache for the photographic PBR sets (lib/pbr-sets.ts). Each file is
 * fetched once per GPU generation; presets that share a set get clones (shared image
 * source, one GPU upload) so each can carry its own tiling.
 *
 * `disposePbrTextures()` runs with the other GPU caches when a 3D stage tears down
 * (components/three/gpu.ts); results that land after that are dropped.
 */
import * as THREE from "three";
import { pbrSets, type PbrSetId } from "@/lib/pbr-sets";
import { trackTextureJob } from "@/lib/texture-client";

export interface PbrTextures {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture | null;
}

let generation = 0;
const cache = new Map<PbrSetId, Promise<PbrTextures>>();
const loaded = new Set<THREE.Texture>();

function prepare(texture: THREE.Texture, color: boolean): THREE.Texture {
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  loaded.add(texture);
  return texture;
}

/** The base textures of a set (repeat 1). Rejects if any file fails to load. */
export function loadPbrSet(id: PbrSetId): Promise<PbrTextures> {
  const existing = cache.get(id);
  if (existing) return existing;
  const gen = generation;
  const set = pbrSets[id];
  const loader = new THREE.TextureLoader();
  const promise = trackTextureJob(
    Promise.all([loader.loadAsync(set.map), loader.loadAsync(set.normal), set.roughness ? loader.loadAsync(set.roughness) : Promise.resolve(null)]).then(([map, normal, rough]) => {
      if (gen !== generation) {
        map.dispose();
        normal.dispose();
        rough?.dispose();
        throw new Error("PBR set arrived after disposal");
      }
      return { map: prepare(map, true), normalMap: prepare(normal, false), roughnessMap: rough ? prepare(rough, false) : null };
    }),
  );
  cache.set(id, promise);
  // A failed set is forgotten so a later stage can try again (or fall back to the procedural maps).
  promise.catch(() => {
    if (cache.get(id) === promise) cache.delete(id);
  });
  return promise;
}

/** A clone of `texture` (sharing its image) tiled so one repeat spans `sizeM` metres of metric UV. */
export function tiled(texture: THREE.Texture, sizeM: number): THREE.Texture {
  const clone = texture.clone();
  clone.repeat.set(1 / sizeM, 1 / sizeM);
  clone.needsUpdate = true;
  loaded.add(clone);
  return clone;
}

export function disposePbrTextures(): void {
  generation += 1;
  for (const t of loaded) t.dispose();
  loaded.clear();
  cache.clear();
}
