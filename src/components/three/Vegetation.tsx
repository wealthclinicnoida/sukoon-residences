"use client";

/**
 * Instanced Himalayan foothill vegetation, built procedurally (no model files):
 *
 *   deodar   Cedrus deodara: a tall cone of drooping, layered tiers (the cedar of the
 *            Garhwal ridges)
 *   chir     Pinus roxburghii, the chir pine of the Rishikesh foothills: a clear trunk
 *            and an open, irregular crown of tufted tiers
 *   cypress  a columnar cypress for the drive and the gardens
 *   oak      banj oak (Quercus leucotrichophora), the broadleaf of the middle slopes:
 *            a forked trunk under a broad, clumped, grey-green crown
 *   shrub    a rounded, leafy mound for planters and terraces
 *
 * Each tree is three meshes: a trunk tube in photographed pine bark (CC0, crooked and
 * forked for the chir), an opaque crown core (tier "skirts" or leaf clumps with
 * vertex-colour shading, dark inside and underneath) and a shell of alpha-tested cards
 * carrying a canvas-drawn needle or leaf spray, with normals bent toward a sphere round
 * the crown so it shades as one soft mass. Light passing through the leaves glows when
 * the sun is behind them (a cheap subsurface term), crowns darken toward the base, and
 * each tree takes its own tint. Wind is a travelling gust wave across the forest
 * (stronger in rain, frozen under reduced motion); the shadow-depth materials sway and
 * cut out the same way.
 *
 * Geometry is authored at unit height with a per-kind crown proportion and instanced
 * with a near-uniform scale, so cards never stretch.
 */
import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { mulberry32 } from "@/lib/plates";
import { canvasTexture } from "./canvas-textures";
import { cachedGeometry } from "./geometry";
import { customMaterial } from "./materials";
import { liveMood } from "./mood";
import { loadPbrSet } from "./pbr-textures";
import { quality } from "./post-state";
import { weatherUniforms } from "./weather-state";

export type TreeKind = "deodar" | "chir" | "cypress" | "shrub" | "oak";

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
export const CROWN_RATIO: Record<TreeKind, number> = { deodar: 0.24, chir: 0.27, cypress: 0.085, shrub: 0.75, oak: 0.36 };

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
  /** Horizontal offset of the leader at height y (unit tree): crooked chir, straight deodar. */
  bend?: (y: number) => [number, number];
  /** Side limbs carrying their own tufts (the chir's fork). */
  limbs?: { from: number; dir: [number, number, number]; len: number; tufts: number }[];
}

type ConiferKind = "deodar" | "chir" | "cypress";

const PROFILES: Record<ConiferKind, Profile> = {
  deodar: { tiers: 13, crownBase: 0.08, lobes: 7, droop: 0.3, jitter: 0.16, radius: (t) => 0.08 + 0.92 * Math.pow(1 - t, 1.08), cards: 13, cardW: 0.62, hang: 0.62, trunk: 0.11, seed: 11 },
  chir: {
    tiers: 8,
    crownBase: 0.42,
    lobes: 5,
    droop: 0.16,
    jitter: 0.42,
    radius: (t) => 0.3 + 0.7 * Math.sin(Math.PI * (0.2 + 0.62 * t)) * (1 - 0.5 * t),
    cards: 12,
    cardW: 0.68,
    hang: 0.45,
    trunk: 0.12,
    seed: 23,
    bend: (y) => [0.016 * Math.sin(y * 8.5 + 0.6) + 0.045 * y * y, 0.012 * Math.sin(y * 6.1 + 2.1)],
    limbs: [
      { from: 0.5, dir: [-0.62, 0.78, 0.18], len: 0.3, tufts: 2 },
      { from: 0.63, dir: [0.35, 0.86, -0.42], len: 0.2, tufts: 1 },
    ],
  },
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

/**
 * A tapered tube along a path, for bark trunks and limbs. UVs in metres for a ~12 m tree
 * (u round the girth, v up the stem), so the 1 m bark tile reads at true scale.
 */
function tube(b: Builder, path: (t: number) => THREE.Vector3, radius: (t: number) => number, segments: number, sides = 7) {
  const rings: number[][] = [];
  const prev = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  let v = 0;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const c = path(t);
    const next = path(Math.min(1, t + 1 / segments));
    tangent.subVectors(next, i === segments ? path(t - 1 / segments) : c).normalize();
    side.crossVectors(tangent, Math.abs(tangent.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : UP).normalize();
    up.crossVectors(side, tangent).normalize();
    if (i > 0) v += c.distanceTo(prev) * 12;
    prev.copy(c);
    const r = radius(t);
    const ring: number[] = [];
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const p = c.clone().addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r);
      ring.push(b.v(p, 0.5 + 0.5 * t, (k / sides) * Math.max(0.4, r * 12 * Math.PI * 2), v));
    }
    rings.push(ring);
  }
  for (let i = 0; i < segments; i++) {
    for (let k = 0; k < sides; k++) {
      const a = rings[i][k];
      const bb = rings[i][k + 1];
      const c = rings[i + 1][k];
      const d = rings[i + 1][k + 1];
      b.tri(a, c, bb);
      b.tri(bb, c, d);
    }
  }
}

