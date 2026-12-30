"use client";

import {
  motion,
  useScroll,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { useRef, type ReactNode } from "react";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { cx } from "@/lib/cx";

interface ViewApertureProps {
  /** The photograph (server-rendered ArchitecturalPlate). */
  children: ReactNode;
  /** Giant translucent word set behind the slit; it recedes as the view opens. */
  word: string;
  /** Small title block shown while the aperture is still a slit. */
  title: ReactNode;
  /** Caption shown once the view has opened to full bleed. */
  caption: ReactNode;
  /** Survey-style labels at the slit's corners: top-left, top-right, bottom-left, bottom-right. */
  corners?: readonly [string, string, string, string];
  /** Optional decorative layer over the photograph (the live weather), fading in as it opens. */
  atmosphere?: ReactNode;
}

/** The slit's starting inset, as % of the frame. A wide, thin letterbox on every screen. */
const INSET = { top: 41, side: 22, bottom: 41 } as const;
/** Scroll progress at which the window reaches full bleed (true 100vw). */
const OPEN = 0.68;

/** Bearings along the survey ruler: north-west through north to north-east, every 2°. */
const BEARINGS = Array.from({ length: 91 }, (_, i) => (300 + i * 2) % 360);
const bearingLabel = (b: number) =>
  b === 0
    ? "N"
    : b === 315
      ? "NW"
      : b === 45
        ? "NE"
        : `${String(b).padStart(3, "0")}°`;

/**
 * The view, opened by scrolling: a pinned frame whose clip-path widens from a thin slit to
 * full bleed (100vw × 100svh) as the visitor scrolls through a tall track, while the
 * photograph settles from a zoom and pans left to right. Behind the slit a giant
 * translucent word recedes; crosshair corners ride the slit's edges outward; a survey
 * bearing ruler slides along the foot and dissolves as the frame opens. Scroll progress
 * comes from Framer Motion's useScroll on the track (the ref is always attached, never
 * conditional), so it follows Lenis's smooth scroll of the window. Transforms, opacity and
 * clip-path only.
 *
 * Reduced motion: no pinning (the motion-reduce: classes collapse the track) and no
 * scroll-linked styles; the view is shown open, with the caption in place.
 */
export function ViewAperture({
  children,
  word,
  title,
  caption,
  corners,
  atmosphere,
}: ViewApertureProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  // Hydration-safe (false on the server and first client render); the motion-reduce: classes cover that first paint.
  const reduce = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start start", "end end"],
  });
  const clipPath = useTransform(
    scrollYProgress,
    [0, OPEN],
    [
      `inset(${INSET.top}% ${INSET.side}% ${INSET.bottom}% ${INSET.side}%)`,
      "inset(0% 0% 0% 0%)",
    ],
  );
  const scale = useTransform(scrollYProgress, [0, 1], [1.28, 1]);
  const panX = useTransform(scrollYProgress, [0, 1], ["-4%", "3%"]);
  const wordScale = useTransform(scrollYProgress, [0, OPEN], [1.08, 0.72]);
  const wordOpacity = useTransform(
    scrollYProgress,
    [0, 0.12, OPEN * 0.9],
    [0.9, 0.9, 0],
  );
  const titleOpacity = useTransform(scrollYProgress, [0, 0.24], [1, 0]);
  const titleY = useTransform(scrollYProgress, [0, 0.3], ["0%", "-18%"]);
  const captionOpacity = useTransform(scrollYProgress, [0.6, 0.84], [0, 1]);
  const captionY = useTransform(scrollYProgress, [0.6, 0.9], [28, 0]);
  const cornerOpacity = useTransform(
    scrollYProgress,
    [0, 0.14, 0.5],
    [1, 1, 0],
  );
  const atmosphereOpacity = useTransform(scrollYProgress, [0.3, OPEN], [0, 1]);
  const rulerX = useTransform(scrollYProgress, [0, 1], ["0%", "-38%"]);
  const rulerOpacity = useTransform(
    scrollYProgress,
    [0, 0.1, 0.62],
    [0.85, 0.85, 0],
  );

  return (
    <div ref={trackRef} className="relative h-[250svh] motion-reduce:h-auto">
      <div className="sticky top-0 h-svh w-full overflow-hidden motion-reduce:relative motion-reduce:h-[85svh]">
        {/* The giant receding word, behind the photograph. */}
        {!reduce && (
          <motion.p
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center font-display text-[clamp(7rem,27vw,30rem)] leading-none font-light whitespace-nowrap italic text-alabaster/[0.07] motion-reduce:hidden"
            style={{ scale: wordScale, opacity: wordOpacity }}
          >
            {word}
          </motion.p>
        )}

        {/* Under reduced motion, explicit resting values (not `undefined`): a motion value
            already written to the element would otherwise stay (a slit, a hidden caption). */}
        <motion.div
          className="absolute inset-0"
          style={{ clipPath: reduce ? "none" : clipPath }}
        >
          {/* Over-scanned 5% each side so the pan never shows an edge. */}
          <motion.div
            className="absolute inset-y-0 -inset-x-[5%]"
            style={reduce ? { scale: 1, x: "0%" } : { scale, x: panX }}
          >
            {children}
          </motion.div>
          {atmosphere && (
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{ opacity: reduce ? 1 : atmosphereOpacity }}
            >
              {atmosphere}
            </motion.div>
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-t from-navy-deep via-navy-deep/45 to-transparent"
          />
          <motion.div
            className="absolute inset-x-0 bottom-0"
            style={
              reduce ? { opacity: 1, y: 0 } : { opacity: captionOpacity, y: captionY }
            }
          >
            {caption}
          </motion.div>
        </motion.div>

        {corners && !reduce && (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 motion-reduce:hidden"
            style={{ opacity: cornerOpacity }}
          >
            <Corner progress={scrollYProgress} at="tl" label={corners[0]} />
            <Corner progress={scrollYProgress} at="tr" label={corners[1]} />
            <Corner progress={scrollYProgress} at="bl" label={corners[2]} />
            <Corner progress={scrollYProgress} at="br" label={corners[3]} />
          </motion.div>
        )}

        {!reduce && <SurveyRuler x={rulerX} opacity={rulerOpacity} />}

        <motion.div
          className="pointer-events-none absolute inset-x-0 top-0 motion-reduce:hidden"
          style={reduce ? undefined : { opacity: titleOpacity, y: titleY }}
        >
          {title}
        </motion.div>
      </div>
    </div>
  );
}

