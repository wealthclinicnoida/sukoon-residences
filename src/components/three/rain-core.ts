/**
 * Rain, shared by the homepage massing and the R3F scenes: one draw of instanced
 * streak quads in a box that wraps around the camera, so it always rains where you
 * look and the cost never grows with the scene. Streaks slant with the gusting wind,
 * keep at least a pixel wide (fading instead of shimmering), and stay out of an
 * optional exclusion box (a building's covered volume, or the room a 360° tour stands
 * in). Lives on NO_REFLECT_LAYER, so mirrors and shadows ignore it.
 */
import * as THREE from "three";
import { NO_REFLECT_LAYER } from "./post-state";

const VERTEX = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
uniform vec3 uCam;
uniform vec3 uBox;
uniform vec2 uWind;
uniform float uFall;
uniform float uLength;
uniform float uWidth;
uniform float uAmount;
uniform float uPixel;
uniform vec3 uExMin;
uniform vec3 uExMax;
varying vec2 vUv;
varying float vAlpha;
void main() {
  vUv = uv;
  vec3 vel = vec3(uWind.x, -uFall, uWind.y) * (0.85 + 0.3 * aSeed.w);
  vec3 p = aSeed.xyz * uBox + vel * uTime;
  p = mod(p - uCam + 0.5 * uBox, uBox) + uCam - 0.5 * uBox;
  vec3 axis = normalize(vel);
  vec3 toCam = cameraPosition - p;
  float dist = length(toCam);
  vec3 side = normalize(cross(axis, toCam / max(dist, 1e-3)));
  float w = max(uWidth, dist * uPixel * 1.1);
  vec3 world = p + axis * position.y * uLength + side * position.x * w;
  float inside = step(uExMin.x, p.x) * step(p.x, uExMax.x) * step(uExMin.y, p.y) * step(p.y, uExMax.y) * step(uExMin.z, p.z) * step(p.z, uExMax.z);
  vAlpha = (uWidth / w) * smoothstep(0.6, 2.2, dist) * (1.0 - smoothstep(0.32, 0.5, dist / max(uBox.x, 1.0))) * (1.0 - inside);
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vUv;
varying float vAlpha;
void main() {
  float along = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.7, 1.0, vUv.y));
  float across = 1.0 - abs(vUv.x - 0.5) * 2.0;
  float a = along * across * vAlpha * uOpacity;
  if (a < 0.004) discard;
  gl_FragColor = vec4(uColor, a);
  #include <colorspace_fragment>
}`;

export interface RainOptions {
  count: number;
  /** Size of the camera-centred box (m). */
  box: [number, number, number];
  length?: number;
  width?: number;
  /** Points inside this box never show a streak (covered or indoor volume). */
  exclude?: { min: [number, number, number]; max: [number, number, number] };
}

export interface RainSystem {
  mesh: THREE.Mesh;
  /** Per frame: camera, animated time, amount 0–1, gust 0–1, streak colour, pixel angle. */
  update(camera: THREE.PerspectiveCamera, time: number, amount: number, gust: number, color: THREE.Color, viewportHeight: number): void;
  dispose(): void;
}

export function createRain(opts: RainOptions): RainSystem {
  const quad = new THREE.PlaneGeometry(1, 1);
  quad.translate(0, 0.5, 0);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = quad.index;
  geometry.setAttribute("position", quad.getAttribute("position"));
  geometry.setAttribute("uv", quad.getAttribute("uv"));
  const seeds = new Float32Array(opts.count * 4);
  let s = 1234567;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < seeds.length; i++) seeds[i] = rand();
  geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4));
  geometry.instanceCount = opts.count;
  quad.dispose();

  const ex = opts.exclude ?? { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] };
  const uniforms = {
    uTime: { value: 0 },
    uCam: { value: new THREE.Vector3() },
    uBox: { value: new THREE.Vector3(...opts.box) },
    uWind: { value: new THREE.Vector2(1.2, 0.4) },
    uFall: { value: 9.5 },
    uLength: { value: opts.length ?? 0.75 },
    uWidth: { value: opts.width ?? 0.011 },
    uAmount: { value: 0 },
    uPixel: { value: 0.001 },
    uExMin: { value: new THREE.Vector3(...ex.min) },
    uExMax: { value: new THREE.Vector3(...ex.max) },
    uColor: { value: new THREE.Color(0.8, 0.82, 0.85) },
    uOpacity: { value: 0.55 },
  };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  mesh.layers.set(NO_REFLECT_LAYER);
  mesh.visible = false;

  return {
    mesh,
    update(camera, time, amount, gust, color, viewportHeight) {
      mesh.visible = amount > 0.01;
      if (!mesh.visible) return;
      uniforms.uTime.value = time;
      uniforms.uCam.value.setFromMatrixPosition(camera.matrixWorld);
      uniforms.uAmount.value = amount;
      // Seeds are random, so drawing the first N instances thins the volume evenly.
      geometry.instanceCount = Math.max(1, Math.ceil(opts.count * Math.min(1, amount)));
      const g = 1 + gust * (1.4 + Math.sin(time * 0.37) * 0.8 + Math.sin(time * 1.13) * 0.35);
      uniforms.uWind.value.set(1.1 * g, 0.45 * g);
      uniforms.uColor.value.copy(color);
      uniforms.uPixel.value = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / Math.max(1, viewportHeight);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
