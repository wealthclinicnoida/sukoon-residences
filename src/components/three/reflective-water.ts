/**
 * Planar reflections for still water and mirrors (three's Reflector with our own
 * shaders), shared by the homepage massing and the R3F scenes.
 *
 * Water: the mirrored scene is sampled through analytic capillary waves (a few
 * travelling wavelets plus raindrop rings while it rains), blended over the lit basin
 * by Fresnel, with a sharp sun glint for the bloom to catch. The mirror camera skips
 * NO_REFLECT_LAYER (grass, ferns, rain) and the shadow map is reused, so a reflection
 * costs one extra, cheaper scene pass, and only on frames where the camera or the scene
 * has changed (frame-cache.ts): a still view keeps its last mirror image while the
 * waves keep moving over it. Mirrors: a clean silvered pane with a faint bronze tint
 * and edge darkening.
 *
 * Resolution 512 (768 on the high tier), clipBias 0.004. No MSAA on the water (its
 * waves distort the image anyway); 2× on a high-tier mirror only. Every factory returns
 * the mesh plus `dispose()` (render target and material; the geometry stays with its
 * owner).
 */
import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { needsReflection } from "./frame-cache";
import { NO_REFLECT_LAYER, quality } from "./post-state";

const WATER_VERTEX = /* glsl */ `
uniform mat4 textureMatrix;
varying vec4 vProj;
varying vec3 vWorld;
#include <common>
#include <fog_pars_vertex>
void main() {
  vProj = textureMatrix * vec4(position, 1.0);
  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const WATER_FRAGMENT = /* glsl */ `
uniform vec3 color;
uniform sampler2D tDiffuse;
uniform float uTime;
uniform float uRain;
uniform vec3 uBody;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uGlow;
uniform float uWave;
uniform float uReflect;
varying vec4 vProj;
varying vec3 vWorld;
#include <common>
#include <fog_pars_fragment>

float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

/* Gradient of a travelling wavelet: d/dxz of a * sin(dot(d, p) * k - t * w). */
vec2 wavelet(vec2 p, vec2 d, float k, float a, float w) {
  return d * (a * k * cos(dot(d, p) * k - uTime * w));
}

/* Raindrop rings: one drop per 0.7 m cell at a random phase, each ring expanding and fading. */
vec2 ripples(vec2 p) {
  vec2 g = vec2(0.0);
  for (int layer = 0; layer < 2; layer++) {
    float s = layer == 0 ? 0.7 : 0.43;
    vec2 q = p / s + float(layer) * 17.3;
    vec2 cell = floor(q);
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 c = cell + vec2(float(i), float(j));
        float h = h21(c);
        vec2 centre = c + 0.25 + 0.5 * vec2(h, h21(c + 3.7));
        float phase = fract(uTime * (0.9 + h * 0.6) + h * 7.0);
        vec2 dv = q - centre;
        float r = length(dv);
        float ring = phase * 1.1;
        float x = (r - ring) * 14.0;
        float amp = (1.0 - phase) * (1.0 - phase) * step(r, 1.4);
        g += (dv / max(r, 1e-3)) * cos(x) * exp(-x * x * 0.08) * amp * 0.22;
      }
    }
  }
  return g;
}