/** One drooping tier: a lobed skirt over a closed underside, plus its shell of spray cards. */
let crownMid = 0.55;

function tier(core: Builder, cards: Builder, p: Profile, rand: () => number, y: number, R: number, t: number, cx = 0, cz = 0) {
  const M = p.lobes * 3;
  const rot = rand() * Math.PI * 2;
  const droop = p.droop * Math.max(R, 0.07) * 2.2;
  const lift = 0.86 + 0.24 * t;
  const apex = core.v(new THREE.Vector3(cx, y + droop * 0.18, cz), 0.5 * lift);
  const under = core.v(new THREE.Vector3(cx, y - droop * 0.85, cz), 0.22);
  const inner: number[] = [];
  const outer: number[] = [];
  const outerUnder: number[] = [];
  for (let j = 0; j < M; j++) {
    const a = rot + (j / M) * Math.PI * 2;
    const f = 0.7 + 0.3 * (0.5 + 0.5 * Math.cos(p.lobes * (a - rot))) + (rand() - 0.5) * 0.12;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    inner.push(core.v(new THREE.Vector3(cx + ca * R * 0.45, y - droop * 0.22, cz + sa * R * 0.45), 0.7 * lift));
    const tip = new THREE.Vector3(cx + ca * R * f, y - droop * Math.pow(f, 1.6), cz + sa * R * f);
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
    const c = new THREE.Vector3(cx + O.x * rr, y - droop * 0.7 + (rand() - 0.5) * droop * 0.3, cz + O.z * rr);
    const top = c.clone().addScaledVector(D, -h * 0.35);
    const bottom = c.clone().addScaledVector(D, h * 0.65);
    // Spherical normals: bent toward a sphere round the crown's middle, so it shades as one mass.
    const sphere = c.clone().sub(new THREE.Vector3(cx, crownMid, cz)).normalize();
    const nrm = O.clone().multiplyScalar(0.75).addScaledVector(UP, 0.5).normalize().lerp(sphere, 0.55).normalize();
    const s = (0.82 + rand() * 0.3) * lift;
    const i0 = cards.v(top.clone().addScaledVector(T, -w / 2), s * 0.82, 0, 1, nrm);
    const i1 = cards.v(top.clone().addScaledVector(T, w / 2), s * 0.82, 1, 1, nrm);
    const i2 = cards.v(bottom.clone().addScaledVector(T, -w / 2), s, 0, 0, nrm);
    const i3 = cards.v(bottom.clone().addScaledVector(T, w / 2), s, 1, 0, nrm);
    cards.tri(i0, i2, i1);
    cards.tri(i1, i2, i3);
  }
}

export interface VegetationGeometry {
  core: THREE.BufferGeometry;
  cards: THREE.BufferGeometry;
  /** Bark trunk and limbs (empty for shrubs). */
  trunk: THREE.BufferGeometry;
}

