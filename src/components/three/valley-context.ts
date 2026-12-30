/**
 * The 360° outlook around the site, shared by /explore, the tours (through the
 * windows) and the homepage massing. Pure three.js builders; callers own and dispose
 * what they build (R3F wraps them in cached geometry, the massing tracks them).
 *
 *   far terrain   foothill spurs east and west, the mountain rising behind (south),
 *                 a wide valley floor to the north and the far bank beyond it. It
 *                 meets lib/site-terrain.ts `groundAt` exactly at the site grid's
 *                 edge and sinks just under it inside, so the two never part.
 *   Ganga         a curved ribbon (not a straight strip) with sand and shingle bars,
 *                 reflecting the live sky by Fresnel, drifting with the current.
 *   far forest    one merged mesh of simple conifer silhouettes on the spurs.
 *   valley lights sparse warm points along the river towns and on the far slopes,
 *                 lit only after dusk (duskOf > 0.35).
 *
 * Indicative only, like the site terrain: no survey data stands behind these shapes.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { groundAt, VALLEY_FLOOR } from "@/lib/site-terrain";
import { valueNoise } from "./terrain-material";

/** The site terrain grid (components/explore/exterior/Landscape.tsx). */
export const SITE_GRID = { x0: -200, x1: 200, z0: -240, z1: 120 } as const;
const RIVER_Y = VALLEY_FLOOR - 0.4;

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** Ridged multi-octave noise, 0..1, crests sharp. */
function ridged(x: number, z: number, octaves = 4): number {
  let s = 0;
  let a = 0.5;
  let f = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = 1 - Math.abs(valueNoise(x * f + i * 13.1, z * f - i * 7.7) * 2 - 1);
    s += a * n * n;
    norm += a;
    a *= 0.5;
    f *= 2.03;
  }
  return s / norm;
}

/** River centreline z at x: a broad meander across the valley floor. */
export function gangaCentre(x: number): number {
  return -400 + 95 * Math.sin(x * 0.0017 + 0.7) + 38 * Math.sin(x * 0.0043 - 1.1);
}

export function gangaHalfWidth(x: number): number {
  return 46 + 16 * Math.sin(x * 0.0031 + 2.0) + 8 * Math.sin(x * 0.011);
}

/** Distance outside the site grid (0 inside it). */
function outsideGrid(x: number, z: number): number {
  const dx = Math.max(SITE_GRID.x0 - x, 0, x - SITE_GRID.x1);
  const dz = Math.max(SITE_GRID.z0 - z, 0, z - SITE_GRID.z1);
  return Math.hypot(dx, dz);
}

/** The far hills alone (metres above the valley-floor datum), before blending to the site. */
function hills(x: number, z: number): number {
  const r = Math.hypot(x, z);
  // The mountain behind (south) keeps rising toward the town above.
  const south = Math.max(0, z - 40) * 0.2 * (0.8 + 0.4 * valueNoise(x * 0.002, z * 0.002));
  // Spurs running down to the valley on both flanks, sharper with distance.
  const spurAmp = (55 + Math.min(240, r * 0.11)) * smooth((Math.abs(x) - 160) / 260);
  const spurs = ridged(x * 0.0028 + 3.1, z * 0.0019 - 1.7) * spurAmp;
  // Valley floor flattens to the north; the far bank rises beyond the river.
  const floorMask = smooth((-z - 230) / 220) * (1 - smooth((-z - 640) / 260));
  const farBank = smooth((-z - 640) / 520) * (55 + 110 * ridged(x * 0.0022 - 5.2, z * 0.0024 + 0.4));
  let h = (south + spurs) * (1 - floorMask) + farBank;
  // Gentle terraces and fans on the floor itself.
  h += floorMask * (valueNoise(x * 0.01, z * 0.01) - 0.5) * 3;
  return h;
}

