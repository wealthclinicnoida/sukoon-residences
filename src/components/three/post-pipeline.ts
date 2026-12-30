/**
 * The shared post pipeline, for the plain three.js homepage massing and the R3F stages
 * alike (PostEffects.tsx wraps it for R3F):
 *
 *   RenderPass ─► Atmosphere ─► UnrealBloom ─► Grade ─► OutputPass
 *   (HDR, depth)  (height fog,   (selective:    (lift/gain,   (the one ACES +
 *                  Mie, mist      threshold      saturation,   sRGB transform,
 *                  decks, rain    above 1.0)     temperature,  then dither)
 *                  on glass)                     vignette)
 *
 * Colour stays linear HDR until OutputPass: three.js only tone-maps when it renders
 * to the canvas, so every pass before it (and every material, including those that
 * #include <tonemapping_fragment>) works in scene-linear values and the image is
 * tone-mapped exactly once. The composer targets are HalfFloat; the scene target
 * carries a depth texture (and MSAA when the context allows) for the fog.
 *
 * Bloom is selective by threshold, not by layer: only lamps, lit glazing, the sun
 * disc and specular glints exceed 1.0 in scene-linear light. Daylight stone can climb
 * past 1.0 under the high sun (intensity up to 3.2), so the threshold rises with the
 * daylight and the strength falls (see `bloomFor`).
 */
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { Pass, FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";

/* ------------------------------------------------------------------ */
/* Atmosphere: height fog, Mie glow, drifting mist decks, rain on glass */
/* ------------------------------------------------------------------ */

const FULLSCREEN_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const ATMOSPHERE_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D tDiffuse;
uniform sampler2D tDepth;
uniform mat4 uProjInv;
uniform mat4 uViewInv;
uniform vec3 uCamPos;
uniform vec3 uFogColor;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform float uSunUp;
uniform float uDensity;
uniform float uFalloff;
uniform float uBase;
uniform float uDistance;
uniform float uSkyFog;
uniform float uMie;
uniform float uMist;
uniform vec2 uDecks;
uniform float uTime;
uniform float uRain;
uniform float uDroplets;
uniform float uGlassNear;
uniform vec2 uResolution;
varying vec2 vUv;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * noise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.13;
    a *= 0.5;
  }
  return s;
}

/* Fog optical depth along a ray through exponential height fog (closed form). */
float heightFog(vec3 ro, vec3 rd, float dist) {
  float a = uDensity * exp(-(ro.y - uBase) * uFalloff);
  float k = rd.y * uFalloff;
  float t = abs(k) < 1e-4 ? dist : (1.0 - exp(-dist * k)) / k;
  return a * t;
}

/* One drifting deck of mist at height y: soft where it meets the ground (depth fade). */
float mistDeck(vec3 ro, vec3 rd, float dist, float y, float scale, float drift) {
  if (abs(rd.y) < 1e-4) return 0.0;
  float t = (y - ro.y) / rd.y;
  if (t <= 0.0 || t >= dist) return 0.0;
  vec3 p = ro + rd * t;
  float n = fbm(p.xz * scale + vec2(uTime * drift, uTime * drift * 0.37));
  float cover = smoothstep(0.48, 0.86, n);
  // Feather into the ground behind it, fade with distance and at grazing angles.
  float soft = smoothstep(0.0, 60.0, dist - t);
  float graze = smoothstep(0.015, 0.12, abs(rd.y));
  float far = 1.0 - smoothstep(1400.0, 3200.0, t);
  return cover * soft * graze * far;
}

