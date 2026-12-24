/**
 * Turns the ambient soundscape on and off from any control (header toggle, command
 * palette, mobile menu).
 *
 * The AudioContext is created synchronously inside the user's gesture, which every
 * browser's autoplay policy accepts; the synthesis engine itself is loaded lazily so
 * it never weighs on the first page load.
 */
import { useSanctuaryStore } from "@/store/useSanctuaryStore";
import type { AmbientSoundscape } from "./ambient-audio";

let ctx: AudioContext | null = null;
let engine: Promise<AmbientSoundscape> | null = null;

/** Call only from a click or key handler. */
export function setAmbient(on: boolean): void {
  const { setPreference } = useSanctuaryStore.getState();
  if (!on) {
    setPreference("audioEnabled", false);
    void engine?.then((e) => e.stop());
    return;
  }
  if (typeof AudioContext === "undefined") return;
  if (!ctx) ctx = new AudioContext();
  else void ctx.resume();
  setPreference("audioEnabled", true);
  const context = ctx;
  engine ??= import("./ambient-audio").then((m) => new m.AmbientSoundscape(context));
  void engine.then((e) => {
    if (useSanctuaryStore.getState().preferences.audioEnabled) void e.start();
  });
}

export function toggleAmbient(): void {
  setAmbient(!useSanctuaryStore.getState().preferences.audioEnabled);
}

/** Suspend while the tab is hidden; resume on return if the user left it on. */
export function setAmbientPageVisible(visible: boolean): void {
  void engine?.then((e) => e.setPageVisible(visible));
}
