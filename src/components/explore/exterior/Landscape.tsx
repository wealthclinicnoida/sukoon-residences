"use client";

/**
 * The site: a steep ridge of chir pine and deodar that the building is stepped into.
 * The slope rises gently behind it (south, uphill, where the plinth is buried) and falls
 * away hard in front of it (north) into a deep valley, with the Ganga far below. A cut
 * motor court on the east flank serves the B2 arrival.
 *
 * Terrain is smooth-shaded and textured with three CC0 photographic sets (grass, rock,
 * forest earth; lib/pbr-sets.ts) blended by per-vertex weights: rock on the steep faces,
 * earth in patches and along the drive, grass everywhere else. Grass and earth are
 * sampled at two scales to hide tiling; rock is projected on two planes so cliffs do not
 * smear. Until the textures arrive the same weights shade it in flat colour.
 *
 * The terrain (lib/site-terrain.ts) is schematic: the real contours await the plot survey.
 */
import { useFrame } from "@react-three/fiber";
import { useEffect } from "react";
import * as THREE from "three";
import { mulberry32 } from "@/lib/plates";
import { COURT, DRIVE, groundAt, SITE_HX, VALLEY_FLOOR } from "@/lib/site-terrain";
import { cachedGeometry } from "@/components/three/geometry";
import { customMaterial, presetMaterial } from "@/components/three/materials";
import { duskOf, liveMood } from "@/components/three/mood";
import { loadPbrSet } from "@/components/three/pbr-textures";
import { Forest, type TreeSpec } from "@/components/three/Vegetation";
import { Bx } from "@/components/explore/residence/parts";

const HX = SITE_HX;

/* ------------------------------------------------------------------ */
/* Terrain                                                             */
/* ------------------------------------------------------------------ */

const TERRAIN = { x0: -200, x1: 200, z0: -240, z1: 120, step: 1.6 };
/** Near tiling of the grass normal map, in metres (the geometry's uv is world x/z over this). */
const UV_TILE = 3;

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

function valueNoise(x: number, z: number): number {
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

function nearDrive(x: number, z: number): number {
  const dx = Math.max(COURT.x0 - x, 0, x - (COURT.x1 + 0.6));
  const dz = Math.max(COURT.z0 - z, 0, z - (COURT.z1 + 0.6));
  const court = Math.hypot(dx, dz);
  const ddx = Math.max(DRIVE.x0 - x, 0, x - DRIVE.x1);
  const ddz = Math.max(COURT.z1 - z, 0, z - 72);
  const drive = Math.hypot(ddx, ddz);
  return 1 - smooth(Math.min(court, drive) / 5);
}

function terrainGeometry(): THREE.BufferGeometry {
  return cachedGeometry("site-terrain-v2", () => {
    const nx = Math.round((TERRAIN.x1 - TERRAIN.x0) / TERRAIN.step);
    const nz = Math.round((TERRAIN.z1 - TERRAIN.z0) / TERRAIN.step);
    const g = new THREE.PlaneGeometry(TERRAIN.x1 - TERRAIN.x0, TERRAIN.z1 - TERRAIN.z0, nx, nz);
    g.rotateX(-Math.PI / 2);
    g.translate((TERRAIN.x0 + TERRAIN.x1) / 2, 0, (TERRAIN.z0 + TERRAIN.z1) / 2);
    const pos = g.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) pos.setY(i, groundAt(pos.getX(i), pos.getZ(i)));
    g.computeVertexNormals();

    const normals = g.getAttribute("normal") as THREE.BufferAttribute;
    const uv = g.getAttribute("uv") as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const blend = new Float32Array(pos.count * 4);
    const grass = new THREE.Color("#55604A");
    const rock = new THREE.Color("#6E6656");
    const earth = new THREE.Color("#6A5A44");
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      uv.setXY(i, x / UV_TILE, z / UV_TILE);
      const n = valueNoise(x * 0.045, z * 0.045);
      const n2 = valueNoise(x * 0.17 + 9.1, z * 0.17 - 3.3);
      const steep = smooth((0.88 - normals.getY(i)) / 0.3);
      const wRock = Math.min(1, smooth(steep * 1.1 + (n2 - 0.5) * 0.35));
      const wEarth = Math.min(1 - wRock, 0.75 * smooth((n - 0.58) / 0.22) + 0.85 * nearDrive(x, z)) * (1 - wRock);
      const wGrass = Math.max(0, 1 - wRock - wEarth);
      // Macro tone: broad light and dark drifts so the slopes never read as one flat colour.
      const tone = 0.84 + 0.3 * valueNoise(x * 0.012 + 4.2, z * 0.012 + 1.7) + (n2 - 0.5) * 0.1;
      blend.set([wGrass, wRock, wEarth, tone], i * 4);
      c.setRGB(grass.r * wGrass + rock.r * wRock + earth.r * wEarth, grass.g * wGrass + rock.g * wRock + earth.g * wEarth, grass.b * wGrass + rock.b * wRock + earth.b * wEarth).multiplyScalar(tone);
      colors.set([c.r, c.g, c.b], i * 3);
    }
    uv.needsUpdate = true;
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.setAttribute("aBlend", new THREE.BufferAttribute(blend, 4));
    g.computeBoundingSphere();
    return g;
  });
}

