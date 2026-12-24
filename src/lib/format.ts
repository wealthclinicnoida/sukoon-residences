/**
 * Formatting for specs and money. All output is meant to be set in the mono face.
 * INR uses Indian digit grouping (en-IN): ₹1,25,00,000.
 */

const SQM_PER_SQFT = 0.09290304;
const SQFT_PER_SQM = 1 / SQM_PER_SQFT;
const LAKH = 1_00_000;
const CRORE = 1_00_00_000;

const inrFull = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const groupEnIn = (n: number, digits = 0) =>
  new Intl.NumberFormat("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);

export type AreaUnit = "sqft" | "sqm";

export const sqftToSqm = (sqft: number) => sqft * SQM_PER_SQFT;
export const sqmToSqft = (sqm: number) => sqm * SQFT_PER_SQM;

/** ₹1,25,00,000 */
export function formatInr(amount: number): string {
  return `₹${inrFull.format(Math.round(amount))}`;
}

/** ₹2.45 Cr */
export function formatCrore(amount: number, digits = 2): string {
  return `₹${groupEnIn(amount / CRORE, digits)} Cr`;
}

/** ₹18.5 L */
export function formatLakh(amount: number, digits = 1): string {
  return `₹${groupEnIn(amount / LAKH, digits)} L`;
}

/** Crore at or above ₹1 Cr, Lakh below. Signed amounts keep their sign (upgrade deltas). */
export function formatIndicative(amount: number): string {
  const sign = amount < 0 ? "−" : "";
  const abs = Math.abs(amount);
  if (abs === 0) return "₹0";
  return sign + (abs >= CRORE ? formatCrore(abs) : formatLakh(abs, abs < 10 * LAKH ? 2 : 1));
}

/** Signed delta for upgrade estimates: +₹4.20 L, −₹1.10 L, ±₹0. */
export function formatDelta(amount: number): string {
  if (Math.round(amount) === 0) return "±₹0";
  return (amount > 0 ? "+" : "") + formatIndicative(amount);
}

/** 1,447 sq.ft. or 134.4 sq.m. */
export function formatArea(sqft: number, unit: AreaUnit = "sqft"): string {
  return unit === "sqft" ? `${groupEnIn(Math.round(sqft))} sq.ft.` : `${groupEnIn(sqftToSqm(sqft), 1)} sq.m.`;
}

/** 4.2 × 4.8 m */
export function formatDimensions(widthM: number, depthM: number): string {
  return `${widthM.toFixed(1)} × ${depthM.toFixed(1)} m`;
}

export function formatMetres(m: number, digits = 1): string {
  return `${m.toFixed(digits)} m`;
}

/** 2700K */
export function formatKelvin(k: number): string {
  return `${Math.round(k)}K`;
}

const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;

/** Normalise any angle to [0, 360). */
export const normaliseDeg = (deg: number) => ((deg % 360) + 360) % 360;

/** NE 045° */
export function formatBearing(deg: number): string {
  const d = normaliseDeg(deg);
  return `${COMPASS[Math.round(d / 45) % 8]} ${String(Math.round(d)).padStart(3, "0")}°`;
}

export function compassPoint(deg: number): (typeof COMPASS)[number] {
  return COMPASS[Math.round(normaliseDeg(deg) / 45) % 8];
}

/** Level 04, L04 style indices. */
export function formatLevel(level: number): string {
  return String(level).padStart(2, "0");
}

/** 30 min, 1 h 15 min */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}
