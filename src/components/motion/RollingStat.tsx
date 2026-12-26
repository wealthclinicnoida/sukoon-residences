"use client";

import { useEffect, useRef } from "react";
import { cx } from "@/lib/cx";
import { useEntrance } from "./use-entrance";

/** Prefix, number, suffix: "≈ 70" → ["≈ ", "70", ""]. */
const NUMBER = /^(\D*?)(\d+(?:\.\d+)?)(.*)$/;

interface RollingStatProps {
  /** As authored in the data, e.g. "2", "5", "≈ 70". Non-numeric values render as is. */
  value: string;
  className?: string;
  /** ms. */
  duration?: number;
}

/**
 * Architectural counter. The final value is in the server HTML; on client entry (below
 * the fold only) the figure counts up from zero in en-IN digits. An invisible copy of the
 * final value holds the width (tabular figures), so nothing shifts; screen readers get
 * the final value only.
 */
export function RollingStat({ value, className, duration = 1600 }: RollingStatProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const numRef = useRef<HTMLSpanElement>(null);
  const raf = useRef(0);
  const match = NUMBER.exec(value);

  useEntrance(ref, {
    onArm: () => {
      if (match && numRef.current) numRef.current.textContent = "0";
    },
    onEnter: () => {
      const el = numRef.current;
      if (!match || !el) return;
      const target = Number(match[2]);
      const decimals = match[2].split(".")[1]?.length ?? 0;
      const fmt = new Intl.NumberFormat("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - (1 - t) ** 4;
        el.textContent = t < 1 ? fmt.format(target * eased) : match[2];
        if (t < 1) raf.current = requestAnimationFrame(tick);
      };
      raf.current = requestAnimationFrame(tick);
    },
  });

  useEffect(
    () => () => {
      cancelAnimationFrame(raf.current);
    },
    [],
  );

  if (!match) return <span className={className}>{value}</span>;
  return (
    <span ref={ref} className={cx("inline-grid", className)}>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true" className="invisible col-start-1 row-start-1 whitespace-nowrap tabular-nums">
        {value}
      </span>
      <span aria-hidden="true" className="rolling-stat col-start-1 row-start-1 whitespace-nowrap tabular-nums">
        {match[1]}
        <span ref={numRef}>{match[2]}</span>
        {match[3]}
      </span>
    </span>
  );
}
