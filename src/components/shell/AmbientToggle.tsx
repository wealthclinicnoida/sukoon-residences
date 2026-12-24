"use client";

import { Volume2, VolumeOff } from "lucide-react";
import { useEffect } from "react";
import { setAmbientPageVisible, toggleAmbient } from "@/lib/ambient-controller";
import { cx } from "@/lib/cx";
import { useSanctuaryStore } from "@/store/useSanctuaryStore";

/**
 * Ambient soundscape switch. Muted by default; sound only ever starts from this
 * click (or the command palette), never on load. The preference is forced off on
 * every new visit because browsers require a fresh gesture.
 */
export function AmbientToggle({ className, showLabel = false }: { className?: string; showLabel?: boolean }) {
  const on = useSanctuaryStore((s) => s.preferences.audioEnabled);

  useEffect(() => {
    const onVisibility = () => setAmbientPageVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  return (
    <button
      type="button"
      onClick={toggleAmbient}
      aria-pressed={on}
      title={on ? "Mute ambient sound" : "Play ambient sound"}
      className={cx("inline-flex h-10 items-center gap-2.5 px-2.5 transition-opacity duration-300 hover:opacity-70", className)}
    >
      <span className="sound-bars" data-on={on || undefined} aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </span>
      {on ? <Volume2 aria-hidden="true" className="size-4" strokeWidth={1.25} /> : <VolumeOff aria-hidden="true" className="size-4" strokeWidth={1.25} />}
      <span className={showLabel ? "text-[11px] uppercase tracking-[0.22em]" : "sr-only"}>Sound</span>
    </button>
  );
}
