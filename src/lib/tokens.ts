/**
 * Design tokens for code that cannot read CSS custom properties
 * (Three.js materials, canvas textures, jsPDF).
 *
 * Keep these values in step with the `@theme` block in `src/app/globals.css`.
 * Deck-sourced values are marked; everything else is a brief-level choice.
 */
export const palette = {
  /** Brand deck ground colour (slide 2). Dark sections, tour and studio chrome. */
  navyDeep: "#071224",
  navyPanel: "#0D1B33",
  navyRaised: "#10203A",
  alabaster: "#F4F1EA",
  travertine: "#E8E2D6",
  /** Brand deck type colour on white slides. Large text and non-text only (3.8:1 on alabaster). */
  taupe: "#807A64",
  /** Deck taupe darkened to pass 4.5:1 on alabaster for small text. */
  taupeText: "#6B6653",
  ink: "#161513",
  inkMuted: "#6E6A61",
  /** Warm muted text on navy (8.4:1). */
  stoneMuted: "#B3AE9F",
  bronze: "#A88B5D",
  /** Bronze darkened for focus rings on light surfaces (4.1:1 on alabaster). */
  bronzeDeep: "#8C7148",
  pine: "#2F3E35",
  /** Brand deck logo gold. Reserved for the crest; never for UI fills. */
  crestGold: "#EDB752",
} as const;

export type PaletteKey = keyof typeof palette;

/** Weighted architectural ease used across Framer Motion and CSS. */
export const easeArchitectural = [0.22, 1, 0.36, 1] as const;

export const motion = {
  /**
   * Hard ceiling for the first-visit preloader (ms from first paint to the page in full view):
   * the parting starts by `preloaderBudgetMs - preloaderExitMs` whatever is still loading.
   */
  preloaderBudgetMs: 4500,
  /** The preloader's parting onto the page (ms). */
  preloaderExitMs: 1050,
  reveal: 1.1,
  curtain: 1.4,
  hover: 0.45,
} as const;

/** Interior lighting temperature range offered in the studio and tours. */
export const kelvinRange = { min: 2400, max: 4000, step: 100, default: 2700 } as const;
