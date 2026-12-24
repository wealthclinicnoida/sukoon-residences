import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/**
 * The pause: a pair of hairline brackets. A motion device only (never a spelling).
 * Inside a <Reveal>, the brackets open outward as the block comes into view.
 */
export function PauseBrackets({ children, className, gap = "1.25em" }: { children?: ReactNode; className?: string; gap?: string }) {
  return (
    <span className={cx("pause-brackets inline-flex items-stretch", className)}>
      <svg className="pause-bracket pause-bracket-l h-[1.6em] w-[0.42em] shrink-0" viewBox="0 0 12 48" preserveAspectRatio="none" aria-hidden="true">
        <path d="M11 1 Q1 24 11 47" />
      </svg>
      {children ? <span className="flex items-center px-[0.6em]">{children}</span> : <span style={{ width: gap }} />}
      <svg className="pause-bracket pause-bracket-r h-[1.6em] w-[0.42em] shrink-0" viewBox="0 0 12 48" preserveAspectRatio="none" aria-hidden="true">
        <path d="M1 1 Q11 24 1 47" />
      </svg>
    </span>
  );
}

/** Hairline section divider with the pause brackets at its centre. */
export function PauseDivider({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cx("flex items-center gap-6 text-bronze", className)}>
      <span className="h-px flex-1 bg-current opacity-40" />
      <PauseBrackets className="text-[1.1rem]" />
      <span className="h-px flex-1 bg-current opacity-40" />
    </div>
  );
}