void main() {
  vec2 p = vWorld.xz;
  vec2 g = wavelet(p, normalize(vec2(1.0, 0.35)), 5.1, 0.0045, 1.6)
         + wavelet(p, normalize(vec2(-0.4, 1.0)), 7.3, 0.0032, 2.1)
         + wavelet(p, normalize(vec2(0.8, -0.6)), 13.0, 0.0016, 3.4)
         + wavelet(p, normalize(vec2(-0.9, -0.2)), 2.3, 0.006, 0.9);
  g *= uWave;
  if (uRain > 0.01) g += ripples(p) * uRain;
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 V = normalize(cameraPosition - vWorld);

  vec4 proj = vProj;
  proj.xy += n.xz * 0.6 * proj.w * 0.05;
  vec3 refl = texture2DProj(tDiffuse, proj).rgb * color;

  float ndv = clamp(dot(n, V), 0.0, 1.0);
  float fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
  fres = mix(fres, 1.0, 0.04) * uReflect;
  vec3 body = uBody + uGlow * vec3(0.05, 0.32, 0.36);
  vec3 col = mix(body, refl, clamp(fres, 0.0, 1.0));

  vec3 H = normalize(uSunDir + V);
  float glint = pow(max(dot(n, H), 0.0), 900.0) * 6.0 + pow(max(dot(n, H), 0.0), 120.0) * 0.25;
  col += uSunColor * glint * smoothstep(-0.02, 0.08, uSunDir.y);

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

const MIRROR_FRAGMENT = /* glsl */ `
uniform vec3 color;
uniform sampler2D tDiffuse;
uniform vec2 uSize;
varying vec4 vProj;
varying vec3 vWorld;
varying vec2 vUv2;
void main() {
  vec3 refl = texture2DProj(tDiffuse, vProj).rgb * color;
  vec2 e = min(vUv2, 1.0 - vUv2) * uSize;
  float edge = smoothstep(0.0, 0.05, min(e.x, e.y));
  gl_FragColor = vec4(refl * mix(0.55, 0.94, edge), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const MIRROR_VERTEX = /* glsl */ `
uniform mat4 textureMatrix;
varying vec4 vProj;
varying vec3 vWorld;
varying vec2 vUv2;
void main() {
  vProj = textureMatrix * vec4(position, 1.0);
  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  vUv2 = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

export interface ReflectiveSurface {
  mesh: Reflector;
  uniforms: Record<string, THREE.IUniform>;
  dispose(): void;
}

/** Mirror resolution for the current quality tier (before the factory's own scale). */
export function reflectionSize(scale = 1): number {
  return Math.round((quality.high ? 768 : 512) * scale);
}

/**
 * Keep grass, ferns and rain out of the mirrored pass, and skip the pass entirely on
 * frames where neither the camera nor the scene has changed.
 */
function skipNoReflect(reflector: Reflector) {
  const original = reflector.getReflectionCamera.bind(reflector);
  reflector.getReflectionCamera = (camera: THREE.Camera) => {
    const rc = original(camera);
    rc.layers.mask = camera.layers.mask & ~(1 << NO_REFLECT_LAYER);
    return rc;
  };
  const render = reflector.onBeforeRender;
  reflector.onBeforeRender = (renderer, scene, camera, geometry, material, group) => {
    if (!needsReflection(scene, camera, reflector)) return;
    render.call(reflector, renderer, scene, camera, geometry, material, group);
  };
}

/**
 * A reflective water sheet over `geometry` (an XY plane: rotate it flat, normal up).
 * Feed `uniforms` each frame: uTime, uRain, uBody (lit basin colour), uSunDir,
 * uSunColor, uGlow (pool lights at dusk).
 */
export function createReflectiveWater(geometry: THREE.BufferGeometry, opts: { tint?: THREE.ColorRepresentation; scale?: number; fog?: boolean } = {}): ReflectiveSurface {
  const size = reflectionSize(opts.scale ?? 1);
  const fogUniforms = opts.fog ? THREE.UniformsUtils.clone(THREE.UniformsLib.fog) : {};
  const reflector = new Reflector(geometry, {
    textureWidth: size,
    textureHeight: size,
    clipBias: 0.004,
    color: new THREE.Color(opts.tint ?? "#d9e6e4"),
    multisample: 0,
    shader: {
      name: "SukoonWater",
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        uTime: { value: 0 },
        uRain: { value: 0 },
        uBody: { value: new THREE.Color("#0f3337") },
        uSunDir: { value: new THREE.Vector3(0, 1, 0) },
        uSunColor: { value: new THREE.Color(1, 1, 1) },
        uGlow: { value: 0 },
        uWave: { value: 1 },
        uReflect: { value: 1 },
        ...fogUniforms,
      },
      vertexShader: WATER_VERTEX,
      fragmentShader: WATER_FRAGMENT,
    },
  });
  const material = reflector.material as THREE.ShaderMaterial;
  material.fog = !!opts.fog;
  skipNoReflect(reflector);
  reflector.receiveShadow = false;
  reflector.castShadow = false;
  reflector.userData.noCast = true;
  return {
    mesh: reflector,
    uniforms: material.uniforms,
    dispose: () => reflector.dispose(),
  };
}

/** A silvered mirror pane of w × h metres (local XY plane, facing +z). */
export function createMirror(geometry: THREE.BufferGeometry, w: number, h: number, opts: { tint?: THREE.ColorRepresentation } = {}): ReflectiveSurface {
  const size = reflectionSize(0.75);
  const reflector = new Reflector(geometry, {
    textureWidth: size,
    textureHeight: Math.round(size * Math.min(1.5, h / Math.max(0.1, w))),
    clipBias: 0.004,
    color: new THREE.Color(opts.tint ?? "#e9e1d4"),
    multisample: quality.high ? 2 : 0,
    shader: {
      name: "SukoonMirror",
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uSize: { value: new THREE.Vector2(w, h) } },
      vertexShader: MIRROR_VERTEX,
      fragmentShader: MIRROR_FRAGMENT,
    },
  });
  skipNoReflect(reflector);
  reflector.userData.noCast = true;
  const material = reflector.material as THREE.ShaderMaterial;
  return { mesh: reflector, uniforms: material.uniforms, dispose: () => reflector.dispose() };
}
