"use client";

import { MoveHorizontal } from "lucide-react";
import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

interface BeforeAfterProps {
  before: ReactNode;
  after: ReactNode;
  beforeLabel: string;
  afterLabel: string;
}

const clamp = (v: number) => Math.min(100, Math.max(0, v));

/**
 * Before / after comparison. The "after" plate is clipped with clip-path (no layout
 * work); the handle is a real slider for keyboard and screen-reader users. Touch
 * keeps vertical page scrolling (touch-action: pan-y) and drags horizontally.
 */
export function BeforeAfter({ before, after, beforeLabel, afterLabel }: BeforeAfterProps) {
  const [pos, setPos] = useState(50);
  const frameRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const fromPointer = (clientX: number) => {
    const r = frameRef.current?.getBoundingClientRect();
    if (r) setPos(clamp(((clientX - r.left) / r.width) * 100));
  };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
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
    const step = e.shiftKey ? 10 : 2;
    const next: Record<string, number> = { ArrowLeft: pos - step, ArrowRight: pos + step, ArrowDown: pos - step, ArrowUp: pos + step, Home: 0, End: 100, PageDown: pos - 10, PageUp: pos + 10 };
    if (e.key in next) {
      e.preventDefault();
      setPos(clamp(next[e.key]));
    }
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
      <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${pos}%)` }}>
        {after}
      </div>

      <span className="spec pointer-events-none absolute left-4 top-4 bg-navy-deep/75 px-2.5 py-1.5 text-[10px] uppercase tracking-[0.18em] text-alabaster">{beforeLabel}</span>
      <span className="spec pointer-events-none absolute right-4 top-4 bg-navy-deep/75 px-2.5 py-1.5 text-[10px] uppercase tracking-[0.18em] text-alabaster">{afterLabel}</span>

      <div className="pointer-events-none absolute inset-y-0 w-px bg-alabaster" style={{ left: `${pos}%` }}>
        <div
          role="slider"
          tabIndex={0}
          aria-label={`Compare ${beforeLabel} with ${afterLabel}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(pos)}
          aria-valuetext={`${Math.round(pos)}% ${beforeLabel}`}
          onKeyDown={onKeyDown}
          className="pointer-events-auto absolute top-1/2 left-0 flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center border border-alabaster bg-navy-deep/80 text-alabaster backdrop-blur-sm"
        >
          <MoveHorizontal className="size-4" strokeWidth={1.25} aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
