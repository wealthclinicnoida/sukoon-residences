"use client";

/**
 * Instanced Himalayan foothill vegetation, built procedurally (no model files):
 *
 *   deodar   Cedrus deodara: a tall cone of drooping, layered tiers (the cedar of the
 *            Garhwal ridges)
 *   chir     Pinus roxburghii, the chir pine of the Rishikesh foothills: a clear trunk
 *            and an open, irregular crown of tufted tiers
 *   cypress  a columnar cypress for the drive and the gardens
 *   shrub    a rounded, leafy mound for planters and terraces
 *
 * Each tree is two meshes: an opaque core (tapered trunk plus tier "skirts" with
 * vertex-colour shading, dark inside and underneath, lighter at the tips) and a shell of
 * alpha-tested cards carrying a canvas-drawn needle or leaf spray, with outward-bent
 * normals so the crown shades softly. Both sway in a light wind in the vertex shader;
 * the shadow-depth materials sway and cut out the same way.
 *
 * Geometry is authored at unit height with a per-kind crown proportion and instanced
 * with a near-uniform scale, so cards never stretch.
 */
import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { mulberry32 } from "@/lib/plates";
import { canvasTexture } from "./canvas-textures";
import { cachedGeometry } from "./geometry";
import { customMaterial } from "./materials";

export type TreeKind = "deodar" | "chir" | "cypress" | "shrub";

export interface TreeSpec {
  x: number;
  y: number;
  z: number;
  /** Overall height in metres. */
  h: number;
  kind: TreeKind;
  /** Crown-width multiplier around the kind's natural proportion (default 1). */
  spread?: number;
}

/** Crown radius as a fraction of height, per kind. */
export const CROWN_RATIO: Record<TreeKind, number> = { deodar: 0.24, chir: 0.27, cypress: 0.085, shrub: 0.75 };

interface Profile {
  tiers: number;
  crownBase: number;
  lobes: number;
  droop: number;
  jitter: number;
  radius: (t: number) => number;
  cards: number;
  cardW: number;
  /** Card hang: 0 flat and outward, 1 straight down. */
  hang: number;
  trunk: number;
  seed: number;
}

const PROFILES: Record<Exclude<TreeKind, "shrub">, Profile> = {
  deodar: { tiers: 13, crownBase: 0.08, lobes: 7, droop: 0.3, jitter: 0.16, radius: (t) => 0.08 + 0.92 * Math.pow(1 - t, 1.08), cards: 13, cardW: 0.62, hang: 0.62, trunk: 0.11, seed: 11 },
  chir: { tiers: 8, crownBase: 0.38, lobes: 5, droop: 0.16, jitter: 0.42, radius: (t) => 0.3 + 0.7 * Math.sin(Math.PI * (0.2 + 0.62 * t)) * (1 - 0.5 * t), cards: 12, cardW: 0.68, hang: 0.45, trunk: 0.1, seed: 23 },
  cypress: { tiers: 14, crownBase: 0.04, lobes: 6, droop: 0.08, jitter: 0.1, radius: (t) => 0.18 + 0.82 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.14 + t * 0.92)), 0.7) * (1 - 0.6 * t), cards: 8, cardW: 0.7, hang: 0.82, trunk: 0.3, seed: 37 },
};

/* ------------------------------------------------------------------ */
/* Geometry                                                            */
/* ------------------------------------------------------------------ */

class Builder {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  uv: number[] = [];
  idx: number[] = [];
  v(p: THREE.Vector3, shade: number, u = 0, w = 0, n?: THREE.Vector3): number {
    this.pos.push(p.x, p.y, p.z);
    this.col.push(shade, shade, shade);
    this.uv.push(u, w);
    if (n) this.nor.push(n.x, n.y, n.z);
    return this.pos.length / 3 - 1;
  }
  tri(a: number, b: number, c: number) {
    this.idx.push(a, b, c);
  }
  build(explicitNormals: boolean): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    if (explicitNormals) g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    else g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

const UP = new THREE.Vector3(0, 1, 0);

function trunk(b: Builder, height: number, r0: number, r1: number, sides = 7) {
  const ring = (y: number, r: number) => Array.from({ length: sides }, (_, i) => b.v(new THREE.Vector3(Math.cos((i / sides) * Math.PI * 2) * r, y, Math.sin((i / sides) * Math.PI * 2) * r), y < 0.01 ? 0.24 : 0.32));
  const lo = ring(-0.04, r0);
  const hi = ring(height, r1);
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    b.tri(lo[i], hi[i], lo[j]);
    b.tri(lo[j], hi[i], hi[j]);
  }
}

