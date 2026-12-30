/**
 * Local CC0 HDR environments (lib/pbr-sets.ts `hdris`), loaded once per GPU generation
 * with three's HDRLoader. ProceduralEnvironment renders them, together with the mood's
 * light-formers, into the scene's PMREM environment.
 */
import * as THREE from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { hdris, type HdriId } from "@/lib/pbr-sets";
import { trackTextureJob } from "@/lib/texture-client";

let generation = 0;
const cache = new Map<HdriId, Promise<THREE.DataTexture>>();
const loaded = new Set<THREE.Texture>();

export function loadHdri(id: HdriId): Promise<THREE.DataTexture> {
  const existing = cache.get(id);
  if (existing) return existing;
  const gen = generation;
  const promise = trackTextureJob(
    new HDRLoader().loadAsync(hdris[id].url).then((texture) => {
      if (gen !== generation) {
        texture.dispose();
        throw new Error("HDRI arrived after disposal");
      }
      texture.mapping = THREE.EquirectangularReflectionMapping;
      loaded.add(texture);
      return texture;
    }),
  );
  cache.set(id, promise);
  promise.catch(() => {
    if (cache.get(id) === promise) cache.delete(id);
  });
  return promise;
}

export function disposeHdris(): void {
  generation += 1;
  for (const t of loaded) t.dispose();
  loaded.clear();
  cache.clear();
}
