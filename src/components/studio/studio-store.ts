/**
 * Transient /studio state shared between the WebGL stage and the inspector. The
 * design itself lives in the persisted sanctuary store (undo/redo, saved designs);
 * this store only carries the camera, compare and panel state.
 */
import { create } from "zustand";
import type { CameraPresetId } from "@/data/customizer";

export type InspectorTab = "surfaces" | "furniture" | "lighting";

/** What the left half of the compare view shows: the Sukoon Standard or a saved design. */
export type CompareAgainst = { kind: "standard" } | { kind: "saved"; id: string };

interface StudioStore {
  /** Camera preset request; the nonce makes a repeated request to the same preset fire. */
  preset: { id: CameraPresetId; nonce: number } | null;
  /** Last preset the camera travelled to (cleared once the visitor orbits away). */
  activePreset: CameraPresetId | null;
  veil: boolean;
  ready: boolean;
  failure: "lost" | "error" | null;
  attempt: number;

  compare: boolean;
  /** Divider position, 0–1 from the left edge of the stage. */
  split: number;
  against: CompareAgainst;

  tab: InspectorTab;
  /** Mobile bottom sheet expanded. */
  sheet: boolean;
  /** The address bar has been read into the design (after the saved designs rehydrate). */
  settled: boolean;
  /** One-line status for the visitor (shared design loaded, link unreadable, link copied). */
  notice: { text: string; nonce: number } | null;

  goToPreset: (id: CameraPresetId) => void;
  setActivePreset: (id: CameraPresetId | null) => void;
  setVeil: (on: boolean) => void;
  setReady: (ready: boolean) => void;
  setFailure: (failure: "lost" | "error" | null) => void;
  retry: () => void;
  setCompare: (on: boolean) => void;
  setSplit: (split: number) => void;
  setAgainst: (against: CompareAgainst) => void;
  setTab: (tab: InspectorTab) => void;
  setSheet: (open: boolean) => void;
  setSettled: (settled: boolean) => void;
  notify: (text: string | null) => void;
}

let nonce = 0;

export const SPLIT_MIN = 0.12;
export const SPLIT_MAX = 0.88;

export const useStudioStore = create<StudioStore>()((set) => ({
  preset: null,
  activePreset: "hero",
  veil: false,
  ready: false,
  failure: null,
  attempt: 0,
  compare: false,
  split: 0.5,
  against: { kind: "standard" },
  tab: "surfaces",
  sheet: false,
  settled: false,
  notice: null,

  goToPreset: (id) => set({ preset: { id, nonce: ++nonce }, activePreset: id }),
  setActivePreset: (activePreset) => set({ activePreset }),
  setVeil: (veil) => set({ veil }),
  setReady: (ready) => set({ ready }),
  setFailure: (failure) => set({ failure }),
  retry: () => set((s) => ({ failure: null, ready: false, attempt: s.attempt + 1 })),
  setCompare: (compare) => set({ compare }),
  setSplit: (split) => set({ split: Math.min(SPLIT_MAX, Math.max(SPLIT_MIN, split)) }),
  setAgainst: (against) => set({ against }),
  setTab: (tab) => set({ tab }),
  setSheet: (sheet) => set({ sheet }),
  setSettled: (settled) => set({ settled }),
  notify: (text) => set({ notice: text ? { text, nonce: ++nonce } : null }),
}));
