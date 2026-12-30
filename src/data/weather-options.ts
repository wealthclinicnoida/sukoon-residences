/**
 * The 3D scenes' weather presentation toggle (Clear / Mist / Rain). Plain data, free
 * of three.js, so the DOM controls can import it without pulling the 3D bundle. The
 * choice is a look, not a forecast: nothing claims to show conditions on the plot.
 */
export type WeatherId = "clear" | "mist" | "rain";

export const WEATHER_OPTIONS: readonly { id: WeatherId; label: string }[] = [
  { id: "clear", label: "Clear" },
  { id: "mist", label: "Mist" },
  { id: "rain", label: "Rain" },
];
