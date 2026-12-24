/**
 * Procedural, tileable material synthesis: pure pixel maths, no DOM and no Three.js.
 *
 * Every generator writes three RGBA buffers (albedo, height, roughness) and, on
 * request, a tangent-space normal map. All noise is periodic on the unit square,
 * so every map tiles without seams.
 *
 * This module has no imports on purpose: `textures.ts` wraps it for the browser,
 * and a plain Node script can run it to preview the materials.
 */

export type TextureKind =
  | "limewash"
  | "clay"
  | "sage-plaster"
  | "travertine"
  | "river-stone"
  | "terrazzo"
  | "basalt"
  | "concrete"
  | "oak"
  | "walnut"
  | "ash"
  | "fluted-timber"
  | "boucle"
  | "linen"
  | "leather"
  | "jute"
  | "wool"
  | "water";

export const TEXTURE_KINDS: readonly TextureKind[] = [
  "limewash",
  "clay",
  "sage-plaster",
  "travertine",
  "river-stone",
  "terrazzo",
  "basalt",
  "concrete",
  "oak",
  "walnut",
  "ash",
  "fluted-timber",
  "boucle",
  "linen",
  "leather",
  "jute",
  "wool",
  "water",
];

/** Base colour of each material before variation. Override with `tint`. */
export const DEFAULT_TINTS: Record<TextureKind, string> = {
  limewash: "#E7DFD0",
  clay: "#C2A68E",
  "sage-plaster": "#A9B09C",
  travertine: "#D8C9AF",
  "river-stone": "#6E766F",
  terrazzo: "#ECE6DA",
  basalt: "#2C2E30",
  concrete: "#B4AFA5",
  oak: "#B48C5F",
  walnut: "#5B4131",
  ash: "#D4C2A3",
  "fluted-timber": "#4F3B2D",
  boucle: "#EEE7DA",
  linen: "#CFC3AD",
  leather: "#8A5A3B",
  jute: "#B39B73",
  wool: "#DCD1BF",
  water: "#3D5E66",
};

export interface SynthOptions {
  /** Square texture size in pixels. Powers of two only. Default 512. */
  size?: number;
  /** Seed for repeatable variation. Default 1. */
  seed?: number;
  /** Base colour override as `#RRGGBB`. */
  tint?: string;
  /** Also derive a normal map from the height field. Always on for `water`. */
  normals?: boolean;
  /** Normal-map strength when `normals` is set. Default 2. */
  normalStrength?: number;
}

/** RGBA bytes backed by a plain ArrayBuffer (what ImageData and DataTexture expect). */
export type Pixels = Uint8ClampedArray<ArrayBuffer>;

/**
 * Output buffers. Row 0 is texture-space v = 0 (bottom), matching `THREE.DataTexture`.
 * The patterns tile, so drawing them top-down onto a 2D canvas for previews is harmless.
 */
export interface SynthMaps {
  size: number;
  /** RGBA, sRGB colour. */
  albedo: Pixels;
  /** RGBA greyscale, white = raised. */
  height: Pixels;
  /** RGBA greyscale, white = fully rough. */
  roughness: Pixels;
  /** RGBA tangent-space normal map, present when requested. */
  normal?: Pixels;
}

/* ------------------------------------------------------------------ */
/* Seeded randomness and periodic noise                                */
/* ------------------------------------------------------------------ */

type Rand = () => number;

