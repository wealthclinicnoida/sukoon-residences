/**
 * Reference-counted page scroll lock shared by Lenis, dialogs and the 3D routes.
 *
 * Any component can hold a lock for a reason ("modal", "explore", "studio"). While at
 * least one lock is held, <html data-scroll-lock> is set (CSS clips overflow) and the
 * Lenis instance stops. Modal locks also set <html data-modal>, which hides the custom
 * cursor behind the dialog's top layer.
 *
 * Locks are released by the returned function, so effect cleanups (including React
 * Activity hiding a route) always let go.
 */

type Listener = (locked: boolean) => void;

const holds = new Map<string, number>();
let modalHolds = 0;
const listeners = new Set<Listener>();

function sync() {
  const locked = holds.size > 0;
  if (typeof document !== "undefined") {
    const html = document.documentElement;
    html.toggleAttribute("data-scroll-lock", locked);
    html.toggleAttribute("data-modal", modalHolds > 0);
  }
  for (const fn of listeners) fn(locked);
}

export function acquireScrollLock(reason: string, opts: { modal?: boolean } = {}): () => void {
  holds.set(reason, (holds.get(reason) ?? 0) + 1);
  if (opts.modal) modalHolds += 1;
  sync();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const n = (holds.get(reason) ?? 1) - 1;
    if (n <= 0) holds.delete(reason);
    else holds.set(reason, n);
    if (opts.modal) modalHolds = Math.max(0, modalHolds - 1);
    sync();
  };
}

export function isScrollLocked(): boolean {
  return holds.size > 0;
}

export function subscribeScrollLock(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