function buildTree(kind: ConiferKind): VegetationGeometry {
  const p = PROFILES[kind];
  const A = CROWN_RATIO[kind];
  const rand = mulberry32(p.seed);
  const core = new Builder();
  const cards = new Builder();
  const bark = new Builder();
  const bend = p.bend ?? (() => [0, 0] as [number, number]);
  crownMid = p.crownBase + (1 - p.crownBase) * 0.45;
  const r0 = A * p.trunk;
  // A root flare, then the stem tapering into the crown.
  tube(bark, (t) => new THREE.Vector3(bend(t * 0.95)[0], -0.04 + t * 0.99, bend(t * 0.95)[1]), (t) => r0 * (1.25 - 1.05 * t + 0.35 * Math.exp(-t * 30)), 10);
  for (let i = 0; i < p.tiers; i++) {
    const t = i / (p.tiers - 1);
    const y = p.crownBase + (0.96 - p.crownBase) * Math.pow(t, 0.92);
    const R = A * p.radius(t) * (1 + (rand() - 0.5) * p.jitter);
    const [cx, cz] = bend(y);
    tier(core, cards, p, rand, y, R, t, cx, cz);
  }
  // Limbs (the chir's fork): a bark branch with tufts along its outer half.
  for (const limb of p.limbs ?? []) {
    const [bx, bz] = bend(limb.from);
    const start = new THREE.Vector3(bx, limb.from, bz);
    const dir = new THREE.Vector3(...limb.dir).normalize();
    const end = start.clone().addScaledVector(dir, limb.len);
    tube(bark, (t) => start.clone().lerp(end, t).add(new THREE.Vector3(0, -0.04 * Math.sin(t * Math.PI), 0)), (t) => r0 * 0.55 * (1 - 0.7 * t), 4, 5);
    for (let k = 0; k < limb.tufts; k++) {
      const at = start.clone().lerp(end, 0.75 + (k / Math.max(1, limb.tufts)) * 0.25);
      tier(core, cards, p, rand, at.y, A * (0.42 - k * 0.08), 0.6, at.x, at.z);
    }
  }
  // Leader: a last small tuft closing the crown.
  const [lx, lz] = bend(0.985);
  tier(core, cards, p, rand, 0.985, A * 0.07, 1, lx, lz);
  return { core: core.build(false), cards: cards.build(true), trunk: bark.build(false) };
}

/**
 * Banj oak: a short bole forking into three or four limbs, each ending in a clumped
 * leaf mass (a dark welded core under a shell of leaf cards). Unit height.
 */
