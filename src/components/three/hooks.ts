"use client";

import { useEffect, useState } from "react";
import type * as THREE from "three";
import type { MaterialPresetId } from "@/data/materials";
import { loadTextureSet, peekTextureSet } from "@/lib/texture-client";
import { textureKey, type TextureKind, type TextureSet, type TextureSetOptions } from "@/lib/textures";
import { presetMaterial } from "./materials";

/**
 * Worker-synthesised texture set for a kind. Returns null until the maps arrive
 * (the worker pool, or the idle-time main-thread fallback, fills them in).
 */
export function useTextureSet(kind: TextureKind, options: TextureSetOptions = {}): TextureSet | null {
  const key = textureKey(kind, options);
  const [loaded, setLoaded] = useState<{ key: string; set: TextureSet } | null>(null);
  const cached = peekTextureSet(kind, options);

  useEffect(() => {
    if (cached) return;
    let live = true;
    loadTextureSet(kind, options)
      .then((set) => {
        if (live) setLoaded({ key, set });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
    // `options` is described completely by `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, kind, cached]);

  return cached ?? (loaded?.key === key ? loaded.set : null);
}

/**
 * Cached MeshPhysicalMaterial for a preset in src/data/materials.ts. It renders at
 * once in the preset colour; its procedural textures attach in place when ready.
 */
export function useMaterialPreset(id: MaterialPresetId, variant = "base"): THREE.MeshPhysicalMaterial {
  return presetMaterial(id, variant);
}

/** Texture synthesis progress, for loaders. DOM code should import it from lib/texture-progress (no three.js). */
export { useTextureProgress } from "@/lib/texture-progress";
