"use client";

import { motion, useScroll, useTransform } from "framer-motion";
import { useRef, type ReactNode } from "react";
import { CurtainImage } from "@/components/motion/CurtainImage";
import { useMediaQuery, usePrefersReducedMotion } from "@/lib/hooks";

interface ManifestoDiptychProps {
  /** Server-rendered fill plates. */
  primary: ReactNode;
  secondary: ReactNode;
  primaryCaption: ReactNode;
  secondaryCaption: ReactNode;
}

/**
 * The manifesto's photo diptych: a tall 4:5 primary frame and a smaller secondary frame
 * that overlaps its lower edge. Both open with curtain wipes; the secondary frame rides
 * faster than the primary as the band passes (desktop, motion allowed; transform only),
 * so the two photographs separate in depth. The scroll ref is always mounted, so the
 * progress stays in step with Lenis.
 */
export function ManifestoDiptych({ primary, secondary, primaryCaption, secondaryCaption }: ManifestoDiptychProps) {
  const ref = useRef<HTMLDivElement>(null);
  const desktop = useMediaQuery("(min-width: 1024px)");
  const reduced = usePrefersReducedMotion();
  const drift = desktop && !reduced;
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const primaryY = useTransform(scrollYProgress, [0, 1], [40, -40]);
  const secondaryY = useTransform(scrollYProgress, [0, 1], [150, -130]);

  return (
    <div ref={ref} className="relative pb-[30%] lg:pb-[44%]">
      <motion.figure className="ml-auto flex w-[86%] flex-col lg:w-[84%]" style={drift ? { y: primaryY } : undefined}>
        {/* Caption sits above the frame: the secondary plate overlaps the frame's lower edge. */}
        <figcaption className="spec mb-3 flex justify-between gap-4 text-[10px] text-taupe-text">{primaryCaption}</figcaption>
        <CurtainImage className="aspect-[4/5]" parallax={6} delay={80}>
          {primary}
        </CurtainImage>
      </motion.figure>
      <motion.figure className="absolute bottom-0 left-0 z-10 w-[60%] lg:w-[56%]" style={drift ? { y: secondaryY } : undefined}>
        <div className="border-[10px] border-alabaster bg-alabaster md:border-[14px]">
          <CurtainImage className="aspect-[4/3]" parallax={10} delay={260}>
            {secondary}
          </CurtainImage>
        </div>
        <figcaption className="spec mt-1 px-[10px] text-[10px] text-taupe-text md:px-[14px]">{secondaryCaption}</figcaption>
      </motion.figure>
    </div>
  );
}
