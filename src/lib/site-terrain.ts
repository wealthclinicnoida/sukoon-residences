/**
 * Schematic site terrain shared by the /explore landscape and the homepage massing and
 * section: a ridge that rises gently behind the building (south, uphill, where the B2
 * plinth is buried) and drops hard in front of it (north) into a deep valley, with a
 * motor court cut into the east flank at B2 level for the arrival.
 *
 * World metres: building centred on the origin, +x east, +z south, y = 0 at the B2 slab.
 * Indicative only: real contours await the plot survey. Free of three.js on purpose.
 */

/** Valley floor below the B2 slab, metres (schematic, not surveyed). */
export const VALLEY_FLOOR = -72;
/** Half the building plate (34.4 × 26.0 m). */
export const SITE_HX = 17.2;
export const SITE_HZ = 13;
/** Ground at the building's uphill (south) and valley (north) faces. */
export const UPHILL_Y = 8.2;
export const VALLEY_FACE_Y = -1.2;
/** Motor court on the east flank at B2 level, and the drive cut up the slope behind it. */
export const COURT = { x0: SITE_HX, x1: 33, z0: -9, z1: 5 } as const;
export const DRIVE = { x0: 24, x1: 31 } as const;

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** Schematic ground height (metres) at a world position. */
export function groundAt(x: number, z: number): number {
  let y: number;
  if (z >= SITE_HZ) {
    y = UPHILL_Y + (z - SITE_HZ) * 0.2;
  } else if (z >= -SITE_HZ) {
    y = VALLEY_FACE_Y + (UPHILL_Y - VALLEY_FACE_Y) * smooth((z + SITE_HZ) / (2 * SITE_HZ));
  } else {
    // The drop: steep under the cantilevered terrace, easing into the valley floor.
    const d = -SITE_HZ - z;
    y = VALLEY_FACE_Y + (VALLEY_FLOOR + 2 - VALLEY_FACE_Y) * (1 - Math.exp(-d / 42));
  }
  // Spurs and gullies away from the building, so the ridge reads as a ridge.
  const away = smooth((Math.abs(x) - 30) / 70);
  y += away * (Math.sin(x * 0.05 + z * 0.018) * 5 + Math.sin(x * 0.013 - z * 0.03) * 7) * (z < -SITE_HZ ? 1.4 : 0.8);
  // The ridge falls away on every side but the uphill crest behind the building.
  const edge = Math.max(smooth((Math.abs(x) - 120) / 80), smooth((z - 70) / 50));
  y += (VALLEY_FLOOR + 6 - y) * edge;
  // Motor court and the drive cut up the slope to the road.
  if (x >= COURT.x0 - 0.5 && x <= COURT.x1 && z >= COURT.z0 && z <= COURT.z1) return 0;
  if (x >= DRIVE.x0 && x <= DRIVE.x1 && z > COURT.z1) return Math.min(y, (z - COURT.z1) * 0.3);
  return y;
}