function buildOak(): VegetationGeometry {
  const rand = mulberry32(71);
  const A = CROWN_RATIO.oak;
  const bark = new Builder();
  const cards = new Builder();
  const cores: THREE.BufferGeometry[] = [];
  const bole = 0.34;
  const r0 = A * 0.09;
  tube(bark, (t) => new THREE.Vector3(0.02 * Math.sin(t * 4), -0.04 + t * (bole + 0.04), 0.015 * Math.cos(t * 3)), (t) => r0 * (1.3 - 0.4 * t + 0.4 * Math.exp(-t * 25)), 5);
  const clumps: { c: THREE.Vector3; r: number }[] = [{ c: new THREE.Vector3(0, 0.8, 0), r: A * 0.62 }];
  const limbs = 4;
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * Math.PI * 2 + rand() * 0.8;
    const out = A * (0.45 + rand() * 0.35);
    const end = new THREE.Vector3(Math.cos(a) * out, 0.52 + rand() * 0.2, Math.sin(a) * out);
    const start = new THREE.Vector3(0.02 * Math.sin(bole * 4), bole, 0.015 * Math.cos(bole * 3));
    const mid = start.clone().lerp(end, 0.5).add(new THREE.Vector3(0, 0.06, 0));
    tube(bark, (t) => (t < 0.5 ? start.clone().lerp(mid, t * 2) : mid.clone().lerp(end, (t - 0.5) * 2)), (t) => r0 * 0.75 * (1 - 0.65 * t), 4, 5);
    clumps.push({ c: end.clone().add(new THREE.Vector3(0, 0.06, 0)), r: A * (0.42 + rand() * 0.18) });
  }
  const centre = new THREE.Vector3(0, 0.72, 0);
  for (const { c, r } of clumps) {
    const ico = new THREE.IcosahedronGeometry(1, 1);
    ico.deleteAttribute("normal");
    ico.deleteAttribute("uv");
    const g = mergeVertices(ico);
    ico.dispose();
    const pos = g.getAttribute("position") as THREE.BufferAttribute;
    const colors: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const bump = 0.82 + 0.18 * Math.sin(x * 4.7 + z * 3.1 + y * 2.3);
      pos.setXYZ(i, c.x + x * r * 0.78 * bump, c.y + y * r * 0.62 * bump, c.z + z * r * 0.78 * bump);
      const shade = 0.3 + 0.5 * Math.max(0, y * 0.5 + 0.5);
      colors.push(shade, shade, shade);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    cores.push(g);
    const n = Math.round(30 * (r / (A * 0.5)));
    for (let k = 0; k < n; k++) {
      const phi = Math.acos(1 - rand() * 1.7);
      const theta = rand() * Math.PI * 2;
      const O = new THREE.Vector3(Math.sin(phi) * Math.cos(theta), Math.cos(phi) * 0.8, Math.sin(phi) * Math.sin(theta)).normalize();
      const p = c.clone().add(new THREE.Vector3(O.x * r * 0.78, O.y * r * 0.62, O.z * r * 0.78));
      const T = new THREE.Vector3().crossVectors(UP, O).normalize();
      if (T.lengthSq() < 0.01) T.set(1, 0, 0);
      const B = new THREE.Vector3().crossVectors(O, T).normalize();
      const w = r * (0.5 + rand() * 0.3);
      const nrm = p.clone().sub(centre).normalize().lerp(O, 0.4).normalize();
      const s = 0.72 + 0.4 * Math.max(0, O.y);
      const i0 = cards.v(p.clone().addScaledVector(T, -w / 2).addScaledVector(B, -w / 2), s * 0.85, 0, 0, nrm);
      const i1 = cards.v(p.clone().addScaledVector(T, w / 2).addScaledVector(B, -w / 2), s * 0.85, 1, 0, nrm);
      const i2 = cards.v(p.clone().addScaledVector(T, -w / 2).addScaledVector(B, w / 2), s, 0, 1, nrm);
      const i3 = cards.v(p.clone().addScaledVector(T, w / 2).addScaledVector(B, w / 2), s, 1, 1, nrm);
      cards.tri(i0, i1, i2);
      cards.tri(i1, i3, i2);
    }
  }
  const core = mergeGeometries(cores);
  for (const g of cores) g.dispose();
  core.computeVertexNormals();
  core.computeBoundingSphere();
  return { core, cards: cards.build(true), trunk: bark.build(false) };
}

