/**
 * Render caching for the two passes whose content is usually static between frames:
 * the sun's shadow map and the planar reflections (pool, spa mirror).
 *
 * Re-rendering a 2048² shadow map of the whole site every frame, and the whole scene
 * again into each mirror, roughly doubled the draw calls of every 3D view even when
 * nothing was moving. Before each frame the stage calls `prepareFrame`: it takes cheap
 * signatures of what those passes depend on (late-arriving textures included) and of the
 * camera.
 *
 * - Shadows re-render only while their signature changes (the sun easing to a new
 *   mood, floor isolation, an exploded stack, a room or variant swap) and for two
 *   frames after. The light's shadow camera is fixed to the site, so orbiting never
 *   needs one.
 * - Reflections re-render while the scene or the camera changes. A still camera on a
 *   still scene keeps the last mirror image; the water's own waves (a shader on top of
 *   that image) keep moving.
 *
 * Two signatures, so easing tails do not keep either pass busy:
 * - Shadows depend only on what casts and where the casting lights stand: object
 *   transforms (1 mm, 1e-4), visibility, shadow flags, geometry and instance counts,
 *   and each shadow light's position and target to 1 cm (0.1 mrad at the sun's 120 m:
 *   a fifth of a shadow texel). Light colour, intensity, fog and exposure never touch
 *   the shadow map, so an eased mood stops re-rendering it as soon as the sun settles.
 * - Reflections also follow appearance, in steps the eye cannot resolve: light
 *   intensity, fog density and exposure in ~1% steps, colours in 8-bit steps, opacity.
 * - The camera is kept to ~0.2 px (1e-4 rad, 1 mm), so a mirror never lags visibly.
 * Objects only on NO_REFLECT_LAYER that cast no shadow (rain, ferns, grass, sunbeams)
 * are left out: neither pass draws them. Wind-swayed foliage is not part of either
 * signature: its shadow and reflection hold their last pose while everything else is
 * still.
 */
import * as THREE from "three";
import { NO_REFLECT_LAYER } from "./post-state";

interface Cache {
  shadow: number;
  look: number;
  camera: number;
  /** The camera the frame was prepared for: other passes (contact shadows, mirrors) never refresh a mirror. */
  view: THREE.Camera | null;
  /** Frames left during which shadows (and reflections) keep re-rendering after a change. */
  hold: number;
  /** Frames left during which reflections keep re-rendering after a camera or appearance change. */
  lookHold: number;
  /** Bumped on every frame whose reflections must re-render. */
  version: number;
}

const caches = new WeakMap<THREE.Object3D, Cache>();
let bumps = 0;

/** Force the next frame of every scene to refresh its shadows and reflections. */
export function invalidateFrameCaches(): void {
  bumps += 1;
}

const q = (v: number, k: number) => Math.round(v * k);
/** Relative (log) quantisation: k steps per doubling. */
const qr = (v: number, k: number) => (v > 1e-6 ? Math.round(Math.log2(v) * k) : -999999);
const qc = (c: THREE.Color) => q(c.r, 256) + 7 * q(c.g, 256) + 13 * q(c.b, 256);
const ONLY_NO_REFLECT = 1 << NO_REFLECT_LAYER;

const sig = { shadow: 0, look: 0 };

