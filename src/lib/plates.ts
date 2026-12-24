/**
 * Deterministic geometry for procedural atmospheric plates and the hero landscape.
 *
 * Only + − × ÷, Math.floor, Math.round and Math.imul are used (no trig, no Math.random),
 * and coordinates are rounded to 0.1, so the server and every browser engine produce
 * byte-identical SVG paths. That keeps server-rendered plates hydration-safe.
 */

export type Rand = () => number;

/** Small seeded PRNG (mulberry32). Integer maths only, so it is exact across engines. */
export function mulberry32(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Round to one decimal place for compact, stable path strings. */
export const r1 = (n: number) => Math.round(n * 10) / 10;

/** Smooth 1D value noise over 0–1 from a seeded lattice. */
function lattice(rand: Rand, cells: number): (t: number) => number {
  const v = Array.from({ length: cells + 1 }, () => rand());
  return (t) => {
    const x = Math.min(Math.max(t, 0), 1) * cells;
    const i = Math.min(Math.floor(x), cells - 1);
    const f = x - i;
    const s = f * f * (3 - 2 * f);
    return v[i] + (v[i + 1] - v[i]) * s;
  };
}

export interface RidgeOptions {
  width: number;
  height: number;
  /** Baseline as a fraction of height (where the ridge sits at its lowest). */
  base: number;
  /** Peak height as a fraction of height above the baseline. */
  amp: number;
  /** Lattice cell counts, coarse to fine. */
  octaves?: number[];
  /** 0 = rolling hills, 1 = sharp ridged peaks. */
  sharpness?: number;
}

export interface Ridge {
  /** Closed silhouette path down to the bottom edge. */
  path: string;
  /** Silhouette height (y, top-down) at a given x. */
  yAt: (x: number) => number;
}

export function ridge(seed: number, o: RidgeOptions): Ridge {
  const rand = mulberry32(seed);
  const layers = (o.octaves ?? [3, 7, 16, 37]).map((c) => lattice(rand, c));
  const sharp = o.sharpness ?? 0.55;
  const height01 = (t: number) => {
    let sum = 0;
    let norm = 0;
    let w = 1;
    for (const layer of layers) {
      sum += layer(t) * w;
      norm += w;
      w *= 0.5;
    }
    const n = sum / norm;
    const ridged = 1 - Math.abs(2 * n - 1);
    return n * (1 - sharp) + ridged * sharp;
  };
  const yAt = (x: number) => o.base * o.height - height01(x / o.width) * o.amp * o.height;
  const steps = 140;
  let d = `M0,${o.height}`;
  for (let i = 0; i <= steps; i++) {
    const x = (o.width * i) / steps;
    d += `L${r1(x)},${r1(yAt(x))}`;
  }
  return { path: `${d}L${o.width},${o.height}Z`, yAt };
}

/** A stand of conifers (deodar, pine) rooted on a ridge line. */
export function conifers(seed: number, on: Ridge, o: { from: number; to: number; count: number; minH: number; maxH: number }): string {
  const rand = mulberry32(seed);
  let d = "";
  for (let i = 0; i < o.count; i++) {
    const x = o.from + (o.to - o.from) * rand();
    const h = o.minH + (o.maxH - o.minH) * rand() * (0.6 + 0.4 * rand());
    const w = h * (0.26 + 0.12 * rand());
    const y = on.yAt(x) + h * 0.08;
    const shoulder = y - h * 0.42;
    d += `M${r1(x - w / 2)},${r1(y)}L${r1(x - w * 0.3)},${r1(shoulder)}L${r1(x - w * 0.18)},${r1(shoulder)}L${r1(x)},${r1(y - h)}L${r1(x + w * 0.18)},${r1(shoulder)}L${r1(x + w * 0.3)},${r1(shoulder)}L${r1(x + w / 2)},${r1(y)}Z`;
  }
  return d;
}

/** Vertical trunks for a forest plate, thinner and paler with distance. */
export function trunks(seed: number, o: { width: number; top: number; bottom: number; count: number; minW: number; maxW: number }): string {
  const rand = mulberry32(seed);
  let d = "";
  for (let i = 0; i < o.count; i++) {
    const x = o.width * rand();
    const w = o.minW + (o.maxW - o.minW) * rand();
    const top = o.top + (o.bottom - o.top) * 0.15 * rand();
    d += `M${r1(x)},${r1(top)}h${r1(w)}V${r1(o.bottom)}h${r1(-w)}Z`;
  }
  return d;
}

/** Evenly spaced points for stars, mist motes and similar scatter. */
export function scatter(seed: number, count: number, box: { x: number; y: number; w: number; h: number }): { x: number; y: number; s: number }[] {
  const rand = mulberry32(seed);
  return Array.from({ length: count }, () => ({ x: r1(box.x + box.w * rand()), y: r1(box.y + box.h * rand()), s: r1(0.6 + rand() * 1.4) }));
}