/** A hairline bearing scale under the slit, sliding as the view pans (decorative). */
function SurveyRuler({
  x,
  opacity,
}: {
  x: MotionValue<string>;
  opacity: MotionValue<number>;
}) {
  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-[calc(41%-4.75rem)] overflow-hidden motion-reduce:hidden"
      style={{ opacity }}
    >
      <div className="[mask-image:linear-gradient(90deg,transparent,#000_22%,#000_78%,transparent)]">
        <motion.div className="flex w-max pl-[50vw]" style={{ x }}>
          {BEARINGS.map((b, i) => {
            const major = b % 10 === 0 || b === 315 || b === 45;
            return (
              <span
                key={i}
                className="relative flex w-[2.2vw] min-w-4 shrink-0 flex-col items-start"
              >
                <span
                  className={cx(
                    "w-px bg-alabaster/55",
                    major ? "h-3" : "h-1.5",
                  )}
                />
                {major && (
                  <span className="spec mt-1.5 -translate-x-1/2 text-[9px] tracking-[0.16em] text-alabaster/70">
                    {bearingLabel(b)}
                  </span>
                )}
              </span>
            );
          })}
        </motion.div>
      </div>
    </motion.div>
  );
}

type CornerAt = "tl" | "tr" | "bl" | "br";

/** Each corner starts on the slit's corner and travels with its edges (viewport units). */
const CORNER: Record<
  CornerAt,
  {
    pos: { left?: string; right?: string; top?: string; bottom?: string };
    mark: string;
    label: string;
    dx: number;
    dy: number;
  }
> = {
  tl: {
    pos: { left: `${INSET.side}%`, top: `${INSET.top}%` },
    mark: "-left-3 -top-3 border-l border-t",
    label: "left-0 -top-9",
    dx: -INSET.side,
    dy: -INSET.top,
  },
  tr: {
    pos: { right: `${INSET.side}%`, top: `${INSET.top}%` },
    mark: "-right-3 -top-3 border-r border-t",
    label: "right-0 -top-9 text-right",
    dx: INSET.side,
    dy: -INSET.top,
  },
  bl: {
    pos: { left: `${INSET.side}%`, bottom: `${INSET.bottom}%` },
    mark: "-left-3 -bottom-3 border-l border-b",
    label: "left-0 top-5",
    dx: -INSET.side,
    dy: INSET.bottom,
  },
  br: {
    pos: { right: `${INSET.side}%`, bottom: `${INSET.bottom}%` },
    mark: "-right-3 -bottom-3 border-r border-b",
    label: "right-0 top-5 text-right",
    dx: INSET.side,
    dy: INSET.bottom,
  },
};

function Corner({
  progress,
  at,
  label,
}: {
  progress: MotionValue<number>;
  at: CornerAt;
  label: string;
}) {
  const c = CORNER[at];
  const x = useTransform(progress, [0, OPEN], ["0vw", `${c.dx}vw`]);
  const y = useTransform(progress, [0, OPEN], ["0svh", `${c.dy}svh`]);
  return (
    <motion.div className="absolute size-0" style={{ ...c.pos, x, y }}>
      <span className={cx("absolute size-6 border-alabaster/80", c.mark)} />
      <span
        className={cx(
          "spec absolute hidden whitespace-nowrap text-[10px] uppercase tracking-[0.22em] text-alabaster/80 md:block",
          c.label,
        )}
      >
        {label}
      </span>
    </motion.div>
  );
}
