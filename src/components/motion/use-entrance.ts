"use client";

import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

/**
 * One-shot entrance for the homepage motion primitives.
 *
 * The server HTML is always the finished state. After hydration, and before the first
 * client paint, a block that still sits below the fold is marked data-motion="armed"
 * (its CSS hides or offsets it); a shared IntersectionObserver flips it to "in" the
 * first time any part of it scrolls into view (once, amount "some"). Blocks already on
 * screen, hidden at this breakpoint, or under prefers-reduced-motion are never armed, so
 * nothing visible ever flashes and no copy is left at opacity 0 without JavaScript.
 *
 * State lives in an unmanaged data attribute, so React re-renders and <Activity>
 * show/hide never reset it; an armed block re-shown on screen is released at once.
 */
type Target = HTMLElement | SVGElement;

const handlers = new WeakMap<Element, () => void>();
let shared: IntersectionObserver | null = null;

function observer(): IntersectionObserver {
  shared ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target as Target;
        shared?.unobserve(el);
        el.dataset.motion = "in";
        const run = handlers.get(el);
        handlers.delete(el);
        run?.();
      }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0 },
  );
  return shared;
}

export interface EntranceOptions {
  /** Runs when the block is armed (before paint): e.g. reset a counter to zero. */
  onArm?: () => void;
  /** Runs once, when the armed block enters the viewport. */
  onEnter?: () => void;
}

/** Fraction of the viewport height above which a block counts as already on screen. */
const ON_SCREEN = 0.9;

export function useEntrance(ref: RefObject<Target | null>, options: EntranceOptions = {}) {
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || el.dataset.motion === "in") return;
    const release = () => {
      if (el.dataset.motion !== "armed") return;
      el.dataset.motion = "in";
      latest.current.onEnter?.();
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      release();
      return;
    }
    const box = el.getBoundingClientRect();
    // On screen (or scrolled past, or display: none at this breakpoint): leave it finished.
    if (box.top < window.innerHeight * ON_SCREEN || (box.width === 0 && box.height === 0)) {
      release();
      return;
    }
    if (el.dataset.motion !== "armed") {
      el.dataset.motion = "armed";
      latest.current.onArm?.();
    }
    handlers.set(el, () => latest.current.onEnter?.());
    const io = observer();
    io.observe(el);
    return () => {
      io.unobserve(el);
      handlers.delete(el);
    };
  }, [ref]);
}
