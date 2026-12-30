/**
 * Procedural boulders for the site dressing (instanced boulders, outcrops and scree),
 * shared by /explore and the homepage massing. A few seeded shapes (a welded
 * icosphere pushed out by layered noise, flattened underneath so it sits in the
 * ground) wear the photographed CC0 mossy_rock and rock_face_03 sets, projected on
 * three world axes, with moss gathering on the upward faces. Exterior only, so they
 * take the shared rain wetness.
 */
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { PbrTextures } from "./pbr-textures";
import { applyWetness } from "./weather-state";

function hash3(x: number, y: number, z: number, seed: number) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 17.3) * 43758.5453;
  return s - Math.floor(s);
}

function noise3(x: number, y: number, z: number, seed: number) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const k = Math.floor(z);
  const fx = x - i;
  const fy = y - j;
  const fz = z - k;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const w = fz * fz * (3 - 2 * fz);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(
    l(l(hash3(i, j, k, seed), hash3(i + 1, j, k, seed), u), l(hash3(i, j + 1, k, seed), hash3(i + 1, j + 1, k, seed), u), v),
    l(l(hash3(i, j, k + 1, seed), hash3(i + 1, j, k + 1, seed), u), l(hash3(i, j + 1, k + 1, seed), hash3(i + 1, j + 1, k + 1, seed), u), v),
    w,
  );
}

/** A unit boulder (about 1 m across, base near y = 0). Fresh geometry: cache or dispose it. */
export function buildBoulder(seed: number, detail = 3): THREE.BufferGeometry {
  const ico = new THREE.IcosahedronGeometry(0.5, detail);
  ico.deleteAttribute("normal");
  ico.deleteAttribute("uv");
  const g = mergeVertices(ico);
  ico.dispose();
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const stretch = new THREE.Vector3(1 + hash3(1, 2, 3, seed) * 0.5, 0.62 + hash3(4, 5, 6, seed) * 0.3, 0.85 + hash3(7, 8, 9, seed) * 0.4);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Layered noise plus a few planar facets: weathered, not blobby.
    let n = noise3(x * 2.2, y * 2.2, z * 2.2, seed) * 0.32 + noise3(x * 5.1, y * 5.1, z * 5.1, seed + 3) * 0.12 + noise3(x * 11, y * 11, z * 11, seed + 9) * 0.04;
    n += Math.max(0, x * 0.8 + z * 0.3 - 0.28) * -0.4 + Math.max(0, -z * 0.9 + y * 0.2 - 0.3) * -0.35;
    const k = 0.82 + n;
    let px = x * k * stretch.x;
    let py = y * k * stretch.y;
    const pz = z * k * stretch.z;
    if (py < -0.05) py *= 0.45;
    px *= 1 + Math.max(0, -py) * 0.2;
    pos.setXYZ(i, px, py + 0.16, pz);
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

const ROCK_PARS = /* glsl */ `
varying vec3 vRockWorld;
varying vec3 vRockNormal;
uniform sampler2D uRockMap, uRockNor, uMossMap, uMossNor, uMossRough;
uniform vec3 uRockTint;
uniform vec3 uMossTint;
float rockMossK() {
  vec3 n = normalize(vRockNormal);
  return smoothstep(0.35, 0.8, n.y);
}
vec3 rockTri(sampler2D t, float s) {
  vec3 an = pow(abs(normalize(vRockNormal)), vec3(4.0));
  an /= (an.x + an.y + an.z);
  vec3 p = vRockWorld / s;
  return texture2D(t, p.zy).rgb * an.x + texture2D(t, p.xz).rgb * an.y + texture2D(t, p.xy).rgb * an.z;
}
`;

/** Boulder material: flat stone grey until `applyRockSets` binds the photographs. */
export function createRockMaterial(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ color: "#7A7468", roughness: 0.92, metalness: 0 });
  const uniforms = {
    uRockMap: { value: null as THREE.Texture | null },
    uRockNor: { value: null as THREE.Texture | null },
    uMossMap: { value: null as THREE.Texture | null },
    uMossNor: { value: null as THREE.Texture | null },
    uMossRough: { value: null as THREE.Texture | null },
    uRockTint: { value: new THREE.Vector3(0.8, 0.95, 1.1) },
    uMossTint: { value: new THREE.Vector3(0.78, 0.84, 0.74) },
  };
  material.userData.uniforms = uniforms;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRockWorld;\nvarying vec3 vRockNormal;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
#ifdef USE_INSTANCING
  mat4 rockModel = modelMatrix * instanceMatrix;
#else
  mat4 rockModel = modelMatrix;
#endif
vRockWorld = (rockModel * vec4(position, 1.0)).xyz;
vRockNormal = normalize(mat3(rockModel) * normal);`,
      );
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\n${ROCK_PARS}`).replace(
      "#include <color_fragment>",
      `#include <color_fragment>
#ifdef ROCK_TEXTURED
  float mossK = rockMossK();
  vec3 stone = rockTri(uRockMap, 2.6) * uRockTint;
  vec3 moss = rockTri(uMossMap, 1.6) * uMossTint;
  diffuseColor.rgb *= mix(stone, moss, mossK);
#endif`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
#ifdef ROCK_TEXTURED
  roughnessFactor = mix(0.82, 0.95, rockMossK());
#endif`,
    );
  };
  material.customProgramCacheKey = () => "sukoon-rock";
  // Instance colours (setColorAt) tint each boulder; the flat colour stays as the fallback.
  return applyWetness(material, { porosity: 0.35 });
}

export function applyRockSets(material: THREE.MeshStandardMaterial, rock: PbrTextures, moss: PbrTextures): void {
  const u = material.userData.uniforms as Record<string, THREE.IUniform>;
  u.uRockMap.value = rock.map;
  u.uRockNor.value = rock.normalMap;
  u.uMossMap.value = moss.map;
  u.uMossNor.value = moss.normalMap;
  u.uMossRough.value = moss.roughnessMap;
  material.defines = { ...material.defines, ROCK_TEXTURED: "" };
  material.color.set("#ffffff");
  material.needsUpdate = true;
}
