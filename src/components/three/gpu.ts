/**
 * Frees every GPU resource the shared 3D layer has cached: materials, geometry,
 * procedural and photographic texture sets, HDR environments, canvas-drawn foliage
 * cards, pool ripple layers, the fern model, and the texture worker pool. (Post
 * pipelines, reflectors and rain volumes are owned by their components and freed on
 * unmount.) Called whenever a stage's
 * canvas goes away (route hidden by <Activity>, unmount, lost context), so returning
 * to a 3D route always starts from a clean slate in a fresh WebGL context.
 */
import { resetTextureClient } from "@/lib/texture-client";
import { disposeAllTextureSets } from "@/lib/textures";
import { disposeCanvasTextures } from "./canvas-textures";
import { disposeGeometries } from "./geometry";
import { disposeHdris } from "./hdri";
import { disposeMaterials } from "./materials";
import { disposePbrTextures } from "./pbr-textures";
import { disposePoolRipples } from "./ReflectionPool";
import { resetFernCache } from "./Understorey";

export function releaseGpuCaches(): void {
  disposeMaterials();
  disposeGeometries();
  disposeAllTextureSets();
  disposePbrTextures();
  disposeHdris();
  disposeCanvasTextures();
  disposePoolRipples();
  resetFernCache();
  resetTextureClient();
}
