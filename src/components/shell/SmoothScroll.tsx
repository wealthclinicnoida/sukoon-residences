"use client";

import Lenis from "lenis";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { isScrollLocked, subscribeScrollLock } from "@/lib/scroll-lock";

/**
 * Lenis smooth scrolling for the editorial pages.
 *
 * - Off entirely under prefers-reduced-motion (native scrolling instead).
 * - Stops whenever a scroll lock is held: open dialogs, and the /explore and /studio
 *   canvases, which mount <ScrollLock /> so the 3D view owns wheel and touch input.
 * - Never smooths inside dialogs or [data-lenis-prevent] regions.
 */
export function SmoothScroll() {
  const lenisRef = useRef<Lenis | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lenis: Lenis | null = null;
    let unsubscribe = () => {};

    const create = () => {
      lenis = new Lenis({
        autoRaf: true,
        lerp: 0.09,
        anchors: { offset: -88 },
        prevent: (node) => node.closest("dialog, [data-lenis-prevent]") !== null,
      });
      lenisRef.current = lenis;
      if (isScrollLocked()) lenis.stop();
      unsubscribe = subscribeScrollLock((locked) => (locked ? lenis?.stop() : lenis?.start()));
    };
    const destroy = () => {
      unsubscribe();
      lenis?.destroy();
      lenis = null;
      lenisRef.current = null;
    };
    const onPreference = () => (reduce.matches ? destroy() : lenis ? undefined : create());

    if (!reduce.matches) create();
    reduce.addEventListener("change", onPreference);
    return () => {
      reduce.removeEventListener("change", onPreference);
      destroy();
    };
  }, []);

  // New route content changes the page height; resync Lenis with the native position.
  useEffect(() => {
    lenisRef.current?.resize();
  }, [pathname]);

  return null;
}
