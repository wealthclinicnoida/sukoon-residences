import type { ExploreState } from "@/lib/routes";

/** In-app navigation for /explore (pushState, with the veil when the scene changes). */
export type Go = (next: ExploreState) => void;

/** Navy chrome: 0px corners, 1px hairlines. */
export const panel = "border border-hairline-dark bg-navy-panel/92 backdrop-blur-md";

export const eyebrow = "spec text-[10px] uppercase tracking-[0.24em] text-stone-muted";

/** Toggle chip; pair with aria-pressed. */
export const chip =
  "spec inline-flex h-8 items-center justify-center border px-3 text-[10px] uppercase tracking-[0.16em] transition-colors duration-300 border-hairline-dark text-alabaster/85 hover:border-alabaster/45 hover:text-alabaster aria-pressed:border-bronze aria-pressed:bg-bronze/15 aria-pressed:text-alabaster";

export const iconButton =
  "inline-flex size-9 shrink-0 items-center justify-center border border-hairline-dark bg-navy-deep/40 text-alabaster/90 transition-colors duration-300 hover:border-alabaster/50 hover:text-alabaster";

export const quietLink = "spec inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-alabaster/80 transition-colors hover:text-alabaster";
