/**
 * The site terrain, shared by the /explore landscape and the homepage massing: a
 * height-field built from lib/site-terrain.ts `groundAt` (the contract stays there)
 * and one material that blends four photographed CC0 grounds per pixel:
 *
 *   lush grass   leafy_grass, on the shaded valley face and the gardens
 *   dry grass    the same set graded to straw, on sunny slopes and crests
 *   leaf litter  forest_leaves_04 (needles and leaves) under the trees and along the
 *                drive, broken by patches of bare forest_ground_04 earth
 *   rock         rock_face_03, projected on three axes so cliffs never smear, with
 *                mossy_rock on the gentler ledges
 *
 * Anti-tiling: every set is sampled at two scales, the far one rotated, blended by a
 * low-frequency noise. Roughness comes from each set's roughness map; in the rain the
 * flat hollows collect puddles (roughness near 0.05, darker, flattened normal) and the
 * rest darkens with the shared wetness (weather-state.ts).
 *
 * Until the textures arrive (or if they fail) the same weights shade the ground in
 * flat vertex colour.
 */
import * as THREE from "three";
import type { PbrTextures } from "./pbr-textures";
import { weatherUniforms } from "./weather-state";

export interface TerrainBounds {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  step: number;
}

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

export function valueNoise(x: number, z: number): number {
  const h = (i: number, j: number) => {
    const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const i = Math.floor(x);
  const j = Math.floor(z);
  const fx = x - i;
  const fz = z - j;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
}

export interface TerrainGeometryOptions {
  bounds: TerrainBounds;
  ground: (x: number, z: number) => number;
  /** 0–1 extra litter/earth weight (drives, paths, under the trees). */
  litter?: (x: number, z: number) => number;
  /** Metres per uv unit (normal-map tiling). */
  uvTile?: number;
}

/**
 * Fresh terrain geometry (callers cache or dispose it). Attributes: position, normal,
 * uv (world xz / uvTile), color (flat fallback), aBlend (grass, rock, litter, tone)
 * and aDry (0 lush … 1 dry).
 */
export function buildTerrainGeometry({ bounds, ground, litter, uvTile = 3 }: TerrainGeometryOptions): THREE.BufferGeometry {
  const nx = Math.round((bounds.x1 - bounds.x0) / bounds.step);
  const nz = Math.round((bounds.z1 - bounds.z0) / bounds.step);
  const g = new THREE.PlaneGeometry(bounds.x1 - bounds.x0, bounds.z1 - bounds.z0, nx, nz);
  g.rotateX(-Math.PI / 2);
  g.translate((bounds.x0 + bounds.x1) / 2, 0, (bounds.z0 + bounds.z1) / 2);
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) pos.setY(i, ground(pos.getX(i), pos.getZ(i)));
  g.computeVertexNormals();

  const normals = g.getAttribute("normal") as THREE.BufferAttribute;
  const uv = g.getAttribute("uv") as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const blend = new Float32Array(pos.count * 4);
  const dry = new Float32Array(pos.count);
  const lush = new THREE.Color("#4F5C43");
  const straw = new THREE.Color("#6E6C4C");
  const rock = new THREE.Color("#6E6656");
  const leaf = new THREE.Color("#5E4C36");
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    uv.setXY(i, x / uvTile, z / uvTile);
    const n = valueNoise(x * 0.045, z * 0.045);
    const n2 = valueNoise(x * 0.17 + 9.1, z * 0.17 - 3.3);
    const ny = normals.getY(i);
    const steep = smooth((0.88 - ny) / 0.3);
    const wRock = Math.min(1, smooth(steep * 1.1 + (n2 - 0.5) * 0.35));
    const extra = litter ? litter(x, z) : 0;
    const wLitter = Math.min(1 - wRock, 0.7 * smooth((n - 0.56) / 0.22) + 0.85 * extra) * (1 - wRock);
    const wGrass = Math.max(0, 1 - wRock - wLitter);
    // Sun from the south: slopes facing +z (and high ground) dry out; the north face stays lush.
    const southFacing = Math.max(0, normals.getZ(i));
    const d = THREE.MathUtils.clamp(southFacing * 1.15 + (valueNoise(x * 0.02 - 4.1, z * 0.02 + 2.7) - 0.45) * 0.9 + steep * 0.25, 0, 1);
    dry[i] = d;
    const tone = 0.84 + 0.3 * valueNoise(x * 0.012 + 4.2, z * 0.012 + 1.7) + (n2 - 0.5) * 0.1;
    blend.set([wGrass, wRock, wLitter, tone], i * 4);
    const gr = lush.clone().lerp(straw, d);
    c.setRGB(gr.r * wGrass + rock.r * wRock + leaf.r * wLitter, gr.g * wGrass + rock.g * wRock + leaf.g * wLitter, gr.b * wGrass + rock.b * wRock + leaf.b * wLitter).multiplyScalar(tone);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  uv.needsUpdate = true;
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  g.setAttribute("aBlend", new THREE.BufferAttribute(blend, 4));
  g.setAttribute("aDry", new THREE.BufferAttribute(dry, 1));
  g.computeBoundingSphere();
  return g;
}

