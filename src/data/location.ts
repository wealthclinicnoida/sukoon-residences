/**
 * Narendra Nagar setting and connectivity for the schematic corridor map.
 *
 * The site sits on the Narendra Nagar ridge (Tehri Garhwal, Shivalik foothills) above
 * Rishikesh and the Ganga. Exact plot coordinates are not published, so the site marker is
 * schematic and every distance and drive time below is an INDICATIVE ESTIMATE (road, typical
 * traffic) pending plot coordinates. Nothing here is a guaranteed journey time.
 * Map positions are schematic (not to scale) in a 1000 × 700 viewBox; north is up.
 */

export type NodeCategory = "site" | "sacred" | "wellness" | "transit" | "city" | "care";

export interface LocationNode {
  id: string;
  name: string;
  category: NodeCategory;
  /** Indicative road distance from the site, km. */
  distanceKm: number;
  /** Indicative drive time, minutes. */
  driveMinutes: number;
  /** Schematic map position in the 1000 × 700 viewBox. */
  map: { x: number; y: number };
  note?: string;
}

/** Schematic site marker on the northern ridge. Not a plot coordinate. */
export const siteNode: LocationNode = {
  id: "sukoon",
  name: "Sukoon Residences · Narendra Nagar",
  category: "site",
  distanceKm: 0,
  driveMinutes: 0,
  map: { x: 520, y: 150 },
  note: "Schematic position on the Narendra Nagar ridge. Plot coordinates pending.",
};

export const locationNodes: LocationNode[] = [
  { id: "kunjapuri", name: "Kunjapuri Ridge (Sunrise Viewpoint)", category: "sacred", distanceKm: 14, driveMinutes: 35, map: { x: 700, y: 90 } },
  { id: "tapovan", name: "Tapovan Wellness Belt", category: "wellness", distanceKm: 18, driveMinutes: 40, map: { x: 610, y: 360 } },
  { id: "laxman-jhula", name: "Laxman Jhula & Ganga Ghats", category: "sacred", distanceKm: 19, driveMinutes: 45, map: { x: 640, y: 400 } },
  { id: "triveni-ghat", name: "Triveni Ghat (Evening Aarti)", category: "sacred", distanceKm: 16, driveMinutes: 40, map: { x: 500, y: 450 } },
  { id: "aiims", name: "AIIMS Rishikesh", category: "care", distanceKm: 18, driveMinutes: 40, map: { x: 455, y: 500 } },
  { id: "yog-nagari", name: "Yog Nagari Rishikesh Station", category: "transit", distanceKm: 17, driveMinutes: 40, map: { x: 470, y: 425 } },
  { id: "jolly-grant", name: "Jolly Grant Airport, Dehradun", category: "transit", distanceKm: 35, driveMinutes: 60, map: { x: 300, y: 380 } },
  { id: "haridwar", name: "Haridwar Junction", category: "transit", distanceKm: 40, driveMinutes: 75, map: { x: 360, y: 650 } },
  { id: "dehradun", name: "Dehradun City Centre", category: "city", distanceKm: 60, driveMinutes: 100, map: { x: 120, y: 260 } },
];

/** Schematic course of the Ganga: down from the hills (north-east), past Tapovan and Rishikesh, to the plains. */
export const gangaPath: ReadonlyArray<{ x: number; y: number }> = [
  { x: 980, y: 210 },
  { x: 860, y: 260 },
  { x: 750, y: 320 },
  { x: 660, y: 380 },
  { x: 590, y: 420 },
  { x: 530, y: 455 },
  { x: 480, y: 500 },
  { x: 430, y: 570 },
  { x: 380, y: 640 },
  { x: 340, y: 700 },
];

/** Ridge lines for the topographic texture: the Narendra Nagar ridge and the outer Shivalik line. Schematic. */
export const ridgeLines: ReadonlyArray<ReadonlyArray<{ x: number; y: number }>> = [
  [
    { x: 0, y: 70 },
    { x: 200, y: 40 },
    { x: 380, y: 90 },
    { x: 520, y: 120 },
    { x: 700, y: 70 },
    { x: 1000, y: 40 },
  ],
  [
    { x: 0, y: 190 },
    { x: 220, y: 160 },
    { x: 400, y: 200 },
    { x: 560, y: 230 },
    { x: 760, y: 180 },
    { x: 1000, y: 150 },
  ],
];

export const locationNote = {
  placeholder: true,
  note: "Schematic · Indicative estimates pending plot coordinates. Distances and drive times are approximate road estimates from Narendra Nagar, not guaranteed.",
} as const;
