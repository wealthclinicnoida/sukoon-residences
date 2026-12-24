"use client";

import { MotionConfig } from "framer-motion";
import type { ReactNode } from "react";
import { easeArchitectural } from "@/lib/tokens";

/** Framer Motion defaults: the architectural ease, and no motion for reduced-motion users. */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.9, ease: easeArchitectural }}>
      {children}
    </MotionConfig>
  );
}