/** Far-terrain height at a world position: equal to `groundAt` at the grid edge, hills beyond. */
export function farGround(x: number, z: number): number {
  const out = outsideGrid(x, z);
  const site = groundAt(x, z);
  if (out <= 0) return site - 1.6;
  const blend = smooth(out / 260);
  let y = site - 1.6 * (1 - smooth(out / 8)) + hills(x, z) * blend;
  // Carve the river channel, leaving sand and shingle bars in the inner bends.
  const d = Math.abs(z - gangaCentre(x));
  const hw = gangaHalfWidth(x);
  if (d < hw + 40) {
    const bank = smooth((d - hw + 6) / 40);
    const bed = RIVER_Y - 2.2;
    const bar = smooth((valueNoise(x * 0.012 + 7.3, z * 0.03) - 0.6) / 0.12) * 2.8 * (1 - smooth(d / (hw * 0.95)) * 0.4);
    y = THREE.MathUtils.lerp(bed + bar, Math.max(y, RIVER_Y + 0.6), bank);
  }
  return y;
}

/* ------------------------------------------------------------------ */
/* Far terrain                                                         */
/* ------------------------------------------------------------------ */

/** Polar grid from `r0` to `r1`, rings spaced geometrically (dense near the site). */
export function buildFarTerrain(r0 = 110, r1 = 2900, rings = 136, segments = 480): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const sand: number[] = [];
  const forest = new THREE.Color("#2F3B2A");
  const meadow = new THREE.Color("#5B6142");
  const scrub = new THREE.Color("#6E6549");
  const rockC = new THREE.Color("#6A6457");
  const sandC = new THREE.Color("#B9AE96");
  const c = new THREE.Color();
  const ys: number[][] = [];
  for (let i = 0; i <= rings; i++) {
    const r = i === 0 ? r0 : r0 * Math.pow(r1 / r0, i / rings);
    const row: number[] = [];
    for (let j = 0; j < segments; j++) {
      const a = (j / segments) * Math.PI * 2;
      const x = Math.sin(a) * r;
      const z = -Math.cos(a) * r;
      const y = farGround(x, z);
      row.push(y);
      positions.push(x, y, z);
    }
    ys.push(row);
  }
  // Colours from height, slope and the river's banks.
  for (let i = 0; i <= rings; i++) {
    const r = i === 0 ? r0 : r0 * Math.pow(r1 / r0, i / rings);
    for (let j = 0; j < segments; j++) {
      const a = (j / segments) * Math.PI * 2;
      const x = Math.sin(a) * r;
      const z = -Math.cos(a) * r;
      const y = ys[i][j];
      const yn = ys[Math.min(rings, i + 1)][j];
      const yt = ys[i][(j + 1) % segments];
      const dr = i < rings ? r0 * Math.pow(r1 / r0, (i + 1) / rings) - r : 1;
      const slope = Math.hypot((yn - y) / Math.max(1, dr), (yt - y) / Math.max(1, (r * Math.PI * 2) / segments));
      const height = y - VALLEY_FLOOR;
      const forestK = smooth((height - 6) / 30) * (0.55 + 0.45 * valueNoise(x * 0.006, z * 0.006));
      c.copy(meadow).lerp(scrub, smooth((valueNoise(x * 0.004 + 9, z * 0.004) - 0.4) / 0.3) * 0.7);
      c.lerp(forest, forestK);
      c.lerp(rockC, smooth((slope - 0.7) / 0.5) * 0.7);
      const d = Math.abs(z - gangaCentre(x)) - gangaHalfWidth(x);
      const s = (1 - smooth((d + 4) / 34)) * (1 - smooth((y - RIVER_Y - 2.4) / 2.5));
      c.lerp(sandC, s * 0.85);
      sand.push(s);
      const tone = 0.85 + 0.3 * valueNoise(x * 0.02 - 3, z * 0.02 + 5);
      colors.push(c.r * tone, c.g * tone, c.b * tone);
    }
  }
  const index: number[] = [];
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segments; j++) {
      const a = i * segments + j;
      const b = i * segments + ((j + 1) % segments);
      const c2 = (i + 1) * segments + j;
      const d = (i + 1) * segments + ((j + 1) % segments);
      // Counter-clockwise seen from above (normal up): front faces toward the sky.
      index.push(a, b, c2, b, d, c2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  g.setAttribute("aSand", new THREE.Float32BufferAttribute(sand, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/**
 * Far-terrain material: vertex colours with a procedural forest canopy (clumped
 * crowns, bump-shaded from the sun) that dissolves with distance, sand on the bars.
 */
export function createFarTerrainMaterial(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aSand;\nvarying float vSand;\nvarying vec3 vFarWorld;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSand = aSand;\nvFarWorld = (modelMatrix * vec4(position, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying float vSand;
varying vec3 vFarWorld;
float fHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float fNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(fHash(i), fHash(i + vec2(1.0, 0.0)), u.x), mix(fHash(i + vec2(0.0, 1.0)), fHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float canopy(vec2 p) { return fNoise(p * 0.11) * 0.6 + fNoise(p * 0.31 + 4.0) * 0.4; }
vec3 farBump(vec3 surfPos, vec3 surfNorm, float h) {
  vec3 dx = dFdx(surfPos), dy = dFdy(surfPos);
  vec3 r1 = cross(dy, surfNorm), r2 = cross(surfNorm, dx);
  float det = dot(dx, r1);
  vec2 dh = vec2(dFdx(h), dFdy(h));
  vec3 grad = sign(det) * (dh.x * r1 + dh.y * r2);
  return normalize(abs(det) * surfNorm - grad);
}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
float fDist = length(vFarWorld - cameraPosition);
float fCan = canopy(vFarWorld.xz);
float fFade = 1.0 - smoothstep(450.0, 1600.0, fDist);
float green = clamp((diffuseColor.g - diffuseColor.r) * 12.0 + 0.4, 0.0, 1.0) * (1.0 - vSand);
diffuseColor.rgb *= mix(1.0, 0.62 + 0.62 * fCan, green * mix(0.45, 1.0, fFade));`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
normal = farBump(-vViewPosition, normal, fCan * 2.6 * green * fFade);`,
      );
  };
  material.customProgramCacheKey = () => "sukoon-far-terrain";
  return material;
}

/* ------------------------------------------------------------------ */
/* The Ganga                                                           */
/* ------------------------------------------------------------------ */

export function buildGanga(x0 = -2900, x1 = 2900, step = 14): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const edge: number[] = [];
  const n = Math.round((x1 - x0) / step);
  const across = 6;
  for (let i = 0; i <= n; i++) {
    const x = x0 + i * step;
    const zc = gangaCentre(x);
    const hw = gangaHalfWidth(x);
    // Ribbon perpendicular to the flow direction.
    const dz = (gangaCentre(x + 1) - gangaCentre(x - 1)) / 2;
    const len = Math.hypot(1, dz);
    const nx = -dz / len;
    const nz = 1 / len;
    for (let k = 0; k <= across; k++) {
      const t = k / across;
      const o = (t * 2 - 1) * (hw + 6);
      positions.push(x + nx * o, RIVER_Y, zc + nz * o);
      uvs.push(x / 60, t);
      edge.push(Math.abs(t * 2 - 1));
    }
  }
  const index: number[] = [];
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < across; k++) {
      const a = i * (across + 1) + k;
      const b = a + across + 1;
      // Counter-clockwise seen from above (normal up), so the ribbon is not culled.
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute("aEdge", new THREE.Float32BufferAttribute(edge, 1));
  g.setIndex(index);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

const RIVER_VERTEX = /* glsl */ `
attribute float aEdge;
varying vec2 vUv;
varying float vEdge;
varying vec3 vWorld;
#include <common>
#include <fog_pars_vertex>
void main() {
  vUv = uv;
  vEdge = aEdge;
  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  vec4 mvPosition = viewMatrix * vec4(vWorld, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const RIVER_FRAGMENT = /* glsl */ `
uniform vec3 uHorizon;
uniform vec3 uZenith;
uniform vec3 uDeep;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uTime;
uniform float uRain;
varying vec2 vUv;
varying float vEdge;
varying vec3 vWorld;
#include <common>
#include <fog_pars_fragment>
float rHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float rNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(rHash(i), rHash(i + vec2(1.0, 0.0)), u.x), mix(rHash(i + vec2(0.0, 1.0)), rHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
void main() {
  // Current runs along the ribbon: streaks stretched with the flow.
  vec2 p = vec2(vUv.x * 9.0 - uTime * 0.35, vUv.y * 3.0);
  float n1 = rNoise(p * vec2(1.0, 4.0));
  float n2 = rNoise(p * vec2(2.3, 7.0) + 5.0 + uTime * 0.05);
  vec3 n = normalize(vec3((n1 - 0.5) * 0.09 + (n2 - 0.5) * 0.05, 1.0, (n2 - 0.5) * 0.07));
  vec3 V = normalize(cameraPosition - vWorld);
  float fres = 0.02 + 0.98 * pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 5.0);
  vec3 R = reflect(-V, n);
  vec3 sky = mix(uHorizon, uZenith, clamp(R.y * 2.5, 0.0, 1.0));
  vec3 body = uDeep * (0.75 + 0.5 * n1);
  vec3 col = mix(body, sky, clamp(fres * 1.15, 0.0, 1.0));
  vec3 H = normalize(uSunDir + V);
  col += uSunColor * pow(max(dot(n, H), 0.0), 380.0) * 3.0 * smoothstep(-0.02, 0.06, uSunDir.y);
  // Shallow, silty margins.
  col = mix(col, uDeep * 1.9 + 0.04, smoothstep(0.62, 1.0, vEdge) * 0.6);
  float alpha = 1.0 - smoothstep(0.86, 1.0, vEdge);
  col *= 1.0 - 0.08 * uRain;
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export function createRiverMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uHorizon: { value: new THREE.Color() },
      uZenith: { value: new THREE.Color() },
      uDeep: { value: new THREE.Color("#2E4A45") },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uSunColor: { value: new THREE.Color() },
      uTime: { value: 0 },
      uRain: { value: 0 },
    },
    vertexShader: RIVER_VERTEX,
    fragmentShader: RIVER_FRAGMENT,
    transparent: true,
    depthWrite: true,
    fog: true,
  });
}

/* ------------------------------------------------------------------ */
/* Far forest silhouettes                                              */
/* ------------------------------------------------------------------ */

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One merged mesh of low conifer silhouettes (two stacked cones) across the spurs. */
export function buildFarForest(count = 2600, r0 = 215, r1 = 1150): THREE.BufferGeometry {
  const rand = mulberry(7781);
  const parts: THREE.BufferGeometry[] = [];
  const lower = new THREE.ConeGeometry(0.42, 0.62, 6, 1);
  lower.translate(0, 0.42, 0);
  const upper = new THREE.ConeGeometry(0.28, 0.5, 6, 1);
  upper.translate(0, 0.78, 0);
  const unit = mergeGeometries([lower, upper]);
  lower.dispose();
  upper.dispose();
  const unitColors = new Float32Array(unit.getAttribute("position").count * 3);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const tones = [new THREE.Color("#26332A"), new THREE.Color("#2E3A2B"), new THREE.Color("#344032"), new THREE.Color("#3B3F2C")];
  let placed = 0;
  let guard = 0;
  while (placed < count && guard++ < count * 12) {
    const r = r0 + Math.pow(rand(), 1.6) * (r1 - r0);
    const a = rand() * Math.PI * 2;
    const x = Math.sin(a) * r;
    const z = -Math.cos(a) * r;
    if (outsideGrid(x, z) < 6) continue;
    const y = farGround(x, z);
    if (y < VALLEY_FLOOR + 5) continue;
    if (Math.abs(z - gangaCentre(x)) < gangaHalfWidth(x) + 30) continue;
    // Forest in patches, thicker on the spurs and the mountain behind.
    if (valueNoise(x * 0.006, z * 0.006) < 0.36 + rand() * 0.2) continue;
    const h = 9 + rand() * 10;
    const g = unit.clone();
    s.set(h * (0.8 + rand() * 0.4), h, h * (0.8 + rand() * 0.4));
    q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, rand() * Math.PI * 2);
    p.set(x, y - 0.8, z);
    m.compose(p, q, s);
    g.applyMatrix4(m);
    const tone = tones[Math.floor(rand() * tones.length)];
    const v = 0.85 + rand() * 0.3;
    for (let i = 0; i < unitColors.length; i += 3) {
      unitColors[i] = tone.r * v;
      unitColors[i + 1] = tone.g * v;
      unitColors[i + 2] = tone.b * v;
    }
    g.setAttribute("color", new THREE.BufferAttribute(unitColors.slice(), 3));
    parts.push(g);
    placed++;
  }
  unit.dispose();
  const merged = parts.length ? mergeGeometries(parts) : new THREE.BufferGeometry();
  for (const g of parts) g.dispose();
  merged.computeBoundingSphere();
  return merged;
}

/* ------------------------------------------------------------------ */
/* Valley lights                                                       */
/* ------------------------------------------------------------------ */

export function buildValleyLights(count = 900): THREE.BufferGeometry {
  const rand = mulberry(9913);
  const positions: number[] = [];
  const sizes: number[] = [];
  const phase: number[] = [];
  // River towns downstream (east) and a village or two across the water.
  const towns = [
    { x: 760, z: gangaCentre(760) + 110, r: 160, n: 0.34 },
    { x: 1250, z: gangaCentre(1250) - 120, r: 210, n: 0.22 },
    { x: -620, z: gangaCentre(-620) + 90, r: 90, n: 0.1 },
    { x: 260, z: gangaCentre(260) - 150, r: 70, n: 0.06 },
  ];
  for (let i = 0; i < count; i++) {
    let x: number;
    let z: number;
    const pick = rand();
    let acc = 0;
    const town = towns.find((t) => (acc += t.n) > pick);
    if (town) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * town.r;
      x = town.x + Math.cos(a) * r;
      z = town.z + Math.sin(a) * r * 0.6;
    } else {
      // Scattered farmsteads on the far slopes.
      const a = rand() * Math.PI * 2;
      const r = 400 + rand() * 1600;
      x = Math.sin(a) * r;
      z = -Math.cos(a) * r;
    }
    if (outsideGrid(x, z) < 20) continue;
    if (Math.abs(z - gangaCentre(x)) < gangaHalfWidth(x) + 6) continue;
    const y = farGround(x, z) + 1.5;
    positions.push(x, y, z);
    sizes.push(0.6 + rand() * 1.2);
    phase.push(rand() * 100);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("aSize", new THREE.Float32BufferAttribute(sizes, 1));
  g.setAttribute("aPhase", new THREE.Float32BufferAttribute(phase, 1));
  g.computeBoundingSphere();
  return g;
}

export function createValleyLightsMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uOn: { value: 0 }, uTime: { value: 0 }, uScale: { value: 400 }, uColor: { value: new THREE.Color("#FFC983") } },
    vertexShader: /* glsl */ `
attribute float aSize;
attribute float aPhase;
uniform float uScale;
uniform float uTime;
varying float vFlicker;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vFlicker = 0.82 + 0.18 * sin(uTime * 1.7 + aPhase) * sin(uTime * 0.6 + aPhase * 1.3);
  gl_PointSize = clamp(aSize * uScale / -mv.z, 1.2, 5.0);
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: /* glsl */ `
uniform float uOn;
uniform vec3 uColor;
varying float vFlicker;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float a = smoothstep(0.5, 0.0, d);
  if (a * uOn < 0.01) discard;
  gl_FragColor = vec4(uColor * (2.6 * vFlicker) * a * uOn, a * uOn);
  #include <colorspace_fragment>
}`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
}
