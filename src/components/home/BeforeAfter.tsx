"use client";

import { animate, motion, useMotionValue, useMotionValueEvent, useSpring, useTransform, type AnimationPlaybackControls } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { cx } from "@/lib/cx";

interface BeforeAfterProps {
  before: ReactNode;
  after: ReactNode;
  beforeLabel: string;
  afterLabel: string;
  /** Layer drawn over both plates, under the labels and handle (e.g. a mood-grade preview). */
  overlay?: ReactNode;
}

const clamp = (v: number) => Math.min(100, Math.max(0, v));
const SPRING = { stiffness: 340, damping: 38, mass: 0.6 };

/**
 * Before / after comparison. The "after" plate is clipped with clip-path and the handle
 * rides a transform (no layout work); both follow a spring on the dragged value. The
 * first time the frame is well in view it sweeps 50 → 38 → 62 → 50 to show it moves;
 * grabbing it or pressing a key cancels that, and reduced motion skips it. The handle is
 * a real slider for keyboard and screen-reader users. Touch keeps vertical page scrolling
 * (touch-action: pan-y) and drags horizontally.
 */
export function BeforeAfter({ before, after, beforeLabel, afterLabel, overlay }: BeforeAfterProps) {
  const reduced = usePrefersReducedMotion();
  const target = useMotionValue(50);
  const spring = useSpring(target, SPRING);
  const pos = reduced ? target : spring;
  const clipPath = useTransform(pos, (v) => `inset(0 0 0 ${v}%)`);
  const handleX = useTransform(pos, (v) => `${v}%`);
  const [now, setNow] = useState(50);
  const [engaged, setEngaged] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const sweep = useRef<AnimationPlaybackControls | null>(null);
  const swept = useRef(false);

  useMotionValueEvent(target, "change", (v) => setNow(Math.round(v)));

  // One demonstration sweep, the first time the frame is mostly on screen.
  useEffect(() => {
    const el = frameRef.current;
    if (!el || reduced) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || swept.current) return;
        swept.current = true;
        io.disconnect();
        sweep.current = animate(target, [50, 38, 62, 50], { duration: 2.6, times: [0, 0.3, 0.72, 1], ease: "easeInOut", delay: 0.4 });
      },
      { threshold: 0.55 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      sweep.current?.stop();
    };
  }, [reduced, target]);

  const engage = () => {
    swept.current = true;
    sweep.current?.stop();
    sweep.current = null;
    setEngaged(true);
  };

  const fromPointer = (clientX: number) => {
    const r = frameRef.current?.getBoundingClientRect();
    if (r) target.set(clamp(((clientX - r.left) / r.width) * 100));
  };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    engage();
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    fromPointer(e.clientX);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging.current) fromPointer(e.clientX);
  };
  const onPointerUp = () => {
    dragging.current = false;
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const v = target.get();
    const step = e.shiftKey ? 10 : 2;
    const next: Record<string, number> = { ArrowLeft: v - step, ArrowRight: v + step, ArrowDown: v - step, ArrowUp: v + step, Home: 0, End: 100, PageDown: v - 10, PageUp: v + 10 };
    if (!(e.key in next)) return;
    e.preventDefault();
    engage();
    target.set(clamp(next[e.key]));
  };

  return (
    <div
      ref={frameRef}
      className="relative aspect-[16/10] w-full cursor-ew-resize touch-pan-y overflow-hidden select-none"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      data-cursor="drag"
    >
      <div className="absolute inset-0">{before}</div>
      <motion.div className="absolute inset-0" style={{ clipPath }}>
        {after}
      </motion.div>
      {overlay}

      <span className="spec pointer-events-none absolute left-4 top-4 bg-navy-deep/75 px-2.5 py-1.5 text-[10px] uppercase tracking-[0.18em] text-alabaster">{beforeLabel}</span>
      <span className="spec pointer-events-none absolute right-4 top-4 bg-navy-deep/75 px-2.5 py-1.5 text-[10px] uppercase tracking-[0.18em] text-alabaster">{afterLabel}</span>

      {/* A full-width layer translated by the divide position: the hairline sits on its left edge. */}
      <motion.div className="pointer-events-none absolute inset-0" style={{ x: handleX }}>
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-px bg-alabaster" />
        <div
          role="slider"
          tabIndex={0}
          aria-label={`Compare ${beforeLabel} with ${afterLabel}`}
          aria-orientation="horizontal"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={now}
          aria-valuetext={`${now}% ${beforeLabel}`}
          onKeyDown={onKeyDown}
          className="pointer-events-auto absolute top-1/2 left-0 flex h-11 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center gap-1.5 border border-alabaster bg-navy-deep/85 text-alabaster"
        >
          <ChevronLeft className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
          <span aria-hidden="true" className="h-5 w-[2px] bg-bronze" />
          <ChevronRight className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
        </div>
        <span aria-hidden="true" className={cx("spec absolute top-[calc(50%+2.25rem)] left-0 -translate-x-1/2 whitespace-nowrap bg-navy-deep/75 px-2 py-1 text-[9px] uppercase tracking-[0.2em] text-alabaster transition-opacity duration-700", engaged && "opacity-0")}>
          Drag
        </span>
      </motion.div>
    </div>
  );
}
