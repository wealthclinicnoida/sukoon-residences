/**
 * Shared spatial conventions for plans, the 3D building, cutaways and 360° tours.
 *
 * PLAN SPACE (metres): origin at the north-west corner of a plan.
 *   +x runs east, +y runs south (screen-down, as SVG draws it).
 *
 * WORLD SPACE (Three.js, metres): +x east, +y up, +z south. North is −z.
 *   A plan point (x, y) at height h maps to world (x, h, y) plus the plan's origin offset.
 *
 * BEARINGS / YAW (degrees): 0 = north, 90 = east, clockwise seen from above.
 * PITCH (degrees): 0 = horizon, +90 = straight up.
 */

/** World-space point. */
export type Vec3 = readonly [number, number, number];

/** Axis-aligned rectangle on a plan, in metres. */
export interface PlanRect {
  x: number;
  y: number;
  /** Extent along +x (east). */
  w: number;
  /** Extent along +y (south). */
  d: number;
}

/** A point on a plan. */
export interface PlanPoint {
  x: number;
  y: number;
}

/** A point inside a room: plan position plus height above the finished floor. */
export interface PlanPoint3 extends PlanPoint {
  h: number;
}

export interface ViewAngles {
  yaw: number;
  pitch: number;
  /** Vertical field of view, degrees. */
  fov: number;
}

export interface CameraShot {
  position: Vec3;
  target: Vec3;
}

/** Marks a value as demo data awaiting client confirmation. Surfaced in the asset guide. */
export interface PlaceholderNote {
  placeholder: true;
  note: string;
}

export const rectArea = (r: PlanRect) => r.w * r.d;
export const rectCentre = (r: PlanRect): PlanPoint => ({ x: r.x + r.w / 2, y: r.y + r.d / 2 });

/** Bearing from one plan point to another (0 = north, clockwise). */
export function bearingBetween(from: PlanPoint, to: PlanPoint): number {
  const deg = (Math.atan2(to.x - from.x, -(to.y - from.y)) * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}

/** Yaw and pitch from an eye point to a target inside the same room. */
export function anglesBetween(eye: PlanPoint3, target: PlanPoint3): { yaw: number; pitch: number; distance: number } {
  const dx = target.x - eye.x;
  const dy = target.y - eye.y;
  const dh = target.h - eye.h;
  const flat = Math.hypot(dx, dy);
  return {
    yaw: bearingBetween(eye, target),
    pitch: (Math.atan2(dh, flat) * 180) / Math.PI,
    distance: Math.hypot(flat, dh),
  };
}
