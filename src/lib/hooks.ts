/**
 * Hydration-safe browser hooks.
 *
 * Each reads browser-only state through useSyncExternalStore with an explicit server
 * snapshot, so the first client render matches the server HTML and React then
 * re-renders with the real value (no hydration mismatch, no setState-in-effect).
 */
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { acquireScrollLock } from "./scroll-lock";

export function useMediaQuery(query: string, serverValue = false): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => serverValue,
  );
}

export const usePrefersReducedMotion = () => useMediaQuery("(prefers-reduced-motion: reduce)");

/** Desktop mouse or trackpad (custom cursor, hover previews). */
export const useFinePointer = () => useMediaQuery("(hover: hover) and (pointer: fine)");

function subscribeScroll(onChange: () => void) {
  window.addEventListener("scroll", onChange, { passive: true });
  return () => window.removeEventListener("scroll", onChange);
}

/** True once the window has scrolled past `px`. Re-renders only when the answer flips. */
export function useScrolledPast(px: number): boolean {
  return useSyncExternalStore(
    subscribeScroll,
    () => window.scrollY > px,
    () => false,
  );
}

function subscribeScrollResize(onChange: () => void) {
  window.addEventListener("scroll", onChange, { passive: true });
  window.addEventListener("resize", onChange);
  return () => {
    window.removeEventListener("scroll", onChange);
    window.removeEventListener("resize", onChange);
  };
}

/** Whether the first band under the header's centre line (y = 36px) is marked data-tone="navy". */
function headerOverDark(): boolean {
  const stack = document.elementsFromPoint(Math.round(window.innerWidth / 2), 36);
  for (const el of stack) {
    if (el.closest(".site-header")) continue;
    const band = el.closest("[data-tone]");
    return band?.getAttribute("data-tone") === "navy";
  }
  return false;
}

/**
 * True while the header floats over a dark band (any ancestor marked data-tone="navy"),
 * so the frosted header can switch to navy instead of laying alabaster over it.
 */
export function useHeaderOverDark(): boolean {
  return useSyncExternalStore(subscribeScrollResize, headerOverDark, () => false);
}

const noopSubscribe = () => () => {};

/** Apple platforms show ⌘ for the palette shortcut; others show Ctrl. */
export function useIsApplePlatform(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => /Mac|iPhone|iPad|iPod/.test(navigator.userAgent),
    () => true,
  );
}

/**
 * Drives a native <dialog> as a modal from React state: showModal() gives focus
 * trapping, Escape and an inert page for free. While open it holds a modal scroll lock.
 * `onClose` runs for every close path (Escape, backdrop, programmatic).
 */
export function useModalDialog(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const handle = () => onCloseRef.current();
    dialog.addEventListener("close", handle);
    return () => dialog.removeEventListener("close", handle);
  }, []);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return;
    if (!dialog.open) dialog.showModal();
    const release = acquireScrollLock("modal", { modal: true });
    return () => {
      release();
      if (dialog.open) dialog.close();
    };
  }, [open]);

  return ref;
}