export interface TerrainSets {
  grass: PbrTextures;
  rock: PbrTextures;
  earth: PbrTextures;
  litter: PbrTextures;
  moss: PbrTextures;
}

interface TerrainUniforms {
  [name: string]: THREE.IUniform;
}

/** Linear tints grading each photographed set to the site palette. */
const TINT = {
  lush: new THREE.Vector3(0.34, 0.6, 0.62),
  dry: new THREE.Vector3(0.78, 0.76, 0.48),
  rock: new THREE.Vector3(0.68, 0.93, 1.13),
  earth: new THREE.Vector3(0.95, 0.96, 0.96),
  litter: new THREE.Vector3(0.6, 0.74, 1.1),
  moss: new THREE.Vector3(0.78, 0.86, 0.8),
};

const PARS = /* glsl */ `
varying vec4 vBlend;
varying float vDry;
varying vec3 vTWorld;
varying vec3 vTNormal;
uniform float uWet;
float tHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float tNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(tHash(i), tHash(i + vec2(1.0, 0.0)), u.x), mix(tHash(i + vec2(0.0, 1.0)), tHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float tPuddle() {
  float n = tNoise(vTWorld.xz * 0.21) * 0.65 + tNoise(vTWorld.xz * 0.9) * 0.35;
  float flatK = smoothstep(0.96, 0.995, normalize(vTNormal).y);
  return smoothstep(0.6, 0.68, n) * flatK * smoothstep(0.35, 0.8, uWet) * (1.0 - vBlend.y);
}
#ifdef TERRAIN_TEXTURED
uniform sampler2D uGrass, uGrassN, uGrassR;
uniform sampler2D uRock, uRockN, uRockR;
uniform sampler2D uEarth;
uniform sampler2D uLitter, uLitterN, uLitterR;
uniform sampler2D uMoss;
uniform vec3 uTLush, uTDry, uTRock, uTEarth, uTLitter, uTMoss;
vec3 tWeights() { return vBlend.xyz / max(1e-3, vBlend.x + vBlend.y + vBlend.z); }
const mat2 T_ROT = mat2(0.799, 0.602, -0.602, 0.799);
/* Two scales, the far one rotated, blended by macro noise: no visible repeat. */
vec4 tDual(sampler2D tex, vec2 p, float nearM, float farM) {
  float m = smoothstep(0.25, 0.75, tNoise(p * 0.035));
  return mix(texture2D(tex, p / nearM), texture2D(tex, (T_ROT * p) / farM), 0.35 + 0.3 * m);
}
vec3 tTriplanar(sampler2D tex, float sizeM) {
  vec3 an = abs(normalize(vTNormal));
  an = pow(an, vec3(4.0));
  an /= (an.x + an.y + an.z);
  vec3 p = vTWorld / sizeM;
  return texture2D(tex, p.zy).rgb * an.x + texture2D(tex, p.xz).rgb * an.y + texture2D(tex, p.xy).rgb * an.z;
}
#endif
`;

/**
 * The terrain material. `textured` false keeps the flat vertex-colour blend; call
 * `applyTerrainSets` once the textures have loaded.
 */