function mulberry32(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable 32-bit hash of a string, for seeding per material. */
function hashString(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const frac = (x: number) => x - Math.floor(x);
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

interface Layer {
  values: Float32Array;
  px: number;
  py: number;
  amp: number;
}

function sampleLayer(layer: Layer, x: number, y: number): number {
  const { values, px, py } = layer;
  const xf = Math.floor(x);
  const yf = Math.floor(y);
  const tx = fade(x - xf);
  const ty = fade(y - yf);
  const x0 = ((xf % px) + px) % px;
  const y0 = ((yf % py) + py) % py;
  const x1 = (x0 + 1) % px;
  const y1 = (y0 + 1) % py;
  const a = values[y0 * px + x0];
  const b = values[y0 * px + x1];
  const c = values[y1 * px + x0];
  const d = values[y1 * px + x1];
  return lerp(lerp(a, b, tx), lerp(c, d, tx), ty);
}

type Field = (u: number, v: number) => number;

/**
 * Periodic fractal value noise on the unit square, normalised to roughly [0, 1].
 * `px`/`py` are base lattice periods; unequal values stretch the grain.
 */
function fbm(rand: Rand, px: number, py: number, octaves: number, gain = 0.5): Field {
  const layers: Layer[] = [];
  let amp = 1;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    const fx = px * 2 ** o;
    const fy = py * 2 ** o;
    const values = new Float32Array(fx * fy);
    for (let i = 0; i < values.length; i++) values[i] = rand();
    layers.push({ values, px: fx, py: fy, amp });
    total += amp;
    amp *= gain;
  }
  // Value-noise sums bunch around 0.5; stretch the contrast back out.
  const stretch = 1.9;
  return (u, v) => {
    let s = 0;
    for (const layer of layers) s += layer.amp * sampleLayer(layer, u * layer.px, v * layer.py);
    return clamp01((s / total - 0.5) * stretch + 0.5);
  };
}

/** Periodic Worley (cellular) noise: distance to nearest and second-nearest feature point, in cell units. */
function worley(rand: Rand, cells: number): (u: number, v: number, out: { f1: number; f2: number; id: number }) => void {
  const pts = new Float32Array(cells * cells * 2);
  for (let i = 0; i < cells * cells; i++) {
    pts[i * 2] = rand();
    pts[i * 2 + 1] = rand();
  }
  return (u, v, out) => {
    const x = u * cells;
    const y = v * cells;
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    let f1 = 9;
    let f2 = 9;
    let id = 0;
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        const ii = cx + di;
        const jj = cy + dj;
        const wi = ((ii % cells) + cells) % cells;
        const wj = ((jj % cells) + cells) % cells;
        const idx = wj * cells + wi;
        const dx = ii + pts[idx * 2] - x;
        const dy = jj + pts[idx * 2 + 1] - y;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < f1) {
          f2 = f1;
          f1 = d;
          id = idx;
        } else if (d < f2) {
          f2 = d;
        }
      }
    }
    out.f1 = f1;
    out.f2 = f2;
    out.id = id;
  };
}

/* ------------------------------------------------------------------ */
/* Colour helpers                                                      */
/* ------------------------------------------------------------------ */

type RGB = [number, number, number];

function hexToRgb(hex: string): RGB {
  const clean = hex.replace("#", "");
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, "$1$1") : clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/* ------------------------------------------------------------------ */
/* Generators                                                          */
/* ------------------------------------------------------------------ */

/** Per-pixel output written by each generator. Colour channels are 0–255. */
interface Pixel {
  r: number;
  g: number;
  b: number;
  /** 0–1, 1 = raised. */
  h: number;
  /** 0–1, 1 = fully rough. */
  rough: number;
}

type PixelShader = (u: number, v: number, px: Pixel) => void;

interface GeneratorContext {
  rand: Rand;
  base: RGB;
  size: number;
}

function shade(px: Pixel, base: RGB, light: number) {
  px.r = base[0] * light;
  px.g = base[1] * light;
  px.b = base[2] * light;
}

function mixInto(px: Pixel, a: RGB, b: RGB, t: number, light = 1) {
  px.r = lerp(a[0], b[0], t) * light;
  px.g = lerp(a[1], b[1], t) * light;
  px.b = lerp(a[2], b[2], t) * light;
}

/** Thin grout line at tile edges; `rows` splits each texture into stacked tiles. */
function grout(u: number, v: number, size: number, rows = 1): number {
  const w = 1.4 / size;
  const du = Math.min(u, 1 - u);
  const vv = frac(v * rows) / rows;
  const dv = Math.min(vv, 1 / rows - vv);
  return Math.max(1 - smoothstep(0, w, du), 1 - smoothstep(0, w, dv));
}

function plaster(ctx: GeneratorContext, cloudScale: number, contrast: number, brush: number, roughBase: number): PixelShader {
  const cloud = fbm(ctx.rand, cloudScale, cloudScale, 5);
  const fine = fbm(ctx.rand, 32, 32, 3);
  // Diagonal brush sweeps: an integer shear keeps the field periodic.
  const sweep = fbm(ctx.rand, 3, 10, 5, 0.6);
  return (u, v, px) => {
    const c = cloud(u, v);
    const f = fine(u, v);
    const s = sweep(frac(u + v), frac(v - u + 1));
    const light = 1 + (c - 0.5) * contrast + (s - 0.5) * brush + (f - 0.5) * 0.035;
    shade(px, ctx.base, light);
    px.h = c * 0.55 + s * 0.25 + f * 0.2;
    px.rough = roughBase + (f - 0.5) * 0.08;
  };
}

