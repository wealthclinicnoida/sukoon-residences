"use client";

import { toggleAmbient } from "@/lib/ambient-controller";
import { cx } from "@/lib/cx";
import { useSanctuaryStore } from "@/store/useSanctuaryStore";

/**
 * "Listen to the valley": the pause band's ambient switch, a 0px hairline control. It
 * drives the same soundscape and store preference as the header's sound toggle, so both
 * always agree. Muted by default; sound only starts from a click or key, never on load.
 * The bronze edge and the state line cross-fade (opacity only); the button keeps one
 * width in both states. aria-pressed carries the state for assistive technology.
 */
export function ListenToValley({ className }: { className?: string }) {
  const on = useSanctuaryStore((s) => s.preferences.audioEnabled);
  return (
    <button type="button" onClick={toggleAmbient} aria-pressed={on} data-on={on || undefined} className={cx("pause-listen", className)}>
      <span aria-hidden="true" className="pause-listen-edge" />
      <span className="sound-bars text-bronze" data-on={on || undefined} aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </span>
      <span className="flex flex-col items-start gap-1.5">
        <span className="text-[11px] uppercase tracking-[0.26em]">Listen to the valley</span>
        <span aria-hidden="true" className="spec grid text-[10px] uppercase tracking-[0.2em]">
          <span className={cx("pause-listen-state text-stone-muted", on && "opacity-0")}>Muted</span>
          <span className={cx("pause-listen-state text-bronze", !on && "opacity-0")}>Playing · Ambient soundscape</span>
        </span>
      </span>
    </button>
  );
}