export function createTerrainMaterial(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  const uniforms: TerrainUniforms = {
    uWet: weatherUniforms.uWet,
    uGrass: { value: null },
    uGrassN: { value: null },
    uGrassR: { value: null },
    uRock: { value: null },
    uRockN: { value: null },
    uRockR: { value: null },
    uEarth: { value: null },
    uLitter: { value: null },
    uLitterN: { value: null },
    uLitterR: { value: null },
    uMoss: { value: null },
    uTLush: { value: TINT.lush },
    uTDry: { value: TINT.dry },
    uTRock: { value: TINT.rock },
    uTEarth: { value: TINT.earth },
    uTLitter: { value: TINT.litter },
    uTMoss: { value: TINT.moss },
  };
  material.userData.uniforms = uniforms;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 aBlend;\nattribute float aDry;\nvarying vec4 vBlend;\nvarying float vDry;\nvarying vec3 vTWorld;\nvarying vec3 vTNormal;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvBlend = aBlend;\nvDry = aDry;\nvTWorld = (modelMatrix * vec4(position, 1.0)).xyz;\nvTNormal = normalize(mat3(modelMatrix) * normal);",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${PARS}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
float puddle = tPuddle();
#ifdef TERRAIN_TEXTURED
  {
    vec3 w = tWeights();
    vec2 p = vTWorld.xz;
    float dryK = clamp(vDry + (tNoise(p * 0.11) - 0.5) * 0.5, 0.0, 1.0);
    vec3 grass = tDual(uGrass, p, 3.0, 17.0).rgb;
    vec3 g = grass * mix(uTLush, uTDry, dryK);
    float mossy = smoothstep(0.55, 0.85, normalize(vTNormal).y) * smoothstep(0.3, 0.7, tNoise(p * 0.07 + 3.1));
    vec3 r = mix(tTriplanar(uRock, 5.0) * uTRock, tTriplanar(uMoss, 3.0) * uTMoss, mossy * 0.8);
    float bare = smoothstep(0.45, 0.75, tNoise(p * 0.09 - 7.7));
    vec3 l = mix(tDual(uLitter, p, 2.2, 13.0).rgb * uTLitter, tDual(uEarth, p, 3.6, 23.0).rgb * uTEarth, bare * 0.6);
    diffuseColor.rgb = (g * w.x + r * w.y + l * w.z) * vBlend.w * diffuse;
  }
#endif
  diffuseColor.rgb *= 1.0 - 0.22 * uWet * (1.0 - vBlend.y * 0.4) - 0.18 * puddle;`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
#ifdef TERRAIN_TEXTURED
  {
    vec3 w = tWeights();
    vec2 p = vTWorld.xz;
    float rg = texture2D(uGrassR, p / 3.0).g;
    float rr = tTriplanar(uRockR, 5.0).g;
    float rl = texture2D(uLitterR, p / 2.2).g;
    roughnessFactor = clamp(rg * w.x + rr * w.y + rl * w.z, 0.35, 1.0) * roughness;
  }
#endif
  roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.62, uWet);
  roughnessFactor = mix(roughnessFactor, 0.05, puddle);`,
      )
      .replace(
        "vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;",
        `#ifdef TERRAIN_TEXTURED
  vec3 tw = tWeights();
  vec3 mapN = (texture2D(uGrassN, vNormalMapUv).xyz * 2.0 - 1.0) * tw.x
    + (texture2D(uRockN, vNormalMapUv * 0.6).xyz * 2.0 - 1.0) * tw.y
    + (texture2D(uLitterN, vNormalMapUv * 1.36).xyz * 2.0 - 1.0) * tw.z;
  mapN.xy *= 1.0 - puddle;
#else
  vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
#endif`,
      );
  };
  material.customProgramCacheKey = () => "sukoon-terrain-v3";
  return material;
}

/** Bind loaded sets (repeat 1; the shader tiles by world position) and switch to textured. */
export function applyTerrainSets(material: THREE.MeshStandardMaterial, sets: TerrainSets): void {
  const u = material.userData.uniforms as TerrainUniforms;
  u.uGrass.value = sets.grass.map;
  u.uGrassN.value = sets.grass.normalMap;
  u.uGrassR.value = sets.grass.roughnessMap ?? sets.grass.map;
  u.uRock.value = sets.rock.map;
  u.uRockN.value = sets.rock.normalMap;
  u.uRockR.value = sets.rock.roughnessMap ?? sets.rock.map;
  u.uEarth.value = sets.earth.map;
  u.uLitter.value = sets.litter.map;
  u.uLitterN.value = sets.litter.normalMap;
  u.uLitterR.value = sets.litter.roughnessMap ?? sets.litter.map;
  u.uMoss.value = sets.moss.map;
  material.normalMap = sets.grass.normalMap;
  material.normalScale.set(0.85, 0.85);
  material.defines = { ...material.defines, TERRAIN_TEXTURED: "" };
  material.color.set("#ffffff");
  material.roughness = 1;
  material.needsUpdate = true;
}