function travertine(ctx: GeneratorContext): PixelShader {
  const bands = fbm(ctx.rand, 1, 9, 5);
  const warp = fbm(ctx.rand, 3, 3, 3);
  const speck = fbm(ctx.rand, 48, 48, 2);
  const voids = fbm(ctx.rand, 3, 36, 3);
  const pitMask = fbm(ctx.rand, 2, 6, 3);
  const dark: RGB = [ctx.base[0] * 0.8, ctx.base[1] * 0.76, ctx.base[2] * 0.7];
  return (u, v, px) => {
    const vw = frac(v + (warp(u, v) - 0.5) * 0.06);
    const band = bands(u, vw);
    const pit = smoothstep(0.8, 0.9, voids(u, vw)) * smoothstep(0.45, 0.7, pitMask(u, vw));
    const g = grout(u, v, ctx.size, 2);
    const t = clamp01((band - 0.5) * 1.4 + 0.5);
    mixInto(px, ctx.base, dark, (1 - t) * 0.55 + pit * 0.6, 1 + (speck(u, v) - 0.5) * 0.06 - g * 0.18);
    px.h = 0.7 - pit * 0.5 - g * 0.6 + (band - 0.5) * 0.08;
    px.rough = 0.5 + pit * 0.35 + g * 0.3;
  };
}

function riverStone(ctx: GeneratorContext): PixelShader {
  const mottle = fbm(ctx.rand, 3, 3, 6);
  const vein = fbm(ctx.rand, 2, 2, 5);
  const fine = fbm(ctx.rand, 40, 40, 2);
  return (u, v, px) => {
    const m = mottle(u, v);
    const vn = Math.abs(vein(u, v) - 0.5);
    const line = 1 - smoothstep(0.004, 0.02, vn);
    const g = grout(u, v, ctx.size);
    shade(px, ctx.base, 1 + (m - 0.5) * 0.26 + line * 0.05 + (fine(u, v) - 0.5) * 0.05 - g * 0.3);
    px.h = 0.65 + (m - 0.5) * 0.1 - g * 0.6;
    px.rough = 0.66 + (fine(u, v) - 0.5) * 0.1 + g * 0.25;
  };
}

const TERRAZZO_CHIPS: readonly string[] = ["#C8B9A1", "#8E8577", "#B59E86", "#F8F5EF", "#6E6A61", "#D6C1A2", "#A9A397"];

function terrazzo(ctx: GeneratorContext): PixelShader {
  const { size, rand } = ctx;
  const cement = fbm(rand, 4, 4, 4);
  // Rasterise chips once into an index buffer, wrapping at the edges so the tile stays seamless.
  const chipIndex = new Int16Array(size * size).fill(-1);
  const chipColors = TERRAZZO_CHIPS.map(hexToRgb);
  // Chip radii scale with `size`, so a fixed count keeps the same density at any resolution.
  const count = 260;
  for (let c = 0; c < count; c++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const big = rand() < 0.18;
    const r0 = (big ? 7 + rand() * 9 : 2 + rand() * 5) * (size / 512);
    const lobes = 2 + Math.floor(rand() * 3);
    const phase = rand() * Math.PI * 2;
    const phase2 = rand() * Math.PI * 2;
    const color = Math.floor(rand() * chipColors.length);
    const reach = Math.ceil(r0 * 1.4) + 1;
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const ang = Math.atan2(dy, dx);
        const rr = r0 * (0.84 + 0.1 * Math.sin(lobes * ang + phase) + 0.06 * Math.sin((lobes + 3) * ang + phase2));
        if (dx * dx + dy * dy > rr * rr) continue;
        const x = ((Math.floor(cx + dx) % size) + size) % size;
        const y = ((Math.floor(cy + dy) % size) + size) % size;
        chipIndex[y * size + x] = color;
      }
    }
  }
  return (u, v, px) => {
    const x = Math.min(size - 1, Math.floor(u * size));
    const y = Math.min(size - 1, Math.floor(v * size));
    const chip = chipIndex[y * size + x];
    const c = cement(u, v);
    if (chip >= 0) {
      shade(px, chipColors[chip], 1 + (c - 0.5) * 0.08);
      px.h = 0.62;
      px.rough = 0.32;
    } else {
      shade(px, ctx.base, 1 + (c - 0.5) * 0.08);
      px.h = 0.6 + (c - 0.5) * 0.04;
      px.rough = 0.48;
    }
  };
}