/** One drooping tier: a lobed skirt over a closed underside, plus its shell of spray cards. */
function tier(core: Builder, cards: Builder, p: Profile, rand: () => number, y: number, R: number, t: number) {
  const M = p.lobes * 3;
  const rot = rand() * Math.PI * 2;
  const droop = p.droop * Math.max(R, 0.07) * 2.2;
  const lift = 0.86 + 0.24 * t;
  const apex = core.v(new THREE.Vector3(0, y + droop * 0.18, 0), 0.5 * lift);
  const under = core.v(new THREE.Vector3(0, y - droop * 0.85, 0), 0.22);
  const inner: number[] = [];
  const outer: number[] = [];
  const outerUnder: number[] = [];
  for (let j = 0; j < M; j++) {
    const a = rot + (j / M) * Math.PI * 2;
    const f = 0.7 + 0.3 * (0.5 + 0.5 * Math.cos(p.lobes * (a - rot))) + (rand() - 0.5) * 0.12;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    inner.push(core.v(new THREE.Vector3(ca * R * 0.45, y - droop * 0.22, sa * R * 0.45), 0.7 * lift));
    const tip = new THREE.Vector3(ca * R * f, y - droop * Math.pow(f, 1.6), sa * R * f);
    outer.push(core.v(tip, (0.92 + rand() * 0.16) * lift));
    outerUnder.push(core.v(tip, 0.3));
  }
  for (let j = 0; j < M; j++) {
    const k = (j + 1) % M;
    core.tri(apex, inner[k], inner[j]);
    core.tri(inner[j], inner[k], outer[j]);
    core.tri(outer[j], inner[k], outer[k]);
    core.tri(under, outerUnder[j], outerUnder[k]);
  }

  // Spray cards hung like shingles round the rim, facing outward.
  const n = Math.max(4, Math.round(p.cards * (0.45 + R / 0.25)));
  const w0 = p.cardW * Math.max(R, 0.06) * 1.25;
  for (let k = 0; k < n; k++) {
    const a = rot + ((k + rand() * 0.6) / n) * Math.PI * 2;
    const O = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const T = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
    const D = O.clone().multiplyScalar(1 - p.hang).addScaledVector(UP, -p.hang).normalize();
    const rr = R * (0.72 + rand() * 0.26);
    const w = w0 * (0.8 + rand() * 0.4);
    const h = w * 0.9;
    const c = new THREE.Vector3(O.x * rr, y - droop * 0.7 + (rand() - 0.5) * droop * 0.3, O.z * rr);
    const top = c.clone().addScaledVector(D, -h * 0.35);
    const bottom = c.clone().addScaledVector(D, h * 0.65);
    const nrm = O.clone().multiplyScalar(0.75).addScaledVector(UP, 0.5).normalize();
    const s = (0.82 + rand() * 0.3) * lift;
    const i0 = cards.v(top.clone().addScaledVector(T, -w / 2), s * 0.82, 0, 1, nrm);
    const i1 = cards.v(top.clone().addScaledVector(T, w / 2), s * 0.82, 1, 1, nrm);
    const i2 = cards.v(bottom.clone().addScaledVector(T, -w / 2), s, 0, 0, nrm);
    const i3 = cards.v(bottom.clone().addScaledVector(T, w / 2), s, 1, 0, nrm);
    cards.tri(i0, i2, i1);
    cards.tri(i1, i2, i3);
  }
}

function buildTree(kind: Exclude<TreeKind, "shrub">): { core: THREE.BufferGeometry; cards: THREE.BufferGeometry } {
  const p = PROFILES[kind];
  const A = CROWN_RATIO[kind];
  const rand = mulberry32(p.seed);
  const core = new Builder();
  const cards = new Builder();
  trunk(core, 0.93, A * p.trunk, A * p.trunk * 0.18);
  for (let i = 0; i < p.tiers; i++) {
    const t = i / (p.tiers - 1);
    const y = p.crownBase + (0.96 - p.crownBase) * Math.pow(t, 0.92);
    const R = A * p.radius(t) * (1 + (rand() - 0.5) * p.jitter);
    tier(core, cards, p, rand, y, R, t);
  }
  // Leader: a last small tuft closing the crown.
  tier(core, cards, p, rand, 0.985, A * 0.07, 1);
  return { core: core.build(false), cards: cards.build(true) };
}

