"use client";

import { useEffect } from "react";
import { acquireScrollLock } from "@/lib/scroll-lock";

/**
 * Holds a page scroll lock while mounted and visible. Full-viewport 3D routes
 * (/explore, /studio) render this so Lenis pauses and the canvas owns the wheel.
 * React Activity runs the cleanup when the route is hidden, releasing the lock.
 */
export function ScrollLock({ reason }: { reason: string }) {
  useEffect(() => acquireScrollLock(reason), [reason]);
  return null;
}