void main() {
  vec4 src = texture2D(tDiffuse, vUv);
  float depth = texture2D(tDepth, vUv).r;
  vec4 ndc = vec4(vUv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  vec4 view = uProjInv * ndc;
  view /= view.w;
  vec3 world = (uViewInv * vec4(view.xyz, 1.0)).xyz;
  vec3 ray = world - uCamPos;
  float dist = length(ray);
  vec3 rd = ray / max(dist, 1e-4);
  bool sky = depth >= 0.99999;
  if (sky) dist = 3200.0;

  float optical = heightFog(uCamPos, rd, dist) + dist * uDistance;
  float fog = 1.0 - exp(-optical);
  if (sky) fog *= uSkyFog * (1.0 - smoothstep(0.0, 0.35, rd.y));

  // Mie: forward scattering around the sun, strongest in thick air.
  float mu = max(dot(rd, uSunDir), 0.0);
  float mie = (pow(mu, 6.0) * 0.55 + pow(mu, 48.0) * 0.6) * uMie * uSunUp;
  vec3 fogCol = uFogColor + uSunColor * mie;

  vec3 col = mix(src.rgb, fogCol, clamp(fog, 0.0, 1.0));

  // Mist decks over the valley (drift frozen with the clock under reduced motion).
  if (uMist > 0.001) {
    float m = mistDeck(uCamPos, rd, dist, uDecks.x, 0.0042, 0.006) * 0.75
            + mistDeck(uCamPos, rd, dist, uDecks.y, 0.0026, -0.004) * 0.4;
    vec3 mistCol = mix(uFogColor, vec3(dot(uFogColor, vec3(0.333))) * 1.08, 0.35) + uSunColor * mie * 0.6;
    col = mix(col, mistCol, clamp(m * uMist, 0.0, 0.92));
  }

  // Rain beading and running down the glazing, seen only where the view goes outdoors.
  if (uDroplets > 0.001) {
    float outdoors = smoothstep(uGlassNear, uGlassNear * 1.8, dist);
    vec2 p = vUv * vec2(uResolution.x / uResolution.y, 1.0) * 14.0;
    vec2 cell = floor(vec2(p.x, p.y + uTime * 0.25 * (0.4 + hash12(vec2(floor(p.x), 3.0)))));
    float h = hash12(cell);
    vec2 f = fract(vec2(p.x, p.y + uTime * 0.25 * (0.4 + hash12(vec2(floor(p.x), 3.0))))) - 0.5;
    float bead = smoothstep(0.16, 0.05, length(f * vec2(1.0, 0.7))) * step(0.72, h);
    float trail = smoothstep(0.06, 0.0, abs(f.x)) * smoothstep(-0.5, 0.4, f.y) * step(0.9, h);
    float w = (bead + trail * 0.5) * uDroplets * outdoors;
    vec3 refr = texture2D(tDiffuse, vUv + f * 0.012 * w).rgb;
    col = mix(col, refr * 1.12 + 0.02, clamp(w, 0.0, 0.7));
  }

  gl_FragColor = vec4(col, src.a);
}`;

export interface AtmosphereSettings {
  /** Height-fog density at the base height (per metre). 0 turns the fog off. */
  density: number;
  /** Exponential falloff with height (1/m): larger keeps the fog lower. */
  falloff: number;
  /** World height the fog is anchored to (the valley floor). */
  base: number;
  /** Uniform aerial perspective per metre (thin haze everywhere). */
  distance: number;
  /** How much of the fog the sky itself receives near the horizon (0–1). */
  skyFog: number;
  /** Mie glow strength around the sun (0–1+). */
  mie: number;
  /** 0–1 mist-deck coverage. */
  mist: number;
  /** Heights of the two mist decks. */
  decks: [number, number];
  /** 0–1 raindrops on the glass (TourScene). */
  droplets: number;
  /** Distance beyond which the view counts as "outdoors" for droplets. */
  glassNear: number;
}

class AtmospherePass extends Pass {
  readonly uniforms: Record<string, THREE.IUniform>;
  private readonly material: THREE.ShaderMaterial;
  private readonly quad: FullScreenQuad;
  camera: THREE.Camera;

  constructor(camera: THREE.Camera) {
    super();
    this.camera = camera;
    this.uniforms = {
      tDiffuse: { value: null },
      tDepth: { value: null },
      uProjInv: { value: new THREE.Matrix4() },
      uViewInv: { value: new THREE.Matrix4() },
      uCamPos: { value: new THREE.Vector3() },
      uFogColor: { value: new THREE.Color() },
      uSunColor: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uSunUp: { value: 1 },
      uDensity: { value: 0 },
      uFalloff: { value: 0.04 },
      uBase: { value: 0 },
      uDistance: { value: 0 },
      uSkyFog: { value: 0.3 },
      uMie: { value: 0.5 },
      uMist: { value: 0 },
      uDecks: { value: new THREE.Vector2(0, 20) },
      uTime: { value: 0 },
      uRain: { value: 0 },
      uDroplets: { value: 0 },
      uGlassNear: { value: 18 },
      uResolution: { value: new THREE.Vector2(1, 1) },
    };
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: FULLSCREEN_VERTEX, fragmentShader: ATMOSPHERE_FRAGMENT, depthTest: false, depthWrite: false });
    this.quad = new FullScreenQuad(this.material);
  }

  setSize(width: number, height: number) {
    (this.uniforms.uResolution.value as THREE.Vector2).set(width, height);
  }

  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget) {
    const cam = this.camera as THREE.PerspectiveCamera;
    this.uniforms.tDiffuse.value = readBuffer.texture;
    this.uniforms.tDepth.value = readBuffer.depthTexture;
    (this.uniforms.uProjInv.value as THREE.Matrix4).copy(cam.projectionMatrixInverse);
    (this.uniforms.uViewInv.value as THREE.Matrix4).copy(cam.matrixWorld);
    (this.uniforms.uCamPos.value as THREE.Vector3).setFromMatrixPosition(cam.matrixWorld);
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }

  dispose() {
    this.material.dispose();
    this.quad.dispose();
  }
}

/* ------------------------------------------------------------------ */
/* Grade                                                               */
/* ------------------------------------------------------------------ */

const GRADE_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D tDiffuse;
uniform vec3 uLift;
uniform vec3 uGain;
uniform float uSaturation;
uniform float uContrast;
uniform float uVignette;
uniform vec2 uAspect;
varying vec2 vUv;
void main() {
  vec4 src = texture2D(tDiffuse, vUv);
  vec3 c = max(src.rgb, 0.0);
  // White balance and gain, then a gentle log-space contrast pivoting on mid grey.
  c *= uGain;
  vec3 lg = log2(c + 1e-4);
  c = exp2((lg - log2(0.18)) * uContrast + log2(0.18)) - 1e-4;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = max(mix(vec3(l), c, uSaturation), 0.0);
  c += uLift * (1.0 - smoothstep(0.0, 0.6, l));
  vec2 v = (vUv - 0.5) * uAspect;
  c *= mix(1.0, smoothstep(1.05, 0.25, length(v)), uVignette);
  gl_FragColor = vec4(c, src.a);
}`;

export interface GradeSettings {
  lift: [number, number, number];
  gain: [number, number, number];
  saturation: number;
  contrast: number;
  vignette: number;
}

export const NEUTRAL_GRADE: GradeSettings = { lift: [0, 0, 0], gain: [1, 1, 1], saturation: 1, contrast: 1, vignette: 0.18 };

/* ------------------------------------------------------------------ */
/* Pipeline                                                            */
/* ------------------------------------------------------------------ */

export interface PostPipelineOptions {
  /** Atmosphere pass (fog, mist, droplets). Off for the cutaway maquette. */
  atmosphere?: boolean;
  /** MSAA samples on the scene target (WebGL2). 0 disables. */
  samples?: number;
  /** Bloom chain resolution relative to the frame (1: the pass's own half-res start). */
  bloomResolution?: number;
}

export interface BloomSettings {
  strength: number;
  radius: number;
  threshold: number;
}

export interface PostPipeline {
  readonly composer: EffectComposer;
  setSize(width: number, height: number, pixelRatio: number): void;
  setCamera(camera: THREE.Camera): void;
  /** Quality tier: MSAA samples (re-allocates the two scene targets) and bloom resolution. */
  setQuality(samples: number, bloomResolution: number): void;
  atmosphere(s: Partial<AtmosphereSettings> & { fogColor?: THREE.Color; sunColor?: THREE.Color; sunDir?: THREE.Vector3; time?: number }): void;
  bloom(s: Partial<BloomSettings>): void;
  grade(s: Partial<GradeSettings>): void;
  render(delta: number): void;
  dispose(): void;
}

/** Bloom tuned to the light: brief's 1.05–1.18 threshold after dusk, higher by day. */
export function bloomFor(dusk: number, scale = 1): BloomSettings {
  return {
    threshold: THREE.MathUtils.lerp(1.9, 1.08, dusk),
    strength: THREE.MathUtils.lerp(0.25, 0.36, dusk) * scale,
    radius: THREE.MathUtils.lerp(0.45, 0.58, dusk),
  };
}

export function createPostPipeline(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, opts: PostPipelineOptions = {}): PostPipeline {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const gl2 = renderer.capabilities.isWebGL2;
  const samples = gl2 ? Math.min(opts.samples ?? 4, renderer.capabilities.maxSamples) : 0;
  const depthTexture = new THREE.DepthTexture(size.x, size.y);
  depthTexture.type = THREE.UnsignedIntType;
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples, depthTexture });
  target.texture.name = "Sukoon.scene";
  const composer = new EffectComposer(renderer, target);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const atmosphere = opts.atmosphere === false ? null : new AtmospherePass(camera);
  if (atmosphere) composer.addPass(atmosphere);

  // The bloom chain starts at half resolution internally (its first mip); the low tier
  // scales that again. Its result is upsampled onto the full frame either way.
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.3, 0.5, 1.12);
  let bloomScale = opts.bloomResolution ?? 1;
  const bloomSize = new THREE.Vector2(size.x, size.y);
  const resizeBloom = bloom.setSize.bind(bloom);
  bloom.setSize = (width: number, height: number) => {
    bloomSize.set(width, height);
    resizeBloom(Math.max(2, Math.round(width * bloomScale)), Math.max(2, Math.round(height * bloomScale)));
  };
  if (bloomScale !== 1) bloom.setSize(size.x, size.y);
  composer.addPass(bloom);

  const gradeUniforms: Record<string, THREE.IUniform> = {
    tDiffuse: { value: null },
    uLift: { value: new THREE.Vector3() },
    uGain: { value: new THREE.Vector3(1, 1, 1) },
    uSaturation: { value: 1 },
    uContrast: { value: 1 },
    uVignette: { value: 0.18 },
    uAspect: { value: new THREE.Vector2(1, 1) },
  };
  const gradePass = new ShaderPass(new THREE.ShaderMaterial({ uniforms: gradeUniforms, vertexShader: FULLSCREEN_VERTEX, fragmentShader: GRADE_FRAGMENT, depthTest: false, depthWrite: false }));
  composer.addPass(gradePass);

  const output = new OutputPass();
  // Dither after the 8-bit transfer, so long sky gradients never band.
  output.material.fragmentShader = output.material.fragmentShader.replace(
    /\}\s*$/,
    `  gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
}`,
  );
  composer.addPass(output);

  const aspect = gradeUniforms.uAspect.value as THREE.Vector2;
  const setAspect = (w: number, h: number) => aspect.set(Math.max(1, w / Math.max(1, h)), 1);
  setAspect(size.x, size.y);

  return {
    composer,
    setSize(width, height, pixelRatio) {
      composer.setPixelRatio(pixelRatio);
      composer.setSize(width, height);
      setAspect(width, height);
    },
    setCamera(cam) {
      renderPass.camera = cam;
      if (atmosphere) atmosphere.camera = cam;
    },
    setQuality(wantSamples, bloomResolution) {
      const n = gl2 ? Math.min(Math.max(0, wantSamples), renderer.capabilities.maxSamples) : 0;
      if (composer.renderTarget1.samples !== n) {
        // Freed targets re-allocate on their next use with the new sample count.
        for (const t of [composer.renderTarget1, composer.renderTarget2]) {
          t.samples = n;
          t.dispose();
        }
      }
      if (bloomResolution !== bloomScale) {
        bloomScale = bloomResolution;
        bloom.setSize(bloomSize.x, bloomSize.y);
      }
    },
    atmosphere(s) {
      if (!atmosphere) return;
      const u = atmosphere.uniforms;
      if (s.fogColor) (u.uFogColor.value as THREE.Color).copy(s.fogColor);
      if (s.sunColor) (u.uSunColor.value as THREE.Color).copy(s.sunColor);
      if (s.sunDir) {
        (u.uSunDir.value as THREE.Vector3).copy(s.sunDir);
        u.uSunUp.value = THREE.MathUtils.smoothstep(s.sunDir.y, -0.06, 0.06);
      }
      if (s.density !== undefined) u.uDensity.value = s.density;
      if (s.falloff !== undefined) u.uFalloff.value = s.falloff;
      if (s.base !== undefined) u.uBase.value = s.base;
      if (s.distance !== undefined) u.uDistance.value = s.distance;
      if (s.skyFog !== undefined) u.uSkyFog.value = s.skyFog;
      if (s.mie !== undefined) u.uMie.value = s.mie;
      if (s.mist !== undefined) u.uMist.value = s.mist;
      if (s.decks) (u.uDecks.value as THREE.Vector2).set(s.decks[0], s.decks[1]);
      if (s.droplets !== undefined) u.uDroplets.value = s.droplets;
      if (s.glassNear !== undefined) u.uGlassNear.value = s.glassNear;
      if (s.time !== undefined) u.uTime.value = s.time;
    },
    bloom(s) {
      if (s.strength !== undefined) bloom.strength = s.strength;
      if (s.radius !== undefined) bloom.radius = s.radius;
      if (s.threshold !== undefined) bloom.threshold = s.threshold;
    },
    grade(s) {
      if (s.lift) (gradeUniforms.uLift.value as THREE.Vector3).set(...s.lift);
      if (s.gain) (gradeUniforms.uGain.value as THREE.Vector3).set(...s.gain);
      if (s.saturation !== undefined) gradeUniforms.uSaturation.value = s.saturation;
      if (s.contrast !== undefined) gradeUniforms.uContrast.value = s.contrast;
      if (s.vignette !== undefined) gradeUniforms.uVignette.value = s.vignette;
    },
    render(delta) {
      composer.render(delta);
    },
    dispose() {
      atmosphere?.dispose();
      bloom.dispose();
      gradePass.dispose();
      (gradePass.material as THREE.ShaderMaterial).dispose();
      output.dispose();
      renderPass.dispose();
      depthTexture.dispose();
      composer.renderTarget1.depthTexture?.dispose();
      composer.renderTarget2.depthTexture?.dispose();
      composer.dispose();
    },
  };
}