function basalt(ctx: GeneratorContext): PixelShader {
  const body = fbm(ctx.rand, 5, 5, 5);
  const speck = fbm(ctx.rand, 96, 96, 2);
  return (u, v, px) => {
    const b = body(u, v);
    const s = smoothstep(0.78, 0.9, speck(u, v));
    shade(px, ctx.base, 1 + (b - 0.5) * 0.3 + s * 0.9);
    px.h = 0.55 + (b - 0.5) * 0.2 + s * 0.15;
    px.rough = 0.62 - s * 0.2;
  };
}

function concrete(ctx: GeneratorContext): PixelShader {
  const body = fbm(ctx.rand, 3, 3, 6);
  const pores = worley(ctx.rand, 40);
  const w = { f1: 0, f2: 0, id: 0 };
  return (u, v, px) => {
    const b = body(u, v);
    pores(u, v, w);
    const pore = (1 - smoothstep(0.05, 0.13, w.f1)) * (w.id % 3 === 0 ? 1 : 0);
    shade(px, ctx.base, 1 + (b - 0.5) * 0.2 - pore * 0.25);
    px.h = 0.6 + (b - 0.5) * 0.15 - pore * 0.5;
    px.rough = 0.84 + pore * 0.1;
  };
}

interface WoodSpec {
  rows: number;
  ringDensity: number;
  figure: number;
  rough: number;
}

function planks(ctx: GeneratorContext, spec: WoodSpec): PixelShader {
  const { rand, size } = ctx;
  const streak = fbm(rand, 2, 16, 5);
  const ring = fbm(rand, 1, 6, 4);
  const pores = fbm(rand, 8, 96, 2);
  const rows = spec.rows;
  const rowTone = Array.from({ length: rows }, () => 0.9 + rand() * 0.2);
  const rowJoint = Array.from({ length: rows }, () => rand());
  const rowPhase = Array.from({ length: rows }, () => rand() * 40);
  const seam = 1.3 / size;
  return (u, v, px) => {
    const row = Math.min(rows - 1, Math.floor(v * rows));
    const local = v * rows - row;
    const joint = frac(u - rowJoint[row]);
    const s = streak(u, v);
    const grain = 0.5 + 0.5 * Math.sin(2 * Math.PI * (v * spec.ringDensity + rowPhase[row] + (ring(u, v) - 0.5) * spec.figure));
    const darkGrain = grain ** 4;
    const p = pores(u, v);
    const edgeV = Math.min(local, 1 - local) / rows;
    const edgeU = Math.min(joint, 1 - joint);
    const gap = Math.max(1 - smoothstep(0, seam, edgeV), 1 - smoothstep(0, seam, edgeU));
    const light = rowTone[row] * (1 + (s - 0.5) * 0.3 - darkGrain * 0.12 - (p - 0.5) * 0.06) * (1 - gap * 0.55);
    shade(px, ctx.base, light);
    px.h = 0.6 + (s - 0.5) * 0.08 - darkGrain * 0.06 - gap * 0.6;
    px.rough = spec.rough + darkGrain * 0.08 + gap * 0.3;
  };
}

function fluted(ctx: GeneratorContext): PixelShader {
  const grain = fbm(ctx.rand, 24, 1, 4);
  const flutes = 14;
  return (u, v, px) => {
    const x = frac(u * flutes);
    const profile = Math.sqrt(Math.max(0, 1 - (2 * x - 1) ** 2));
    const g = grain(u, v);
    shade(px, ctx.base, (0.62 + 0.38 * profile) * (1 + (g - 0.5) * 0.25));
    px.h = profile;
    px.rough = 0.56 + (g - 0.5) * 0.08;
  };
}