interface TerrainUniforms {
  [name: string]: THREE.IUniform;
  uGrass: THREE.IUniform<THREE.Texture | null>;
  uRock: THREE.IUniform<THREE.Texture | null>;
  uEarth: THREE.IUniform<THREE.Texture | null>;
  uGrassN: THREE.IUniform<THREE.Texture | null>;
  uRockN: THREE.IUniform<THREE.Texture | null>;
  uEarthN: THREE.IUniform<THREE.Texture | null>;
  uTints: THREE.IUniform<THREE.Matrix3>;
}

/** Linear tints grading each photographed set to the site palette (rows: grass, rock, earth). */
const TINTS = new THREE.Matrix3().set(0.33, 0.58, 0.64, 0.68, 0.93, 1.13, 0.99, 1.0, 1.0);

function createTerrainMaterial(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 });
  const uniforms: TerrainUniforms = {
    uGrass: { value: null },
    uRock: { value: null },
    uEarth: { value: null },
    uGrassN: { value: null },
    uRockN: { value: null },
    uEarthN: { value: null },
    uTints: { value: TINTS },
  };
  material.userData.uniforms = uniforms;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 aBlend;\nvarying vec4 vBlend;\nvarying vec3 vWorldPos;\nvarying vec3 vWorldNormal;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvBlend = aBlend;\nvWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;\nvWorldNormal = normalize(mat3(modelMatrix) * normal);",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec4 vBlend;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
#ifdef TERRAIN_TEXTURED
uniform sampler2D uGrass;
uniform sampler2D uRock;
uniform sampler2D uEarth;
uniform sampler2D uGrassN;
uniform sampler2D uRockN;
uniform sampler2D uEarthN;
uniform mat3 uTints;
vec3 terrainWeights() { return vBlend.xyz / max(1e-3, vBlend.x + vBlend.y + vBlend.z); }
vec3 rockSample(sampler2D tex) {
  vec3 an = abs(normalize(vWorldNormal));
  float side = an.x / max(1e-3, an.x + an.z);
  vec3 wall = mix(texture2D(tex, vWorldPos.xy / 5.0).rgb, texture2D(tex, vWorldPos.zy / 5.0).rgb, side);
  return mix(wall, texture2D(tex, vWorldPos.xz / 5.0).rgb, smoothstep(0.55, 0.85, an.y));
}
#endif`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
#ifdef TERRAIN_TEXTURED
  {
    vec3 w = terrainWeights();
    vec2 p = vWorldPos.xz;
    vec3 g = mix(texture2D(uGrass, p / 3.0).rgb, texture2D(uGrass, p / 19.0).rgb, 0.45) * vec3(uTints[0][0], uTints[1][0], uTints[2][0]);
    vec3 r = rockSample(uRock) * vec3(uTints[0][1], uTints[1][1], uTints[2][1]);
    vec3 e = mix(texture2D(uEarth, p / 3.6).rgb, texture2D(uEarth, p / 23.0).rgb, 0.4) * vec3(uTints[0][2], uTints[1][2], uTints[2][2]);
    diffuseColor.rgb = (g * w.x + r * w.y + e * w.z) * vBlend.w * diffuse;
  }
