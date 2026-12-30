/**
 * Cached geometry with METRIC UVs: one UV unit is one metre on every face, so a
 * preset material's single texture repeat (1 / tileSizeM) is right on any mesh size.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const cache = new Map<string, THREE.BufferGeometry>();
const k = (n: number) => Math.round(n * 1000) / 1000;

export function cachedGeometry<T extends THREE.BufferGeometry>(key: string, create: () => T): T {
  const existing = cache.get(key);
  if (existing) return existing as T;
  const geometry = create();
  cache.set(key, geometry);
  return geometry;
}

/** Box of w × h × d metres. Face order in BoxGeometry: +x, −x, +y, −y, +z, −z (4 vertices each). */
export function metricBox(w: number, h: number, d: number): THREE.BoxGeometry {
  return cachedGeometry(`box|${k(w)}|${k(h)}|${k(d)}`, () => {
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.getAttribute("uv") as THREE.BufferAttribute;
    const spans: [number, number][] = [
      [d, h],
      [d, h],
      [w, d],
      [w, d],
      [w, h],
      [w, h],
    ];
    for (let face = 0; face < 6; face++) {
      const [su, sv] = spans[face];
      for (let v = 0; v < 4; v++) {
        const i = face * 4 + v;
        uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
      }
    }
    uv.needsUpdate = true;
    return g;
  });
}

/**
 * Box of w × h × d metres with edges rounded to radius `r` (cushions, mattresses,
 * upholstery). Same face order and metric UVs as metricBox, so presets tile alike.
 */
export function metricRoundedBox(w: number, h: number, d: number, r: number, segments = 3): THREE.BufferGeometry {
  return cachedGeometry(`rbox|${k(w)}|${k(h)}|${k(d)}|${k(r)}|${segments}`, () => {
    const g = new RoundedBoxGeometry(w, h, d, segments, r);
    const uv = g.getAttribute("uv") as THREE.BufferAttribute;
    const perFace = uv.count / 6;
    const spans: [number, number][] = [
      [d, h],
      [d, h],
      [w, d],
      [w, d],
      [w, h],
      [w, h],
    ];
    for (let i = 0; i < uv.count; i++) {
      const [su, sv] = spans[Math.min(5, Math.floor(i / perFace))];
      uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
    }
    uv.needsUpdate = true;
    return g;
  });
}

/** Plane of w × h metres in its local XY plane. */
export function metricPlane(w: number, h: number): THREE.PlaneGeometry {
  return cachedGeometry(`plane|${k(w)}|${k(h)}`, () => {
    const g = new THREE.PlaneGeometry(w, h);
    const uv = g.getAttribute("uv") as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
    uv.needsUpdate = true;
    return g;
  });
}

export function cylinder(rTop: number, rBottom: number, h: number, segments = 20): THREE.CylinderGeometry {
  return cachedGeometry(`cyl|${k(rTop)}|${k(rBottom)}|${k(h)}|${segments}`, () => new THREE.CylinderGeometry(rTop, rBottom, h, segments));
}

export function disposeGeometries(): void {
  for (const g of cache.values()) g.dispose();
  cache.clear();
}
