"use client";

import { useEffect, useRef, useState } from "react";
import { useFinePointer, usePrefersReducedMotion } from "@/lib/hooks";

/**
 * Minimal desktop cursor: a square dot that tracks the pointer exactly and a hairline
 * frame that follows with a little weight. Over [data-cursor] targets the frame shows
 * a label: EXPLORE, 360°, DRAG or ENTER.
 *
 * Only on hover-capable fine pointers, never under prefers-reduced-motion, and hidden
 * while a modal dialog is open (html[data-modal], see globals.css).
 */
const LABELS: Record<string, string> = { explore: "Explore", "360": "360°", drag: "Drag", enter: "Enter" };
const INTERACTIVE = "a, button, [role='button'], [role='slider'], label, select, summary, [data-cursor]";

export function CustomCursor() {
  const fine = useFinePointer();
  const reduce = usePrefersReducedMotion();
  const enabled = fine && !reduce;
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const [label, setLabel] = useState<string | null>(null);
  const [active, setActive] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    const html = document.documentElement;
    html.dataset.cursor = "on";
    let x = -100;
    let y = -100;
    let rx = x;
    let ry = y;
    let raf = 0;

    const tick = () => {
      rx += (x - rx) * 0.2;
      ry += (y - ry) * 0.2;
      if (dotRef.current) dotRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      if (ringRef.current) ringRef.current.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      raf = Math.abs(x - rx) + Math.abs(y - ry) > 0.2 ? requestAnimationFrame(tick) : 0;
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") {
        setVisible(false);
        return;
      }
      x = e.clientX;
      y = e.clientY;
      setVisible(true);
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const onOver = (e: PointerEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      const kind = target?.closest("[data-cursor]")?.getAttribute("data-cursor");
      setLabel(kind ? (LABELS[kind] ?? null) : null);
      setActive(Boolean(target?.closest(INTERACTIVE)));
    };
    const onLeave = () => setVisible(false);

    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerover", onOver, { passive: true });
    html.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerover", onOver);
      html.removeEventListener("pointerleave", onLeave);
      delete html.dataset.cursor;
    };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <div className="custom-cursor" aria-hidden="true">
      <div ref={dotRef} className="cursor-dot" data-hidden={!visible || label ? "" : undefined} />
      <div ref={ringRef} className="cursor-ring" data-hidden={visible ? undefined : ""} data-active={active ? "" : undefined} data-label={label ? "" : undefined}>
        {label && <span className="cursor-label">{label}</span>}
      </div>
    </div>
  );
}
