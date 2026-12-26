"use client";

import { toggleAmbient } from "@/lib/ambient-controller";
import { cx } from "@/lib/cx";
import { useSanctuaryStore } from "@/store/useSanctuaryStore";

/**
 * "Listen to the valley": the pause band's ambient switch. It drives the same soundscape
 * and store preference as the header's sound toggle, so both always agree. Muted by
 * default; sound only starts from a click, never on load.
 */
export function ListenToValley({ className }: { className?: string }) {
  const on = useSanctuaryStore((s) => s.preferences.audioEnabled);
  return (
    <button
      type="button"
      onClick={toggleAmbient}
      aria-pressed={on}
      className={cx(
        "inline-flex items-center gap-4 border bg-navy-deep/35 px-5 py-3.5 text-alabaster backdrop-blur-sm transition-colors duration-500",
        on ? "border-bronze" : "border-alabaster/35 hover:border-bronze",
        className,
      )}
    >
      <span className="sound-bars text-bronze" data-on={on || undefined} aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </span>
      <span className="text-[11px] uppercase tracking-[0.24em]">Listen to the valley</span>
      <span aria-hidden="true" className="spec min-w-[4.5rem] text-left text-[10px] uppercase tracking-[0.2em] text-stone-muted">
        {on ? "Sound on" : "Muted"}
      </span>
    </button>
  );
}
