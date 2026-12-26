"use client";

import { motion, useMotionValue, useSpring } from "framer-motion";
import type { PointerEvent, ReactNode } from "react";
import { useFinePointer, usePrefersReducedMotion } from "@/lib/hooks";
import { cx } from "@/lib/cx";

interface MagneticProps {
  children: ReactNode;
  className?: string;
  /** Share of the pointer's offset from centre that the element follows. */
  strength?: number;
  /** Maximum pull, px. */
  max?: number;
}

const SPRING = { stiffness: 240, damping: 20, mass: 0.5 };
const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v));

/**
 * A quiet magnetic pull toward a desktop mouse (at most `max` px), springing home on
 * leave. Inert on touch and pen, and under prefers-reduced-motion: the wrapper is then a
 * plain inline-flex span.
 */
export function Magnetic({ children, className, strength = 0.24, max = 7 }: MagneticProps) {
  const fine = useFinePointer();
  const reduced = usePrefersReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, SPRING);
  const sy = useSpring(y, SPRING);
  const enabled = fine && !reduced;

  const onMove = (e: PointerEvent<HTMLSpanElement>) => {
    if (!enabled || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    x.set(clamp((e.clientX - (r.left + r.width / 2)) * strength, max));
    y.set(clamp((e.clientY - (r.top + r.height / 2)) * strength, max));
  };
  const onLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.span className={cx("inline-flex", className)} onPointerMove={onMove} onPointerLeave={onLeave} style={enabled ? { x: sx, y: sy } : undefined}>
      {children}
    </motion.span>
  );
}
