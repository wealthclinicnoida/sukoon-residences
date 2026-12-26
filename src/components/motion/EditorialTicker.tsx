"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { cx } from "@/lib/cx";

export interface TickerItem {
  /** As set on screen. */
  text: string;
  /** Spoken form, when the set form reads badly aloud (e.g. the RES(I)DENCES lockup). */
  spoken?: string;
}

interface EditorialTickerProps {
  items: readonly TickerItem[];
  label: string;
  className?: string;
  /** Seconds for one full pass. */
  duration?: number;
}

/**
 * Ultra-minimal hairline marquee: pure CSS keyframes on transform, slow, paused on hover
 * and while off screen (IntersectionObserver), static under prefers-reduced-motion.
 * Screen readers read the facts once; the repeated copies are aria-hidden.
 */
export function EditorialTicker({ items, label, className, duration = 90 }: EditorialTickerProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) delete el.dataset.paused;
      else el.dataset.paused = "";
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Two halves of two passes each: the track moves by exactly one half, so the loop is seamless on wide screens.
  const pass = (copy: number) =>
    items.map((item, i) => (
      <li key={`${copy}-${i}`} aria-hidden={copy > 0 || undefined} className="flex shrink-0 items-center">
        {copy === 0 && item.spoken ? (
          <>
            <span className="sr-only">{item.spoken}</span>
            <span aria-hidden="true">{item.text}</span>
          </>
        ) : (
          item.text
        )}
        <span aria-hidden="true" className="mx-7 size-1 bg-bronze md:mx-11" />
      </li>
    ));

  return (
    <div
      ref={ref}
      data-tone="navy"
      role="region"
      aria-label={label}
      className={cx("ticker relative overflow-hidden border-y border-hairline-dark bg-navy-deep text-alabaster/80", className)}
      style={{ "--ticker-duration": `${duration}s` } as CSSProperties}
    >
      {/* The edge fade sits on a static layer, so it never travels with the track. */}
      <div className="[mask-image:linear-gradient(90deg,transparent,#000_6%,#000_94%,transparent)]">
        <div className="ticker-track flex w-max">
          <ul className="spec flex shrink-0 items-center py-4 text-[10px] uppercase tracking-[0.3em] md:py-5 md:text-[11px]">
            {pass(0)}
            {pass(1)}
          </ul>
          <ul aria-hidden="true" className="spec flex shrink-0 items-center py-4 text-[10px] uppercase tracking-[0.3em] md:py-5 md:text-[11px]">
            {pass(2)}
            {pass(3)}
          </ul>
        </div>
      </div>
    </div>
  );
}
