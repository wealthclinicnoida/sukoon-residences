"use client";

import { useEffect } from "react";
import { motion as motionTokens } from "@/lib/tokens";

/**
 * First-visit preloader: hairline brackets open around the I while a mono counter runs
 * 00 → 100, then the veil lifts. ≤ 1.8 s in total.
 *
 * - Timing is pure CSS (globals.css), so it ends on schedule even before or without JS,
 *   and it is a fixed overlay over fully server-rendered content: crawlers get the
 *   whole page and nothing shifts.
 * - The inline head script in layout.tsx skips it for the rest of the session
 *   (sessionStorage), and CSS hides it under prefers-reduced-motion.
 * - Any key or click skips it.
 */
export function Preloader() {
  useEffect(() => {
    const html = document.documentElement;
    if (html.dataset.intro) return;
    const finish = () => {
      html.dataset.intro = "done";
      cleanup();
    };
    const skip = () => {
      html.setAttribute("data-intro-skip", "");
      finish();
    };
    const timer = setTimeout(finish, motionTokens.preloaderBudgetMs);
    window.addEventListener("keydown", skip);
    window.addEventListener("pointerdown", skip);
    function cleanup() {
      clearTimeout(timer);
      window.removeEventListener("keydown", skip);
      window.removeEventListener("pointerdown", skip);
    }
    return cleanup;
  }, []);

  return (
    <div className="preloader" aria-hidden="true">
      <div className="preloader-mark">
        <svg className="preloader-bracket preloader-bracket-l" viewBox="0 0 24 120" preserveAspectRatio="none">
          <path d="M22 2 Q2 60 22 118" />
        </svg>
        <span className="preloader-i">I</span>
        <svg className="preloader-bracket preloader-bracket-r" viewBox="0 0 24 120" preserveAspectRatio="none">
          <path d="M2 2 Q22 60 2 118" />
        </svg>
      </div>
      <div className="preloader-meta">
        <span className="preloader-count" />
        <span className="preloader-rule" />
        <span>Sukoon Residences</span>
      </div>
      <span className="preloader-hint">Press any key to skip</span>
    </div>
  );
}
