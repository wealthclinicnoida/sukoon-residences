"use client";

import { motion, useScroll, useTransform } from "framer-motion";
import { useRef, type CSSProperties, type ReactNode } from "react";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { cx } from "@/lib/cx";
import { useEntrance } from "./use-entrance";

interface CurtainImageProps {
  /** A `fill` ArchitecturalPlate (server-rendered). */
  children: ReactNode;
  /** Sizing for the frame, e.g. "aspect-[4/5]". */
  className?: string;
  /** ms. */
  delay?: number;
  /** Continuous scroll parallax, as % of the frame height each way (0 = none). */
  parallax?: number;
}

/**
 * A photograph frame that opens with a bottom-up clip-path wipe while the image settles
 * from 1.16 to 1.0, once in view. With `parallax`, the image also drifts slower than the
 * page; the drift layer is over-scanned so its edges never show. The scroll ref is always
 * attached (never conditional), so useScroll stays in step with Lenis.
 */
export function CurtainImage({ children, className, delay = 0, parallax = 0 }: CurtainImageProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEntrance(ref);
  const reduced = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  // The layer is (1 + 2p) frames tall; ±p of the frame is ±p / (1 + 2p) of the layer.
  const travel = parallax / (1 + (2 * parallax) / 100);
  const y = useTransform(scrollYProgress, [0, 1], [`${-travel}%`, `${travel}%`]);
  const drift = parallax > 0 && !reduced;

  return (
    <div ref={ref} className={cx("curtain relative overflow-hidden", className)} style={delay ? ({ "--curtain-delay": `${delay}ms` } as CSSProperties) : undefined}>
      <motion.div className="absolute inset-x-0" style={{ top: `${-parallax}%`, bottom: `${-parallax}%`, ...(drift ? { y } : null) }}>
        <div className="curtain-inner absolute inset-0">{children}</div>
      </motion.div>
    </div>
  );
}
