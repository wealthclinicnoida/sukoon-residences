/**
 * Call-to-action styles: sharp 0px corners, 1px borders, wide-tracked caps.
 * Shared by <Link> and <button> so both look identical.
 */
const base =
  "inline-flex h-12 items-center justify-center gap-3 px-6 text-[11px] font-medium uppercase tracking-[0.22em] transition-[background-color,color,border-color] duration-500 ease-architectural select-none";

export const cta = {
  /** Alabaster fill on dark grounds. */
  light: `${base} bg-alabaster text-ink hover:bg-travertine`,
  /** Hairline outline on dark grounds. */
  ghostLight: `${base} border border-alabaster/45 text-alabaster hover:border-alabaster hover:bg-alabaster/10`,
  /** Navy fill on light grounds. */
  dark: `${base} bg-navy-deep text-alabaster hover:bg-navy-raised`,
  /** Hairline outline on light grounds. */
  ghostDark: `${base} border border-ink/30 text-ink hover:border-ink hover:bg-ink/5`,
} as const;

/** Quiet inline link with a hairline that draws on hover. */
export const textLink =
  "group relative inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.22em] after:absolute after:-bottom-1 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-[0.35] after:bg-current after:transition-transform after:duration-500 after:ease-architectural hover:after:scale-x-100";

export const label = "text-label uppercase tracking-label";
