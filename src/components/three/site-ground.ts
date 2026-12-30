/**
 * Ground-dressing rules shared by the /explore Landscape (R3F) and the homepage massing
 * (plain three.js): the terrain grid, where leaf litter collects, and the paved drive
 * ribbon. Free of React so the portal chunk does not pull in the R3F landscape.
 *
 * Heights always come from lib/site-terrain.ts `groundAt` (the contract stays there).
 */
import * as THREE from "three";
import { COURT, DRIVE, groundAt } from "@/lib/site-terrain";
import { valueNoise } from "./terrain-material";

/** The detailed terrain grid around the building (beyond it, valley-context.ts takes over). */
export const SITE_TERRAIN = { x0: -200, x1: 200, z0: -240, z1: 120, step: 1.6 };

/** End of the paved drive, where it bends into the trees toward the road. */
export const DRIVE_END = 66;

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** 1 on the motor court and drive, falling to 0 five metres away. */
export function nearDrive(x: number, z: number): number {
  const dx = Math.max(COURT.x0 - x, 0, x - (COURT.x1 + 0.6));
  const dz = Math.max(COURT.z0 - z, 0, z - (COURT.z1 + 0.6));
  const court = Math.hypot(dx, dz);
  const ddx = Math.max(DRIVE.x0 - x, 0, x - DRIVE.x1);
  const ddz = Math.max(COURT.z1 - z, 0, z - DRIVE_END);
  const drive = Math.hypot(ddx, ddz);
  return 1 - smooth(Math.min(court, drive) / 5);
}

/** Litter under the ridge forest, along the drive, and thinning toward the open garden. */
export function litterAt(x: number, z: number): number {
  const forest = smooth((Math.abs(x) - 26) / 30) * 0.55 + smooth((-z - 40) / 40) * 0.35;
  return Math.min(1, Math.max(nearDrive(x, z), forest * (0.6 + 0.8 * valueNoise(x * 0.06 + 3.3, z * 0.06 - 1.2))));
}

/** The paved drive: a cambered ribbon following the cut from the court up into the trees (metric uv). */
export function buildDriveGeometry(): THREE.BufferGeometry {
  const x0 = DRIVE.x0 + 0.35;
  const x1 = DRIVE.x1 - 0.35;
  const z0 = COURT.z1 + 0.6;
  const nz = Math.ceil((DRIVE_END - z0) / 1.2);
  const g = new THREE.PlaneGeometry(x1 - x0, DRIVE_END - z0, 4, nz);
  g.rotateX(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, (z0 + DRIVE_END) / 2);
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const uv = g.getAttribute("uv") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    // A slight camber to the centre so the rain runs to the kerbs.
    const camber = 0.05 * (1 - Math.abs((x - (x0 + x1) / 2) / ((x1 - x0) / 2)));
    pos.setY(i, groundAt(THREE.MathUtils.clamp(x, DRIVE.x0, DRIVE.x1), z) + 0.05 + camber);
    uv.setXY(i, x, z);
  }
  g.computeVertexNormals();
  return g;
}