/** A rounded mound of leaf cards over a dark, smooth core. Unit height. */
function buildShrub(): VegetationGeometry {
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
  return { core, cards: cards.build(true), trunk: new THREE.BufferGeometry() };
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

function buildKind(kind: TreeKind): VegetationGeometry {
  if (kind === "shrub") return buildShrub();
  if (kind === "oak") return buildOak();
  return buildTree(kind);
}

/** Fresh (uncached) geometry for one kind, for plain three.js scenes that own and dispose it. */
export function buildVegetationGeometry(kind: TreeKind): VegetationGeometry {
  return buildKind(kind);
}

function treeGeometry(kind: TreeKind, part: keyof VegetationGeometry): THREE.BufferGeometry {
  const key = `veg2|${kind}`;
  // Build every part together the first time (they share one random sequence).
  const core = cachedGeometry(`${key}|core`, () => {
    const built = buildKind(kind);
    cachedGeometry(`${key}|cards`, () => built.cards);
    cachedGeometry(`${key}|trunk`, () => built.trunk);
    return built.core;
  });
  if (part === "core") return core;
  return cachedGeometry(`${key}|${part}`, () => buildKind(kind)[part]);
}

/* ------------------------------------------------------------------ */
/* Materials: wind sway in the vertex shader                           */
/* ------------------------------------------------------------------ */

const wind = { value: 0 };
let windFrame = -1;
/** Sun direction and colour for the leaves' back-light (world space), shared by every foliage program. */
const foliageSun = { uSunDirW: { value: new THREE.Vector3(0, 1, 0) }, uSunColW: { value: new THREE.Color(1, 1, 1) } };

/**
 * Wind in the vertex shader: per-tree sway plus a gust wave travelling across the
 * forest (world position), scaled by the shared gust strength. With `shade`, the
 * fragment adds crown ambient occlusion toward the base and, for leaves, a back-light
 * term (`sss`) when the sun is behind them.
 */
export function withWind<T extends THREE.Material>(material: T, amplitude: number, shade = false, sss = 0): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = wind;
    shader.uniforms.uGust = weatherUniforms.uGust;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uWind;\nuniform float uGust;\nvarying float vFolAO;\nvarying vec3 vFolWorld;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec2 windSeed = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
#else
  vec2 windSeed = vec2(modelMatrix[3][0], modelMatrix[3][2]);
#endif
  float gustWave = 0.5 + 0.5 * sin(dot(windSeed, vec2(0.031, 0.019)) - uWind * 1.15);
  float gustK = 0.55 + uGust * (0.35 + 1.4 * gustWave * gustWave);
  float windBend = position.y * position.y * ${amplitude.toFixed(4)} * gustK;
  float windPhase = uWind * (1.0 + 0.5 * uGust) + windSeed.x * 0.17 + windSeed.y * 0.13;
  transformed.x += (sin(windPhase * 1.3) + 0.35 * sin(windPhase * 3.7 + position.y * 9.0) + uGust * gustWave * 1.1) * windBend;
  transformed.z += (cos(windPhase * 1.1) + 0.3 * sin(windPhase * 2.9 + position.x * 7.0) + uGust * gustWave * 0.45) * windBend * 0.8;
  vFolAO = smoothstep(-0.05, 0.6, position.y);`,
      )
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
#ifdef USE_INSTANCING
  vFolWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#else
  vFolWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
#endif`,
      );
    if (shade) {
      Object.assign(shader.uniforms, foliageSun);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform vec3 uSunDirW;\nuniform vec3 uSunColW;\nvarying float vFolAO;\nvarying vec3 vFolWorld;")
        .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= mix(0.58, 1.0, vFolAO);")
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
{
  vec3 viewRay = normalize(vFolWorld - cameraPosition);
  float back = pow(max(dot(viewRay, uSunDirW), 0.0), 4.0) * smoothstep(-0.05, 0.12, uSunDirW.y);
  totalEmissiveRadiance += diffuseColor.rgb * uSunColW * back * ${sss.toFixed(3)};
}`,
        );
    }
  };
  material.customProgramCacheKey = () => `veg-wind2-${amplitude}-${shade ? "s" : "d"}-${sss}`;
  return material;
}

/** Copy the live sun into the foliage back-light (once per frame, from any Forest or Plant). */
function publishFoliageSun() {
  foliageSun.uSunDirW.value.copy(liveMood.sunDir);
  foliageSun.uSunColW.value.copy(liveMood.sunColor).multiplyScalar(liveMood.sunIntensity * (1 - 0.8 * weatherUniforms.uRain.value));
}

/**
 * For plain three.js hosts (the homepage massing), which have no Forest to tick: advance
 * the shared wind clock (unless `still`) and set the leaves' back-light from their own sun.
 */
export function driveFoliage(dt: number, sunDir: THREE.Vector3, sunColor: THREE.Color, still = false): void {
  if (!still) wind.value += Math.min(dt, 0.1) * 0.8 * (1 + weatherUniforms.uGust.value * 0.6);
  foliageSun.uSunDirW.value.copy(sunDir);
  foliageSun.uSunColW.value.copy(sunColor).multiplyScalar(1 - 0.8 * weatherUniforms.uRain.value);
}

type Spray = "needles" | "leaves";

const sprayOf = (kind: TreeKind): Spray => (kind === "shrub" || kind === "oak" ? "leaves" : "needles");

const FOLIAGE: Record<Spray, string> = { needles: "#E4ECDC", leaves: "#E6ECDA" };
const CORE: Record<Spray, string> = { needles: "#34483A", leaves: "#44553A" };

/** Per-kind colour cast: deodar blue-grey, chir yellow-green, cypress deep green. */
const KIND_TINT: Record<TreeKind, [number, number, number]> = { deodar: [0.86, 0.97, 1.0], chir: [1.06, 1.04, 0.8], cypress: [0.86, 0.95, 0.84], shrub: [1, 1, 0.94], oak: [0.9, 0.98, 0.86] };

export interface VegetationMaterials {
  core: Record<Spray, THREE.MeshStandardMaterial>;
  cards: Record<Spray, THREE.MeshStandardMaterial>;
  bark: THREE.MeshStandardMaterial;
}

/** Bark materials awaiting (or holding) the photographed pine bark. */
const barkMaterials = new Set<THREE.MeshStandardMaterial>();
let barkRequested = false;

function requestBark() {
  if (barkRequested) return;
  barkRequested = true;
  loadPbrSet("bark")
    .then((set) => {
      for (const m of barkMaterials) {
        m.map = set.map;
        m.normalMap = set.normalMap;
        m.normalScale.set(1.2, 1.2);
        m.roughnessMap = set.roughnessMap;
        m.color.set("#C9BBAE");
        m.needsUpdate = true;
      }
    })
    .catch(() => {
      barkRequested = false;
    });
}

/** Materials for one variant (a building level fades its garden with the rest of the level). */
export function vegetationMaterials(variant = "site"): VegetationMaterials {
  const make = (spray: Spray) => ({
    core: customMaterial(`veg-core|${spray}|${variant}`, () =>
      withWind(new THREE.MeshStandardMaterial({ color: CORE[spray], roughness: 0.92, vertexColors: true, side: THREE.DoubleSide }), 0.012, true, 0.12),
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
        true,
        spray === "leaves" ? 0.55 : 0.32,
      ),
    ),
  });
  const n = make("needles");
  const l = make("leaves");
  const bark = customMaterial(`veg-bark|${variant}`, () => {
    const m = withWind(new THREE.MeshStandardMaterial({ color: "#4A3C31", roughness: 0.95, vertexColors: true }), 0.012, true, 0);
    barkMaterials.add(m);
    m.addEventListener("dispose", () => {
      barkMaterials.delete(m);
      if (barkMaterials.size === 0) barkRequested = false;
    });
    return m;
  });
  requestBark();
  return { core: { needles: n.core, leaves: l.core }, cards: { needles: n.cards, leaves: l.cards }, bark };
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

/**
 * Instanced grass tufts over the ground, shrinking away beyond `fadeFrom`…`fadeTo`
 * metres from the camera (so a few thousand cards dress the near ground only). Drawn
 * by the main camera only (NO_REFLECT layer: mirrors and shadows skip it).
 */
export function GrassField({ items, fadeFrom = 45, fadeTo = 80, layer }: { items: { x: number; y: number; z: number; h: number; w: number; r: number }[]; fadeFrom?: number; fadeTo?: number; layer?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const material = customMaterial(`veg-grassfield|${fadeFrom}|${fadeTo}`, () => {
    const m = withWind(
      new THREE.MeshStandardMaterial({ color: "#E2E8D2", map: canvasTexture("grass"), alphaTest: 0.4, alphaToCoverage: true, roughness: 0.9, vertexColors: true, side: THREE.DoubleSide }),
      0.05,
      true,
      0.4,
    );
    const inner = m.onBeforeCompile;
    m.onBeforeCompile = (shader, renderer) => {
      inner.call(m, shader, renderer);
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
#ifdef USE_INSTANCING
  float grassFar = distance((modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz, cameraPosition);
  transformed *= 1.0 - smoothstep(${fadeFrom.toFixed(1)}, ${fadeTo.toFixed(1)}, grassFar);
#endif`,
      );
    };
    m.customProgramCacheKey = () => `veg-grassfield-${fadeFrom}-${fadeTo}`;
    return m;
  });
  const geometry = cachedGeometry("veg|grass-tuft", buildGrassTuft);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    if (layer !== undefined) mesh.layers.set(layer);
    const o = new THREE.Object3D();
    const rand = mulberry32(items.length + 17);
    items.forEach((g, i) => {
      o.position.set(g.x, g.y - 0.02, g.z);
      o.rotation.set(0, g.r, 0);
      o.scale.set(g.w, g.h, g.w);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      const v = 0.75 + rand() * 0.4;
      tone.setRGB(v * (0.95 + rand() * 0.2), v, v * (0.8 + rand() * 0.15));
      mesh.setColorAt(i, tone);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items, layer]);
  // A struggling GPU (quality tier lowered by the stage's PerformanceMonitor) draws every other tuft.
  useFrame(() => {
    const mesh = ref.current;
    if (mesh) mesh.count = quality.high ? items.length : Math.floor(items.length / 2);
  });
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} receiveShadow frustumCulled={false} />;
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
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const coreGeo = treeGeometry(kind, "core");
  const cardsGeo = treeGeometry(kind, "cards");
  const trunkGeo = treeGeometry(kind, "trunk");
  const hasTrunk = !!trunkGeo.getAttribute("position");

  useLayoutEffect(() => {
    const core = coreRef.current;
    const cards = cardsRef.current;
    const trunk = trunkRef.current;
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
      trunk?.setMatrixAt(i, o.matrix);
      // Per-tree variation: some greener, some greyer and drier, a few autumn-tinged.
      const v = 0.84 + rand() * 0.3;
      const [tr, tg, tb] = KIND_TINT[kind];
      const dry = rand() < 0.12 ? 1.1 : 1;
      tone.setRGB(tr * v * (0.94 + rand() * 0.12) * dry, tg * v, tb * v * (0.9 + rand() * 0.12));
      core.setColorAt(i, tone);
      cards.setColorAt(i, tone);
      if (trunk) {
        const b = 0.85 + rand() * 0.3;
        tone.setRGB(b, b * 0.97, b * 0.94);
        trunk.setColorAt(i, tone);
      }
    });
    for (const mesh of trunk ? [core, cards, trunk] : [core, cards]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [items, kind]);

  return (
    <group>
      <instancedMesh ref={coreRef} args={[coreGeo, mats.core[spray], items.length]} castShadow receiveShadow customDepthMaterial={depthMaterial(spray, false)} />
      {/* A shrub's leaf cards are too small to read in a 2048² map over the site: its solid core casts for it. */}
      <instancedMesh ref={cardsRef} args={[cardsGeo, mats.cards[spray], items.length]} castShadow={kind !== "shrub"} receiveShadow customDepthMaterial={depthMaterial(spray, true)} />
      {hasTrunk && <instancedMesh ref={trunkRef} args={[trunkGeo, mats.bark, items.length]} castShadow receiveShadow customDepthMaterial={depthMaterial(spray, false)} />}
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

  useFrame(({ clock }, delta) => {
    // Several forests share one wind clock: advance it once per frame.
    if (clock.elapsedTime === windFrame) return;
    windFrame = clock.elapsedTime;
    if (!still) wind.value += Math.min(delta, 0.1) * 0.8 * (1 + weatherUniforms.uGust.value * 0.6);
    publishFoliageSun();
  });

  return (
    <group>
      {byKind.map(([kind, items]) => (
        <KindInstances key={kind} kind={kind} items={items} variant={variant} />
      ))}
    </group>
  );
}