function boucle(ctx: GeneratorContext): PixelShader {
  const loops = worley(ctx.rand, 56);
  const tone = fbm(ctx.rand, 6, 6, 4);
  const w = { f1: 0, f2: 0, id: 0 };
  return (u, v, px) => {
    loops(u, v, w);
    const ringShape = 1 - Math.abs(w.f1 - 0.32) / 0.32;
    const loop = clamp01(ringShape) ** 1.6;
    const t = tone(u, v);
    shade(px, ctx.base, 0.86 + loop * 0.16 + (t - 0.5) * 0.08);
    px.h = loop * 0.8 + t * 0.2;
    px.rough = 0.96;
  };
}

function linen(ctx: GeneratorContext): PixelShader {
  const threads = 112;
  const slubU = fbm(ctx.rand, 4, 64, 3);
  const slubV = fbm(ctx.rand, 64, 4, 3);
  return (u, v, px) => {
    const warpProfile = 0.5 + 0.5 * Math.cos(2 * Math.PI * u * threads);
    const weftProfile = 0.5 + 0.5 * Math.cos(2 * Math.PI * v * threads);
    const over = (Math.floor(u * threads) + Math.floor(v * threads)) % 2 === 0;
    const h = over ? warpProfile : weftProfile;
    const slub = over ? slubU(u, v) : slubV(u, v);
    shade(px, ctx.base, 0.84 + h * 0.18 + (slub - 0.5) * 0.14);
    px.h = h * 0.85 + slub * 0.15;
    px.rough = 0.9;
  };
}

function leather(ctx: GeneratorContext): PixelShader {
  const grainCells = worley(ctx.rand, 72);
  const tone = fbm(ctx.rand, 3, 3, 5);
  const w = { f1: 0, f2: 0, id: 0 };
  return (u, v, px) => {
    grainCells(u, v, w);
    const crease = 1 - smoothstep(0, 0.14, w.f2 - w.f1);
    const t = tone(u, v);
    shade(px, ctx.base, 1 + (t - 0.5) * 0.3 - crease * 0.22);
    px.h = 0.7 - crease * 0.5;
    px.rough = 0.5 + crease * 0.2 + (t - 0.5) * 0.08;
  };
}

function jute(ctx: GeneratorContext): PixelShader {
  const blocks = 10;
  const strands = 3;
  const fiberU = fbm(ctx.rand, 6, 80, 3);
  const fiberV = fbm(ctx.rand, 80, 6, 3);
  const tones = Array.from({ length: blocks * blocks * strands }, () => 0.86 + ctx.rand() * 0.24);
  return (u, v, px) => {
    const bx = Math.floor(u * blocks);
    const by = Math.floor(v * blocks);
    const horizontal = (bx + by) % 2 === 0;
    const across = horizontal ? frac(v * blocks) : frac(u * blocks);
    const strand = Math.min(strands - 1, Math.floor(across * strands));
    const within = frac(across * strands);
    const profile = Math.sin(Math.PI * within);
    const fiber = horizontal ? fiberU(u, v) : fiberV(u, v);
    const tone = tones[(by * blocks + bx) * strands + strand];
    shade(px, ctx.base, tone * (0.7 + profile * 0.32) * (1 + (fiber - 0.5) * 0.22));
    px.h = profile * 0.85 + fiber * 0.15;
    px.rough = 1;
  };
}

function wool(ctx: GeneratorContext): PixelShader {
  const shapes = fbm(ctx.rand, 2, 2, 3);
  const shapes2 = fbm(ctx.rand, 3, 3, 2);
  const fibre = fbm(ctx.rand, 96, 96, 2);
  const clay = hexToRgb("#B07B5B");
  const charcoal = hexToRgb("#4B4844");
  return (u, v, px) => {
    const a = smoothstep(0.52, 0.72, shapes(u, v)) * 0.4;
    const b = 1 - smoothstep(0.004, 0.014, Math.abs(shapes2(u, v) - 0.5));
    const f = fibre(u, v);
    const light = 1 + (f - 0.5) * 0.12;
    mixInto(px, ctx.base, clay, a, light);
    if (b > 0) {
      px.r = lerp(px.r, charcoal[0] * light, b);
      px.g = lerp(px.g, charcoal[1] * light, b);
      px.b = lerp(px.b, charcoal[2] * light, b);
    }
    px.h = 0.5 + (f - 0.5) * 0.6 - b * 0.15;
    px.rough = 1;
  };
}