function sceneSignatures(renderer: THREE.WebGLRenderer, scene: THREE.Scene): typeof sig {
  const info = renderer.info;
  let sh = bumps * 7919;
  // GPU resource counts grow as objects first come into view (geometry buffers, mirror
  // targets, late texture sets): a reason to refresh the mirrors, never the shadows.
  let lk = info.memory.textures * 131 + info.memory.geometries * 17 + (info.programs?.length ?? 0) * 1013 + qr(renderer.toneMappingExposure, 64) * 3 + (scene.environment?.id ?? 0) * 29 + qr(scene.environmentIntensity ?? 1, 64) * 5;
  const fog = scene.fog as (THREE.Fog & THREE.FogExp2) | null;
  if (fog) lk += qc(fog.color) + qr(fog.density ?? 0, 64) * 11 + q((fog.near ?? 0) + (fog.far ?? 0), 10);
  let n = 0;
  scene.traverseVisible((o) => {
    if (o.layers.mask === ONLY_NO_REFLECT && !o.castShadow) return;
    n += 1;
    const w = (n % 97) + 1;
    const light = o as THREE.Light;
    if (light.isLight) {
      const p = o.position;
      const at = q(p.x, 100) + 3 * q(p.y, 100) + 7 * q(p.z, 100);
      const target = (light as THREE.DirectionalLight).target;
      const aim = target ? q(target.position.x, 100) + 3 * q(target.position.y, 100) + 7 * q(target.position.z, 100) : 0;
      if (light.castShadow) sh += w * (at + 11 * aim) + 17;
      lk += w * (at + 11 * aim + qr(light.intensity, 64) * 5 + qc(light.color));
      return;
    }
    const p = o.position;
    const r = o.quaternion;
    const s = o.scale;
    sh += w * (q(p.x, 1e3) + 3 * q(p.y, 1e3) + 7 * q(p.z, 1e3)) + q(r.x + 2 * r.y + 3 * r.z + 5 * r.w, 1e4) + q(s.x + 2 * s.y + 3 * s.z, 1e4);
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh && !(o as THREE.Points).isPoints && !(o as THREE.Line).isLine) return;
    sh += (o.castShadow ? 11 : 0) + (mesh.geometry?.id ?? 0) * 0.5;
    const count = (o as THREE.InstancedMesh).count;
    if (count !== undefined) sh += count * 13;
    const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (material) {
      sh += material.visible ? 0 : 777;
      lk += q(material.opacity, 256) * w;
      // A caster's cut-out (leaf cards) arrives with its texture: re-render when it does.
      if (o.castShadow) {
        const depth = (o as THREE.Mesh).customDepthMaterial as (THREE.Material & { map?: THREE.Texture | null; alphaMap?: THREE.Texture | null }) | undefined;
        const m = material as THREE.Material & { map?: THREE.Texture | null; alphaMap?: THREE.Texture | null };
        sh += w * (material.version + (m.map?.version ?? 0) + (m.alphaMap?.version ?? 0) + (depth ? depth.version + (depth.map?.version ?? 0) + (depth.alphaMap?.version ?? 0) : 0));
      }
    }
  });
  sig.shadow = sh + n * 100003;
  sig.look = lk;
  return sig;
}

function cameraSignature(camera: THREE.Camera): number {
  const p = camera.position;
  const r = camera.quaternion;
  const m = camera.projectionMatrix.elements;
  return q(p.x, 1e3) + 3 * q(p.y, 1e3) + 7 * q(p.z, 1e3) + 11 * q(r.x, 2e4) + 13 * q(r.y, 2e4) + 17 * q(r.z, 2e4) + 19 * q(r.w, 2e4) + 23 * q(m[0], 1e4) + 29 * q(m[5], 1e4);
}

/**
 * Call once per scene per frame, just before rendering it. Switches the renderer's
 * shadow map to manual updates and requests one when the scene has changed.
 */
export function prepareFrame(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
  let c = caches.get(scene);
  if (!c) {
    c = { shadow: NaN, look: NaN, camera: NaN, view: null, hold: 2, lookHold: 2, version: 0 };
    caches.set(scene, c);
  }
  if (c.view !== camera) {
    c.view = camera;
    c.lookHold = 2;
  }
  const { shadow, look } = sceneSignatures(renderer, scene);
  const cam = cameraSignature(camera);
  if (shadow !== c.shadow) {
    c.shadow = shadow;
    c.hold = 2;
  }
  if (look !== c.look || cam !== c.camera) {
    c.look = look;
    c.camera = cam;
    c.lookHold = 2;
  }
  const shadows = c.hold > 0;
  const reflections = shadows || c.lookHold > 0;
  if (c.hold > 0) c.hold -= 1;
  if (c.lookHold > 0) c.lookHold -= 1;
  if (reflections) c.version += 1;
  renderer.shadowMap.autoUpdate = false;
  if (shadows) renderer.shadowMap.needsUpdate = true;
}

/** Back to three's default (shadows every frame), for a renderer no stage prepares any more. */
export function releaseFrameCache(renderer: THREE.WebGLRenderer): void {
  renderer.shadowMap.autoUpdate = true;
}

/**
 * True when `owner` (a reflector) must re-render for this frame of `scene` seen by
 * `camera`. Scenes that are not prepared always re-render; passes through any other
 * camera (a contact-shadow depth pass, another mirror) never do, so they can neither
 * waste a mirror pass nor leave a wrong image in the cache.
 */
export function needsReflection(scene: THREE.Object3D, camera: THREE.Camera, owner: THREE.Object3D): boolean {
  const c = caches.get(scene);
  if (!c) return true;
  if (camera !== c.view) return false;
  const ud = owner.userData as { cacheVersion?: number };
  if (ud.cacheVersion === c.version) return false;
  ud.cacheVersion = c.version;
  return true;
}

/** The owner's cached image is gone (its target was resized): render it on the next frame. */
export function invalidateReflection(owner: THREE.Object3D): void {
  (owner.userData as { cacheVersion?: number }).cacheVersion = undefined;
}
