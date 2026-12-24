"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useRef, type ReactNode } from "react";

interface ViewApertureProps {
  /** The photograph (server-rendered ArchitecturalPlate). */
  children: ReactNode;
  /** Title block shown while the aperture is still a small window. */
  title: ReactNode;
  /** Caption shown once the view has opened to full bleed. */
  caption: ReactNode;
}

/**
 * The view, opened by scrolling: a pinned frame whose clip-path widens from a narrow
 * window to full bleed as the visitor scrolls through a tall track, while the photograph
 * settles from a slight zoom. Scroll progress comes from Framer Motion's useScroll on the
 * track (the ref is always attached, never conditional), so it follows Lenis's smooth
 * scroll of the window.
 *
 * Reduced motion: no pinning (the motion-reduce: classes collapse the track) and no
 * scroll-linked styles; the view is shown open, with the title and caption in place.
 */
export function ViewAperture({ children, title, caption }: ViewApertureProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: trackRef, offset: ["start start", "end end"] });
  const clipPath = useTransform(scrollYProgress, [0, 0.72], ["inset(30% 30% 18% 30%)", "inset(0% 0% 0% 0%)"]);
  const scale = useTransform(scrollYProgress, [0, 1], [1.22, 1]);
  const titleOpacity = useTransform(scrollYProgress, [0, 0.3], [1, 0]);
  const titleY = useTransform(scrollYProgress, [0, 0.3], ["0%", "-12%"]);
  const captionOpacity = useTransform(scrollYProgress, [0.62, 0.86], [0, 1]);

  return (
    <div ref={trackRef} className="relative h-[240svh] motion-reduce:h-auto">
      <div className="sticky top-0 h-svh overflow-hidden motion-reduce:relative motion-reduce:h-[85svh]">
        <motion.div className="absolute inset-0" style={reduce ? undefined : { clipPath }}>
          <motion.div className="absolute inset-0" style={reduce ? undefined : { scale }}>
            {children}
          </motion.div>
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-navy-deep/85 to-transparent" />
          <motion.div className="absolute inset-x-0 bottom-0" style={reduce ? undefined : { opacity: captionOpacity }}>
            {caption}
          </motion.div>
        </motion.div>
        <motion.div className="pointer-events-none absolute inset-x-0 top-0 motion-reduce:hidden" style={reduce ? undefined : { opacity: titleOpacity, y: titleY }}>
          {title}
        </motion.div>
      </div>
    </div>
  );
}