#endif`,
      )
      .replace(
        "vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;",
        `#ifdef TERRAIN_TEXTURED
  vec3 tw = terrainWeights();
  vec3 mapN = (texture2D(uGrassN, vNormalMapUv).xyz * 2.0 - 1.0) * tw.x
    + (texture2D(uRockN, vNormalMapUv * 0.6).xyz * 2.0 - 1.0) * tw.y
    + (texture2D(uEarthN, vNormalMapUv * 0.83).xyz * 2.0 - 1.0) * tw.z;
#else
  vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
#endif`,
      );
  };
  material.customProgramCacheKey = () => "sukoon-terrain";
  return material;
}

const terrainMaterial = () => customMaterial("terrain-v2", createTerrainMaterial);

function Terrain() {
  const ground = terrainMaterial();

  useEffect(() => {
    let live = true;
    Promise.all([loadPbrSet("grass"), loadPbrSet("rock"), loadPbrSet("earth")])
      .then(([grass, rock, earth]) => {
        if (!live) return;
        // Fetched here, not captured from render: the cached material is shared state.
        const material = terrainMaterial();
        const u = material.userData.uniforms as TerrainUniforms;
        u.uGrass.value = grass.map;
        u.uRock.value = rock.map;
        u.uEarth.value = earth.map;
        u.uGrassN.value = grass.normalMap;
        u.uRockN.value = rock.normalMap;
        u.uEarthN.value = earth.normalMap;
        material.normalMap = grass.normalMap;
        material.normalScale.set(0.85, 0.85);
        material.defines = { ...material.defines, TERRAIN_TEXTURED: "" };
        material.color.set("#ffffff");
        material.needsUpdate = true;
      })
      .catch(() => {
        // The blended flat colours stay.
      });
    return () => {
      live = false;
    };
  }, []);

  return <mesh geometry={terrainGeometry()} material={ground} receiveShadow />;
}

/* ------------------------------------------------------------------ */
/* Trees                                                               */
/* ------------------------------------------------------------------ */

function clearOfBuilding(x: number, z: number): boolean {
  // Footprint, the cantilevered terrace and the view straight down from it.
  if (Math.abs(x) < 24 && z > -36 && z < 19) return false;
  if (x > COURT.x0 - 2 && x < COURT.x1 + 3 && z > COURT.z0 - 3 && z < COURT.z1 + 3) return false;
  if (x > DRIVE.x0 - 2 && x < DRIVE.x1 + 2 && z > COURT.z1 && z < 72) return false;
  return true;
}

function plantTrees(): TreeSpec[] {
  const rand = mulberry32(2024);
  const trees: TreeSpec[] = [];
  let guard = 0;
  let count = 0;
  while (count < 220 && guard++ < 6000) {
    const ring = rand();
    // Dense on the ridge around the building, thinning down the slope and across the valley.
    const x = (rand() * 2 - 1) * (ring < 0.65 ? 70 : 190);
    const z = ring < 0.65 ? -60 + rand() * 120 : -235 + rand() * 350;
    if (!clearOfBuilding(x, z)) continue;
    // Deodar on the cooler uphill ground, chir pine on the sunny valley slopes.
    const deodar = rand() < (z > -10 ? 0.62 : 0.28);
    trees.push({ x, y: groundAt(x, z), z, h: deodar ? 9 + rand() * 7 : 8 + rand() * 6, kind: deodar ? "deodar" : "chir" });
    count++;
  }
  // A cypress line along the drive, and a few sentinels on the uphill garden.
  for (let z = 10; z <= 60; z += 5.5) trees.push({ x: DRIVE.x1 + 1.6, y: groundAt(DRIVE.x1 + 1.6, z), z, h: 8.5 + rand() * 2, kind: "cypress" });
  for (let i = 0; i < 16; i++) {
    const x = (rand() * 2 - 1) * 50;
    const z = 20 + rand() * 40;
    if (clearOfBuilding(x, z)) trees.push({ x, y: groundAt(x, z), z, h: 7 + rand() * 4, kind: "cypress" });
  }
  // Understorey: shrubs along the court walls and scattered over the uphill garden.
  for (let z = COURT.z0 + 1; z < COURT.z1; z += 2.6) trees.push({ x: COURT.x0 + 0.9, y: Math.max(0, groundAt(COURT.x0 + 0.9, z)), z, h: 0.9 + rand() * 0.5, kind: "shrub" });
  for (let i = 0; i < 46; i++) {
    const x = (rand() * 2 - 1) * 60;
    const z = -50 + rand() * 110;
    if (clearOfBuilding(x, z)) trees.push({ x, y: groundAt(x, z), z, h: 0.8 + rand() * 1.0, kind: "shrub", spread: 1 + rand() * 0.5 });
  }
  return trees;
}

