"use client";

import { motion, useScroll, useTransform } from "framer-motion";
import { useRef, type ReactNode } from "react";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { cx } from "@/lib/cx";

interface ParallaxPlateProps {
  /** A `fill` ArchitecturalPlate (server-rendered). */
  children: ReactNode;
  className?: string;
  /** Scale at the start and end of the travel. */
  scale?: readonly [number, number];
  /** Vertical drift of the plate layer, as % of the layer, at the start and end. */
  drift?: readonly [number, number];
  /** Scroll progress (0 entering, 1 leaving) at which the scale settles. */
  settleAt?: number;
}

/**
 * Full-bleed band backdrop that drifts slower than the page and settles its zoom as the
 * band passes. The plate layer is over-scanned 8% top and bottom, so the drift never
 * shows an edge. Transform only; nothing moves under prefers-reduced-motion.
 */
export function ParallaxPlate({ children, className, scale = [1.14, 1], drift = [-5, 5], settleAt = 1 }: ParallaxPlateProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const s = useTransform(scrollYProgress, [0, settleAt], [scale[0], scale[1]]);
  const y = useTransform(scrollYProgress, [0, 1], [`${drift[0]}%`, `${drift[1]}%`]);

  return (
    <div ref={ref} className={cx("absolute inset-0 overflow-hidden", className)}>
      <motion.div className="absolute inset-x-0 -top-[8%] -bottom-[8%]" style={reduced ? undefined : { scale: s, y }}>
        {children}
      </motion.div>
    </div>
  );
}
