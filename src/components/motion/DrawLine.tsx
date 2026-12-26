"use client";

import { useRef, type CSSProperties } from "react";
import { cx } from "@/lib/cx";
import { useEntrance } from "./use-entrance";

interface DrawLineProps {
  /** "x" draws left to right, "y" top to bottom. */
  axis?: "x" | "y";
  className?: string;
  /** ms. */
  delay?: number;
}

/**
 * Architectural 1px hairline that draws itself (scaleX / scaleY 0 → 1) on scroll entry.
 * Colour comes from currentColor; size and position from className.
 */
export function DrawLine({ axis = "x", className, delay = 0 }: DrawLineProps) {
  const ref = useRef<HTMLSpanElement>(null);
  useEntrance(ref);
  return (
    <span
      ref={ref}
      aria-hidden="true"
      data-axis={axis}
      className={cx("draw-line pointer-events-none block bg-current", axis === "x" ? "h-px w-full origin-left" : "h-full w-px origin-top", className)}
      style={delay ? ({ "--draw-delay": `${delay}ms` } as CSSProperties) : undefined}
    />
  );
}