/* ------------------------------------------------------------------ */
/* Per-mood grade                                                      */
/* ------------------------------------------------------------------ */

/** Grade per exterior mood id: cool lifted dawn, neutral noon, warm golden, deep blue twilight. */
export function gradeForMood(id: string, rain = 0): GradeSettings {
  let g: GradeSettings;
  switch (id) {
    case "dawn-mist":
      g = { lift: [0.006, 0.008, 0.012], gain: [0.99, 1.0, 1.03], saturation: 0.9, contrast: 0.97, vignette: 0.2 };
      break;
    case "high-sun":
      g = { lift: [0.002, 0.003, 0.005], gain: [1.0, 1.0, 0.99], saturation: 1.02, contrast: 1.05, vignette: 0.16 };
      break;
    case "golden-hour":
      g = { lift: [0.005, 0.004, 0.003], gain: [1.02, 1.0, 0.97], saturation: 0.98, contrast: 1.04, vignette: 0.24 };
      break;
    case "twilight":
      g = { lift: [0.002, 0.004, 0.01], gain: [0.96, 0.99, 1.06], saturation: 0.94, contrast: 1.06, vignette: 0.3 };
      break;
    default:
      g = { ...NEUTRAL_GRADE };
  }
  if (rain > 0) {
    // Overcast rain: flatter, cooler, a little desaturated.
    const k = rain;
    g = {
      lift: [g.lift[0] + 0.004 * k, g.lift[1] + 0.005 * k, g.lift[2] + 0.007 * k],
      gain: [g.gain[0] * (1 - 0.05 * k), g.gain[1] * (1 - 0.03 * k), g.gain[2] * (1 + 0.02 * k)],
      saturation: g.saturation * (1 - 0.16 * k),
      contrast: g.contrast * (1 - 0.06 * k),
      vignette: g.vignette + 0.05 * k,
    };
  }
  return g;
}