/** A rounded mound of leaf cards over a dark, smooth core. Unit height. */
function buildShrub(): { core: THREE.BufferGeometry; cards: THREE.BufferGeometry } {
  const rand = mulberry32(53);
  const R = CROWN_RATIO.shrub;
  // Weld the icosahedron so the displaced mound shades smoothly, then shade by height.
  const ico = new THREE.IcosahedronGeometry(1, 2);
  ico.deleteAttribute("normal");
  ico.deleteAttribute("uv");
  const core = mergeVertices(ico);
  ico.dispose();
  const pos = core.getAttribute("position") as THREE.BufferAttribute;
  const colors: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const bump = 0.85 + 0.15 * Math.sin(x * 5.1 + z * 3.7) * Math.cos(y * 4.3);
    const top = Math.max(0, (y * 0.5 + 0.42) * bump);
    pos.setXYZ(i, x * R * 0.82 * bump, top, z * R * 0.82 * bump);
    const shade = 0.32 + 0.55 * Math.min(1, top / 0.9);
    colors.push(shade, shade, shade);
  }
  core.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  core.computeVertexNormals();
  core.computeBoundingSphere();

  const cards = new Builder();
  for (let k = 0; k < 34; k++) {
    const phi = Math.acos(1 - rand() * 1.15);
    const theta = rand() * Math.PI * 2;
    const O = new THREE.Vector3(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta));
    const c = new THREE.Vector3(O.x * R * 0.8, 0.42 + O.y * 0.5, O.z * R * 0.8);
    const T = new THREE.Vector3().crossVectors(UP, O).normalize();
    if (T.lengthSq() < 0.01) T.set(1, 0, 0);
    const B = new THREE.Vector3().crossVectors(O, T).normalize();
    const w = R * (0.55 + rand() * 0.25);
    const s = 0.75 + 0.35 * Math.max(0, O.y);
    const i0 = cards.v(c.clone().addScaledVector(T, -w / 2).addScaledVector(B, -w / 2), s * 0.85, 0, 0, O);
    const i1 = cards.v(c.clone().addScaledVector(T, w / 2).addScaledVector(B, -w / 2), s * 0.85, 1, 0, O);
    const i2 = cards.v(c.clone().addScaledVector(T, -w / 2).addScaledVector(B, w / 2), s, 0, 1, O);
    const i3 = cards.v(c.clone().addScaledVector(T, w / 2).addScaledVector(B, w / 2), s, 1, 1, O);
    cards.tri(i0, i1, i2);
    cards.tri(i1, i3, i2);
  }
  return { core, cards: cards.build(true) };
}

/** Crossed blade cards for an ornamental grass tuft. Unit height, base at 0. */
function buildGrassTuft(): THREE.BufferGeometry {
  const b = new Builder();
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI;
    const T = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const n = new THREE.Vector3(-T.z, 0.5, T.x).normalize();
    const i0 = b.v(T.clone().multiplyScalar(-0.32), 0.55, 0, 0, n);
    const i1 = b.v(T.clone().multiplyScalar(0.32), 0.55, 1, 0, n);
    const i2 = b.v(T.clone().multiplyScalar(-0.5).setY(1), 1, 0, 1, n);
    const i3 = b.v(T.clone().multiplyScalar(0.5).setY(1), 1, 1, 1, n);
    b.tri(i0, i1, i2);
    b.tri(i1, i3, i2);
  }
  return b.build(true);
}

/** Fresh (uncached) core and card geometry for one kind, for plain three.js scenes that own and dispose it. */
export function buildVegetationGeometry(kind: TreeKind): { core: THREE.BufferGeometry; cards: THREE.BufferGeometry } {
  return kind === "shrub" ? buildShrub() : buildTree(kind);
}

function treeGeometry(kind: TreeKind, part: "core" | "cards"): THREE.BufferGeometry {
  const key = `veg|${kind}`;
  const both = () => (kind === "shrub" ? buildShrub() : buildTree(kind));
  // Build both parts together the first time (they share one random sequence).
  const core = cachedGeometry(`${key}|core`, () => {
    const built = both();
    cachedGeometry(`${key}|cards`, () => built.cards);
    return built.core;
  });
  return part === "core" ? core : cachedGeometry(`${key}|cards`, () => both().cards);
}

