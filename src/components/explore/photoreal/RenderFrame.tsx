"use client";

/**
 * Shared frame for the photoreal renders. It fits the image to the stage (cover or
 * contain, from the image's own aspect), tilts it a little with the pointer, breathes with
 * a very slow ambient zoom, and can push in on a point of the image. Children are laid
 * out in the image's normalized space (0..1 from the top-left corner), so hotspots and
 * floor outlines stay glued to the picture through every transform.
 *
 * Reduced motion: no tilt, no ambient zoom, push-ins become cuts.
 */
import { animate, motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import Image from "next/image";
import { useEffect, useState, type PointerEvent, type ReactNode } from "react";
import { easeArchitectural } from "@/lib/tokens";
import type { RenderImage, RenderPoint } from "@/lib/renders";
import { cx } from "@/lib/cx";

export interface FramePush {
  /** Image point to zoom about. */
  at: RenderPoint;
  scale: number;
  /** Where that point should end up (defaults to staying put). */
  to?: RenderPoint;
  /** Seconds. */
  duration?: number;
}

/** Hairline glass card used by both photoreal views: 0px corners, 1px border. Pair with a navy fill (bg-navy-deep/NN). */
export const glassCard =
  "border border-alabaster/30 text-alabaster shadow-[0_22px_48px_-28px_rgba(7,18,36,0.9)] backdrop-blur-md";

const TILT_X = 1.2;
const TILT_Y = 1.6;
const AMBIENT = 1.035;

export function RenderFrame({
  image,
  fit,
  span,
  push,
  reducedMotion,
  calibrate = false,
  sizes,
  imageMask,
  className,
  onReady,
  onFault,
  children,
}: {
  image: RenderImage & { src: string };
  fit: "cover" | "contain";
  /**
   * Cover only: the fraction of the image's width that must stay in view. On narrow,
   * portrait boxes the frame then shrinks below cover (letterboxed) instead of cropping
   * into the subject.
   */
  span?: number;
  push: FramePush | null;
  reducedMotion: boolean;
  calibrate?: boolean;
  sizes: string;
  /** CSS mask over the image layers only (not the hotspots), e.g. to feather its edges. */
  imageMask?: string;
  className?: string;
  onReady: () => void;
  onFault: (image: RenderImage) => void;
  children?: ReactNode;
}) {
  const still = reducedMotion || calibrate;
  const aspect = image.width / image.height;

  // Pointer parallax: a couple of degrees at most, on springs.
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 55, damping: 18, mass: 0.7 });
  const sy = useSpring(py, { stiffness: 55, damping: 18, mass: 0.7 });
  const rotateY = useTransform(sx, (v) => v * TILT_Y);
  const rotateX = useTransform(sy, (v) => -v * TILT_X);
  const shiftX = useTransform(sx, (v) => v * -12);
  const shiftY = useTransform(sy, (v) => v * -8);

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (still || e.pointerType === "touch") return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set(((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2);
    py.set(((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2);
  };
  const onPointerLeave = () => {
    px.set(0);
    py.set(0);
  };

  // Ambient zoom: a very slow breath, paused under reduced motion.
  const ambient = useMotionValue(1);
  useEffect(() => {
    if (still) {
      ambient.set(1);
      return;
    }
    const controls = animate(ambient, [1, AMBIENT], { duration: 26, ease: "easeInOut", repeat: Infinity, repeatType: "mirror" });
    return () => controls.stop();
  }, [still, ambient]);

  // Push-in: translate + scale about the top-left corner, so moving between targets stays smooth.
  const s = push?.scale ?? 1;
  const at = push?.at ?? [0.5, 0.5];
  const to = push?.to ?? at;
  const target = { x: `${(to[0] - at[0] * s) * 100}%`, y: `${(to[1] - at[1] * s) * 100}%`, scale: s };
  const transition = reducedMotion ? { duration: 0 } : { duration: push?.duration ?? 1.1, ease: easeArchitectural };

  const [readout, setReadout] = useState<RenderPoint | null>(null);

  return (
    <div
      className={cx("absolute inset-0 overflow-hidden", className)}
      style={{ containerType: "size" }}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{
          width: frameWidth(fit, aspect, span),
          aspectRatio: `${image.width} / ${image.height}`,
          perspective: "1800px",
        }}
      >
        <motion.div
          className="absolute inset-0"
          style={still ? undefined : { rotateX, rotateY, x: shiftX, y: shiftY, scale: fit === "cover" ? 1.035 : 1 }}
        >
          <motion.div className="absolute inset-0 origin-top-left" initial={false} animate={target} transition={transition}>
            <motion.div className="absolute inset-0" style={{ scale: ambient }}>
              <div className="absolute inset-0" style={imageMask ? { maskImage: imageMask, WebkitMaskImage: imageMask, maskComposite: "intersect", WebkitMaskComposite: "source-in" } : undefined}>
                <Crossfade image={image} sizes={sizes} reducedMotion={reducedMotion} onReady={onReady} onFault={onFault} />
              </div>
              <div
                className="absolute inset-0"
                onPointerMove={
                  calibrate
                    ? (e) => {
                        const r = e.currentTarget.getBoundingClientRect();
                        setReadout([(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]);
                      }
                    : undefined
                }
              >
                {children}
              </div>
            </motion.div>
          </motion.div>
        </motion.div>
      </div>
      {calibrate && (
        <p className="spec pointer-events-none absolute right-4 bottom-4 z-10 bg-navy-deep/85 px-3 py-2 text-[11px] text-alabaster">
          calibrate · {readout ? `[${readout[0].toFixed(4)}, ${readout[1].toFixed(4)}]` : "move over the render"}
        </p>
      )}
    </div>
  );
}

function frameWidth(fit: "cover" | "contain", aspect: number, span?: number) {
  const cover = `max(100cqw, calc(100cqh * ${aspect}))`;
  const contain = `min(100cqw, calc(100cqh * ${aspect}))`;
  if (fit === "contain") return contain;
  if (!span) return cover;
  return `min(${cover}, max(${contain}, calc(100cqw / ${span})))`;
}

/**
 * Two stacked layers at most: the image being shown and, while it fades in, the one it
 * replaces. A layer appears only once its file has decoded, so a mood or floor switch
 * never flashes navy.
 */
function Crossfade({
  image,
  sizes,
  reducedMotion,
  onReady,
  onFault,
}: {
  image: RenderImage & { src: string };
  sizes: string;
  reducedMotion: boolean;
  onReady: () => void;
  onFault: (image: RenderImage) => void;
}) {
  const [layers, setLayers] = useState<{ current: RenderImage & { src: string }; previous: (RenderImage & { src: string }) | null }>({ current: image, previous: null });
  const [loaded, setLoaded] = useState<ReadonlySet<string>>(() => new Set());

  // Adjust state when the image prop changes (React's documented pattern for derived state).
  if (layers.current.src !== image.src) {
    setLayers({ current: image, previous: loaded.has(layers.current.src) ? layers.current : layers.previous });
  }

  const stack = layers.previous ? [layers.previous, layers.current] : [layers.current];

  return (
    <>
      {stack.map((layer) => {
        const isCurrent = layer.src === layers.current.src;
        const shown = loaded.has(layer.src);
        return (
          <motion.div
            key={layer.src}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: shown ? 1 : 0 }}
            transition={{ duration: reducedMotion ? 0 : 1.2, ease: "easeInOut" }}
            onAnimationComplete={() => {
              if (isCurrent && shown && layers.previous) setLayers((l) => ({ current: l.current, previous: null }));
            }}
          >
            <Image
              src={layer.src}
              alt={isCurrent ? layer.alt : ""}
              aria-hidden={isCurrent ? undefined : true}
              fill
              sizes={sizes}
              loading="eager"
              fetchPriority={isCurrent ? "high" : "low"}
              draggable={false}
              className="pointer-events-none object-cover select-none"
              onLoad={() => {
                setLoaded((s) => (s.has(layer.src) ? s : new Set(s).add(layer.src)));
                if (isCurrent) onReady();
              }}
              onError={() => onFault(layer)}
            />
          </motion.div>
        );
      })}
    </>
  );
}