const TREES = plantTrees();

/* ------------------------------------------------------------------ */

const LANTERNS: [number, number][] = [
  [COURT.x1 - 0.6, -6],
  [COURT.x1 - 0.6, -1],
  [COURT.x1 - 0.6, 4],
  [DRIVE.x0 - 0.6, 12],
  [DRIVE.x0 - 0.6, 20],
];

function lanternMaterial() {
  return customMaterial("lantern", () => new THREE.MeshStandardMaterial({ color: "#3A332B", roughness: 0.8, emissive: "#F4C98A", emissiveIntensity: 0.5 }));
}

export function Landscape({ still = false }: { still?: boolean }) {
  const valley = customMaterial("valley", () => new THREE.MeshStandardMaterial({ color: "#3E4838", roughness: 1 }));

  useFrame(() => {
    const m = lanternMaterial();
    m.emissive.copy(liveMood.glowColor);
    m.emissiveIntensity = 0.04 + duskOf(liveMood) * liveMood.glow * 2.4;
  });

  return (
    <group>
      <Terrain />
      <mesh rotation-x={-Math.PI / 2} position={[0, VALLEY_FLOOR - 0.5, -200]} material={valley} receiveShadow>
        <circleGeometry args={[1500, 48]} />
      </mesh>
      {/* The Ganga, far below to the north */}
      <mesh rotation-x={-Math.PI / 2} position={[0, VALLEY_FLOOR - 0.4, -330]} material={presetMaterial("pool-water", "river")}>
        <planeGeometry args={[2400, 70]} />
      </mesh>

      {/* Motor court and drive: river-stone paving between limestone retaining walls */}
      <Bx x={[COURT.x0, COURT.x1]} y={[-2.5, 0.04]} z={[COURT.z0, COURT.z1]} m="floor-river-stone" cast={false} />
      <Bx x={[COURT.x1, COURT.x1 + 0.6]} y={[-2.5, 6.8]} z={[COURT.z0, COURT.z1 + 0.6]} m="facade-limestone" />
      <Bx x={[COURT.x0, COURT.x1 + 0.6]} y={[-2.5, 1.1]} z={[COURT.z0 - 0.6, COURT.z0]} m="facade-limestone" />
      <Bx x={[HX, DRIVE.x0]} y={[-0.3, 7.2]} z={[COURT.z1, COURT.z1 + 0.6]} m="facade-limestone" />
      {/* Bronze copings on the retaining walls */}
      <Bx x={[COURT.x1 - 0.02, COURT.x1 + 0.62]} y={[6.8, 6.86]} z={[COURT.z0, COURT.z1 + 0.6]} m="metal-matte-bronze" />
      <Bx x={[HX, DRIVE.x0]} y={[7.2, 7.26]} z={[COURT.z1 - 0.02, COURT.z1 + 0.62]} m="metal-matte-bronze" />
      {LANTERNS.map(([x, z]) => {
        const y = Math.max(0, groundAt(x, z));
        return <Bx key={`${x}-${z}`} x={[x - 0.12, x + 0.12]} y={[y, y + 0.75]} z={[z - 0.12, z + 0.12]} m={lanternMaterial()} />;
      })}

      <Forest trees={TREES} still={still} />
    </group>
  );
}