/* ------------------------------------------------------------------ */
/* Materials: wind sway in the vertex shader                           */
/* ------------------------------------------------------------------ */

const wind = { value: 0 };

function withWind<T extends THREE.Material>(material: T, amplitude: number): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = wind;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nuniform float uWind;").replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec2 windSeed = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
#else
  vec2 windSeed = vec2(0.0);
#endif
  float windBend = position.y * position.y * ${amplitude.toFixed(4)};
  float windPhase = uWind + windSeed.x * 0.17 + windSeed.y * 0.13;
  transformed.x += (sin(windPhase * 1.3) + 0.35 * sin(windPhase * 3.7 + position.y * 9.0)) * windBend;
  transformed.z += (cos(windPhase * 1.1) + 0.3 * sin(windPhase * 2.9 + position.x * 7.0)) * windBend * 0.8;`,
    );
  };
  material.customProgramCacheKey = () => `veg-wind-${amplitude}`;
  return material;
}

type Spray = "needles" | "leaves";

const sprayOf = (kind: TreeKind): Spray => (kind === "shrub" ? "leaves" : "needles");

const FOLIAGE: Record<Spray, string> = { needles: "#E4ECDC", leaves: "#E6ECDA" };
const CORE: Record<Spray, string> = { needles: "#34483A", leaves: "#44553A" };

/** Per-kind colour cast: deodar blue-grey, chir yellow-green, cypress deep green. */
const KIND_TINT: Record<TreeKind, [number, number, number]> = { deodar: [0.86, 0.97, 1.0], chir: [1.06, 1.04, 0.8], cypress: [0.86, 0.95, 0.84], shrub: [1, 1, 0.94] };

export interface VegetationMaterials {
  core: Record<Spray, THREE.MeshStandardMaterial>;
  cards: Record<Spray, THREE.MeshStandardMaterial>;
}

/** Materials for one variant (a building level fades its garden with the rest of the level). */
export function vegetationMaterials(variant = "site"): VegetationMaterials {
  const make = (spray: Spray) => ({
    core: customMaterial(`veg-core|${spray}|${variant}`, () =>
      withWind(new THREE.MeshStandardMaterial({ color: CORE[spray], roughness: 0.92, vertexColors: true, side: THREE.DoubleSide }), 0.012),
    ),
    cards: customMaterial(`veg-cards|${spray}|${variant}`, () =>
      withWind(
        new THREE.MeshStandardMaterial({
          color: FOLIAGE[spray],
          map: canvasTexture(spray),
          alphaTest: 0.42,
          alphaToCoverage: true,
          roughness: 0.88,
          vertexColors: true,
          side: THREE.DoubleSide,
        }),
        0.014,
      ),
    ),
  });
  const n = make("needles");
  const l = make("leaves");
  return { core: { needles: n.core, leaves: l.core }, cards: { needles: n.cards, leaves: l.cards } };
}

function depthMaterial(spray: Spray, cards: boolean): THREE.MeshDepthMaterial {
  return customMaterial(`veg-depth|${spray}|${cards ? "cards" : "core"}`, () =>
    withWind(
      new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: cards ? canvasTexture(spray) : null, alphaTest: cards ? 0.42 : 0, side: THREE.DoubleSide }),
      cards ? 0.014 : 0.012,
    ),
  );
}

function grassMaterials(variant: string): { surface: THREE.MeshStandardMaterial; depth: THREE.MeshDepthMaterial } {
  return {
    surface: customMaterial(`veg-grass|${variant}`, () =>
      withWind(
        new THREE.MeshStandardMaterial({ color: "#E6ECDA", map: canvasTexture("grass"), alphaTest: 0.4, alphaToCoverage: true, roughness: 0.9, vertexColors: true, side: THREE.DoubleSide }),
        0.03,
      ),
    ),
    depth: customMaterial("veg-depth|grass", () =>
      withWind(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: canvasTexture("grass"), alphaTest: 0.4, side: THREE.DoubleSide }), 0.03),
    ),
  };
}

export type PlantKind = "olive" | "juniper" | "grass";

/**
 * One plant, not instanced, for interiors and planters: a leafy mound (olive), a
 * needled mound (juniper bonsai) or an ornamental grass tuft. `base` is where it
 * meets the soil; `h` and `w` are its height and crown width in metres.
 */
export function Plant({ base, h, w, kind = "olive", variant = "interior" }: { base: [number, number, number]; h: number; w: number; kind?: PlantKind; variant?: string }) {
  if (kind === "grass") {
    const g = grassMaterials(variant);
    return <mesh position={base} scale={[w, h, w]} geometry={cachedGeometry("veg|grass-tuft", buildGrassTuft)} material={g.surface} customDepthMaterial={g.depth} castShadow receiveShadow />;
  }
  const spray: Spray = kind === "juniper" ? "needles" : "leaves";
  const mats = vegetationMaterials(variant);
  // The shrub mound is ~0.92 tall and ~1.6 wide at unit scale.
  const scale: [number, number, number] = [w / 1.6, h / 0.92, w / 1.6];
  return (
    <group position={base} scale={scale}>
      <mesh geometry={treeGeometry("shrub", "core")} material={mats.core[spray]} customDepthMaterial={depthMaterial(spray, false)} castShadow receiveShadow />
      <mesh geometry={treeGeometry("shrub", "cards")} material={mats.cards[spray]} customDepthMaterial={depthMaterial(spray, true)} castShadow receiveShadow />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Instanced forest                                                    */
/* ------------------------------------------------------------------ */

const tone = new THREE.Color();

function KindInstances({ kind, items, variant }: { kind: TreeKind; items: TreeSpec[]; variant: string }) {
  const coreRef = useRef<THREE.InstancedMesh>(null);
  const cardsRef = useRef<THREE.InstancedMesh>(null);
  const spray = sprayOf(kind);
  const mats = vegetationMaterials(variant);
  const coreGeo = treeGeometry(kind, "core");
  const cardsGeo = treeGeometry(kind, "cards");

  useLayoutEffect(() => {
    const core = coreRef.current;
    const cards = cardsRef.current;
    if (!core || !cards) return;
    const o = new THREE.Object3D();
    const rand = mulberry32(items.length * 31 + kind.length);
    items.forEach((tree, i) => {
      const spread = tree.spread ?? 0.9 + rand() * 0.25;
      o.position.set(tree.x, tree.y - 0.05, tree.z);
      o.rotation.set(0, rand() * Math.PI * 2, 0);
      o.scale.set(tree.h * spread, tree.h, tree.h * spread);
      o.updateMatrix();
      core.setMatrixAt(i, o.matrix);
      cards.setMatrixAt(i, o.matrix);
      // Gentle per-tree variation: some greener, some greyer and drier.
      const v = 0.86 + rand() * 0.26;
      const [tr, tg, tb] = KIND_TINT[kind];
      tone.setRGB(tr * v * (0.95 + rand() * 0.1), tg * v, tb * v * (0.92 + rand() * 0.1));
      core.setColorAt(i, tone);
      cards.setColorAt(i, tone);
    });
    for (const mesh of [core, cards]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [items, kind]);

  return (
    <group>
      <instancedMesh ref={coreRef} args={[coreGeo, mats.core[spray], items.length]} castShadow receiveShadow customDepthMaterial={depthMaterial(spray, false)} />
      <instancedMesh ref={cardsRef} args={[cardsGeo, mats.cards[spray], items.length]} castShadow receiveShadow customDepthMaterial={depthMaterial(spray, true)} />
    </group>
  );
}

/** Trees and shrubs, instanced per kind. `still` freezes the wind (reduced motion). */
export function Forest({ trees, variant = "site", still = false }: { trees: TreeSpec[]; variant?: string; still?: boolean }) {
  const byKind = useMemo(() => {
    const map = new Map<TreeKind, TreeSpec[]>();
    for (const t of trees) {
      const list = map.get(t.kind);
      if (list) list.push(t);
      else map.set(t.kind, [t]);
    }
    return [...map.entries()];
  }, [trees]);

  useFrame(({ clock }) => {
    if (!still) wind.value = clock.elapsedTime * 0.8;
  });

  return (
    <group>
      {byKind.map(([kind, items]) => (
        <KindInstances key={kind} kind={kind} items={items} variant={variant} />
      ))}
    </group>
  );
}