function water(ctx: GeneratorContext): PixelShader {
  const swell = fbm(ctx.rand, 3, 3, 4, 0.55);
  const ripple = fbm(ctx.rand, 12, 12, 3);
  return (u, v, px) => {
    const s = swell(u, v);
    const r = ripple(u, v);
    shade(px, ctx.base, 1 + (s - 0.5) * 0.1);
    px.h = s * 0.7 + r * 0.3;
    px.rough = 0.04;
  };
}

function shaderFor(kind: TextureKind, ctx: GeneratorContext): PixelShader {
  switch (kind) {
    case "limewash":
      return plaster(ctx, 2, 0.13, 0.03, 0.88);
    case "clay":
      return plaster(ctx, 5, 0.17, 0.04, 0.93);
    case "sage-plaster":
      return plaster(ctx, 3, 0.12, 0.06, 0.86);
    case "travertine":
      return travertine(ctx);
    case "river-stone":
      return riverStone(ctx);
    case "terrazzo":
      return terrazzo(ctx);
    case "basalt":
      return basalt(ctx);
    case "concrete":
      return concrete(ctx);
    case "oak":
      return planks(ctx, { rows: 5, ringDensity: 70, figure: 3, rough: 0.56 });
    case "walnut":
      return planks(ctx, { rows: 5, ringDensity: 84, figure: 3.5, rough: 0.5 });
    case "ash":
      return planks(ctx, { rows: 6, ringDensity: 60, figure: 2.5, rough: 0.6 });
    case "fluted-timber":
      return fluted(ctx);
    case "boucle":
      return boucle(ctx);
    case "linen":
      return linen(ctx);
    case "leather":
      return leather(ctx);
    case "jute":
      return jute(ctx);
    case "wool":
      return wool(ctx);
    case "water":
      return water(ctx);
  }
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

/**
 * Convert a greyscale height buffer (RGBA) into a tangent-space normal map. Wraps at edges.
 * Rows are treated as running bottom-up (texture space), which is how `THREE.DataTexture`
 * uploads them, so green follows the OpenGL (+Y up) convention Three.js expects.
 */
export function heightToNormal(height: Pixels, size: number, strength = 2): Pixels {
  const out = new Uint8ClampedArray(size * size * 4);
  const at = (x: number, y: number) => height[(((y + size) % size) * size + ((x + size) % size)) * 4] / 255;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const len = Math.sqrt(dx * dx + dy * dy + 1);
      const i = (y * size + x) * 4;
      out[i] = (-dx / len) * 127.5 + 127.5;
      out[i + 1] = (-dy / len) * 127.5 + 127.5;
      out[i + 2] = (1 / len) * 127.5 + 127.5;
      out[i + 3] = 255;
    }
  }
  return out;
}

/** Generate tileable albedo, height and roughness maps for a material. */
export function synthesize(kind: TextureKind, options: SynthOptions = {}): SynthMaps {
  const size = options.size ?? 512;
  if (size < 16 || (size & (size - 1)) !== 0) {
    throw new Error(`texture size must be a power of two ≥ 16, got ${size}`);
  }
  const seed = (options.seed ?? 1) ^ hashString(kind);
  const ctx: GeneratorContext = {
    rand: mulberry32(seed),
    base: hexToRgb(options.tint ?? DEFAULT_TINTS[kind]),
    size,
  };
  const shader = shaderFor(kind, ctx);
  const albedo = new Uint8ClampedArray(size * size * 4);
  const height = new Uint8ClampedArray(size * size * 4);
  const roughness = new Uint8ClampedArray(size * size * 4);
  const px: Pixel = { r: 0, g: 0, b: 0, h: 0, rough: 0 };
  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size;
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      shader(u, v, px);
      const i = (y * size + x) * 4;
      albedo[i] = px.r;
      albedo[i + 1] = px.g;
      albedo[i + 2] = px.b;
      albedo[i + 3] = 255;
      const h = clamp01(px.h) * 255;
      height[i] = height[i + 1] = height[i + 2] = h;
      height[i + 3] = 255;
      const r = clamp01(px.rough) * 255;
      roughness[i] = roughness[i + 1] = roughness[i + 2] = r;
      roughness[i + 3] = 255;
    }
  }
  const wantNormals = options.normals || kind === "water";
  return {
    size,
    albedo,
    height,
    roughness,
    normal: wantNormals ? heightToNormal(height, size, options.normalStrength ?? (kind === "water" ? 3 : 2)) : undefined,
  };
}
