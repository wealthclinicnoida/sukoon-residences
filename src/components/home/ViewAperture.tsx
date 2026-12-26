"use client";

import { motion, useScroll, useTransform, type MotionValue } from "framer-motion";
import { useRef, type ReactNode } from "react";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { cx } from "@/lib/cx";

interface ViewApertureProps {
  /** The photograph (server-rendered ArchitecturalPlate). */
  children: ReactNode;
  /** Title block shown while the aperture is still a small window. */
  title: ReactNode;
  /** Caption shown once the view has opened to full bleed. */
  caption: ReactNode;
  /** Survey-style labels at the window's corners: top-left, top-right, bottom-left, bottom-right. */
  corners?: readonly [string, string, string, string];
}

/** The window's starting inset, as % of the frame: top, right, bottom, left. */
const INSET = { top: 30, side: 30, bottom: 18 } as const;
/** Scroll progress at which the window reaches full bleed. */
const OPEN = 0.72;

/**
 * The view, opened by scrolling: a pinned frame whose clip-path widens from a narrow
 * window to full bleed as the visitor scrolls through a tall track, while the photograph
 * settles from a slight zoom and pans gently from left to right. Crosshair corners and
 * survey labels ride the window's edges outward and dissolve as it opens. Scroll progress
 * comes from Framer Motion's useScroll on the track (the ref is always attached, never
 * conditional), so it follows Lenis's smooth scroll of the window.
 *
 * Reduced motion: no pinning (the motion-reduce: classes collapse the track) and no
 * scroll-linked styles; the view is shown open, with the caption in place.
 */
export function ViewAperture({ children, title, caption, corners }: ViewApertureProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  // Hydration-safe (false on the server and first client render); the motion-reduce: classes cover that first paint.
  const reduce = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({ target: trackRef, offset: ["start start", "end end"] });
  const clipPath = useTransform(scrollYProgress, [0, OPEN], [`inset(${INSET.top}% ${INSET.side}% ${INSET.bottom}% ${INSET.side}%)`, "inset(0% 0% 0% 0%)"]);
  const scale = useTransform(scrollYProgress, [0, 1], [1.22, 1]);
  const panX = useTransform(scrollYProgress, [0, 1], ["-3%", "3%"]);
  const titleOpacity = useTransform(scrollYProgress, [0, 0.3], [1, 0]);
  const titleY = useTransform(scrollYProgress, [0, 0.3], ["0%", "-12%"]);
  const captionOpacity = useTransform(scrollYProgress, [0.62, 0.86], [0, 1]);
  const cornerOpacity = useTransform(scrollYProgress, [0, 0.14, 0.46], [1, 1, 0]);

  return (
    <div ref={trackRef} className="relative h-[240svh] motion-reduce:h-auto">
      <div className="sticky top-0 h-svh overflow-hidden motion-reduce:relative motion-reduce:h-[85svh]">
        <motion.div className="absolute inset-0" style={reduce ? undefined : { clipPath }}>
          {/* Over-scanned 4% each side so the pan never shows an edge. */}
          <motion.div className="absolute inset-y-0 -inset-x-[4%]" style={reduce ? undefined : { scale, x: panX }}>
            {children}
          </motion.div>
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-navy-deep/85 to-transparent" />
          <motion.div className="absolute inset-x-0 bottom-0" style={reduce ? undefined : { opacity: captionOpacity }}>
            {caption}
          </motion.div>
        </motion.div>

        {corners && !reduce && (
          <motion.div aria-hidden="true" className="pointer-events-none absolute inset-0 motion-reduce:hidden" style={{ opacity: cornerOpacity }}>
            <Corner progress={scrollYProgress} at="tl" label={corners[0]} />
            <Corner progress={scrollYProgress} at="tr" label={corners[1]} />
            <Corner progress={scrollYProgress} at="bl" label={corners[2]} />
            <Corner progress={scrollYProgress} at="br" label={corners[3]} />
          </motion.div>
        )}

        <motion.div className="pointer-events-none absolute inset-x-0 top-0 motion-reduce:hidden" style={reduce ? undefined : { opacity: titleOpacity, y: titleY }}>
          {title}
        </motion.div>
      </div>
    </div>
  );
}

type CornerAt = "tl" | "tr" | "bl" | "br";

/** Each corner starts on the window's corner and travels with its edges (viewport units). */
const CORNER: Record<CornerAt, { box: string; mark: string; label: string; dx: number; dy: number }> = {
  tl: { box: "left-[30%] top-[30%]", mark: "-left-3 -top-3 border-l border-t", label: "left-0 -top-9", dx: -INSET.side, dy: -INSET.top },
  tr: { box: "right-[30%] top-[30%]", mark: "-right-3 -top-3 border-r border-t", label: "right-0 -top-9 text-right", dx: INSET.side, dy: -INSET.top },
  bl: { box: "left-[30%] bottom-[18%]", mark: "-left-3 -bottom-3 border-l border-b", label: "left-0 top-5", dx: -INSET.side, dy: INSET.bottom },
  br: { box: "right-[30%] bottom-[18%]", mark: "-right-3 -bottom-3 border-r border-b", label: "right-0 top-5 text-right", dx: INSET.side, dy: INSET.bottom },
};

function Corner({ progress, at, label }: { progress: MotionValue<number>; at: CornerAt; label: string }) {
  const c = CORNER[at];
  const x = useTransform(progress, [0, OPEN], ["0vw", `${c.dx}vw`]);
  const y = useTransform(progress, [0, OPEN], ["0svh", `${c.dy}svh`]);
  return (
    <motion.div className={cx("absolute size-0", c.box)} style={{ x, y }}>
      <span className={cx("absolute size-6 border-alabaster/80", c.mark)} />
      <span className={cx("spec absolute hidden whitespace-nowrap text-[10px] uppercase tracking-[0.22em] text-alabaster/80 md:block", c.label)}>{label}</span>
    </motion.div>
  );
}
