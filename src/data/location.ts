/**
 * Rishikesh setting and connectivity for the schematic corridor map.
 *
 * Distances and drive times are APPROXIMATE PLACEHOLDERS measured from an assumed
 * site near the Tapovan / Shivpuri road. Replace them once the plot coordinates are
 * confirmed. Map positions are schematic (not to scale) in a 1000 × 700 viewBox.
 */

export type NodeCategory = "site" | "sacred" | "wellness" | "transit" | "city" | "care";

export interface LocationNode {
  id: string;
  name: string;
  category: NodeCategory;
  /** Approximate road distance from the site, km. */
  distanceKm: number;
  /** Approximate drive time, minutes. */
  driveMinutes: number;
  /** Schematic map position in the 1000 × 700 viewBox. */
  map: { x: number; y: number };
  note?: string;
}

/** Assumed site, pending exact plot coordinates. */
export const siteNode: LocationNode = {
  id: "sukoon",
  name: "Sukoon Residences",
  category: "site",
  distanceKm: 0,
  driveMinutes: 0,
  map: { x: 598, y: 300 },
  note: "Indicative position only.",
};

export const locationNodes: LocationNode[] = [
  { id: "tapovan", name: "Tapovan Wellness Belt", category: "wellness", distanceKm: 3, driveMinutes: 10, map: { x: 556, y: 330 } },
  { id: "laxman-jhula", name: "Laxman Jhula & Ganga Ghats", category: "sacred", distanceKm: 5, driveMinutes: 15, map: { x: 520, y: 372 } },
  { id: "triveni-ghat", name: "Triveni Ghat (Evening Aarti)", category: "sacred", distanceKm: 8, driveMinutes: 22, map: { x: 470, y: 430 } },
  { id: "shivpuri", name: "Shivpuri River Corridor", category: "wellness", distanceKm: 16, driveMinutes: 30, map: { x: 760, y: 190 } },
  { id: "aiims", name: "AIIMS Rishikesh", category: "care", distanceKm: 9, driveMinutes: 25, map: { x: 430, y: 470 } },
  { id: "yog-nagari", name: "Yog Nagari Rishikesh Station", category: "transit", distanceKm: 9, driveMinutes: 25, map: { x: 445, y: 410 } },
  { id: "jolly-grant", name: "Jolly Grant Airport, Dehradun", category: "transit", distanceKm: 24, driveMinutes: 40, map: { x: 300, y: 300 } },
  { id: "haridwar", name: "Haridwar Junction", category: "transit", distanceKm: 28, driveMinutes: 50, map: { x: 330, y: 600 } },
  { id: "dehradun", name: "Dehradun City Centre", category: "city", distanceKm: 48, driveMinutes: 80, map: { x: 130, y: 170 } },
];

/** Schematic course of the Ganga through the map, upstream (north-east) to downstream (south-west). */
export const gangaPath: ReadonlyArray<{ x: number; y: number }> = [
  { x: 980, y: 90 },
  { x: 860, y: 140 },
  { x: 760, y: 205 },
  { x: 660, y: 270 },
  { x: 590, y: 330 },
  { x: 520, y: 385 },
  { x: 470, y: 440 },
  { x: 410, y: 520 },
  { x: 340, y: 610 },
  { x: 280, y: 700 },
];

/** Shivalik ridge lines for the topographic texture. Schematic. */
export const ridgeLines: ReadonlyArray<ReadonlyArray<{ x: number; y: number }>> = [
  [
    { x: 0, y: 120 },
    { x: 180, y: 80 },
    { x: 360, y: 110 },
    { x: 520, y: 60 },
    { x: 700, y: 90 },
    { x: 1000, y: 30 },
  ],
  [
    { x: 0, y: 220 },
    { x: 200, y: 190 },
    { x: 380, y: 230 },
    { x: 560, y: 170 },
    { x: 720, y: 150 },
    { x: 1000, y: 120 },
  ],
];

export const locationNote = {
  placeholder: true,
  note: "Approximate placeholder distances and drive times from an assumed site. Confirm against final plot coordinates.",
} as const;
