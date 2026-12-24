/**
 * Frees every GPU resource the shared 3D layer has cached: materials, geometry,
 * procedural texture sets, and the texture worker pool. Called whenever a stage's
 * canvas goes away (route hidden by <Activity>, unmount, lost context), so returning
 * to a 3D route always starts from a clean slate in a fresh WebGL context.
 */
import { resetTextureClient } from "@/lib/texture-client";
import { disposeAllTextureSets } from "@/lib/textures";
import { disposeGeometries } from "./geometry";
import { disposeMaterials } from "./materials";

export function releaseGpuCaches(): void {
  disposeMaterials();
  disposeGeometries();
  disposeAllTextureSets();
  resetTextureClient();
}
