/**
 * Client state shared across the platform: the active Decor Studio design with
 * undo/redo, saved designs, the residence comparison list and user preferences.
 *
 * Persistence uses localStorage with `skipHydration`, so the server render and the
 * first client render always match. <StoreHydration /> rehydrates after mount;
 * read `hasHydrated` before showing persisted values such as the saved-design count.
 */
import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import {
  getTheme,
  standardConfig,
  standardLayers,
  type AccentId,
  type DesignConfig,
  type LayerKey,
  type ThemeId,
  type TimeOfDay,
} from "@/data/customizer";
import type { StudioRoomId } from "@/data/ids";
import { decodeDesign, encodeDesign } from "@/lib/design-code";
import type { AreaUnit } from "@/lib/format";
import { kelvinRange } from "@/lib/tokens";

export interface SavedDesign {
  id: string;
  name: string;
  config: DesignConfig;
  createdAt: number;
  updatedAt: number;
}

export interface Preferences {
  /** Ambient soundscape. Muted by default; only a user gesture turns it on. */
  audioEnabled: boolean;
  areaUnit: AreaUnit;
}

const HISTORY_LIMIT = 60;
export const MAX_COMPARE = 3;

interface SanctuaryState {
  design: DesignConfig;
  past: DesignConfig[];
  future: DesignConfig[];
  /** Design before a continuous gesture (slider drag) began; committed as one undo step. */
  gestureStart: DesignConfig | null;
  savedDesigns: SavedDesign[];
  compareUnitIds: string[];
  preferences: Preferences;
  hasHydrated: boolean;
  savedDrawerOpen: boolean;
  commandPaletteOpen: boolean;

  setLayer: <K extends LayerKey>(layer: K, value: DesignConfig[K]) => void;
  toggleAccent: (id: AccentId) => void;
  setTimeOfDay: (time: TimeOfDay) => void;
  /** Pass `transient: true` while dragging; the final call without it records one undo step. */
  setKelvin: (kelvin: number, transient?: boolean) => void;
  applyTheme: (id: ThemeId) => void;
  resetToStandard: () => void;
  /** Replace the design (from a share link or saved preset) as one undo step. */
  loadDesign: (config: DesignConfig) => void;
  setRoom: (room: StudioRoomId) => void;
  setUnit: (unitId: string | null) => void;
  undo: () => void;
  redo: () => void;

  saveDesign: (name: string) => string;
  renameDesign: (id: string, name: string) => void;
  deleteDesign: (id: string) => void;
  restoreDesign: (id: string) => void;

  toggleCompareUnit: (unitId: string) => void;
  clearCompare: () => void;

  setPreference: <K extends keyof Preferences>(key: K, value: Preferences[K]) => void;
  setSavedDrawerOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
}

/** Round-trips a config through the share-code codec; anything invalid falls back to Standard. */
export function sanitizeDesign(raw: unknown): DesignConfig {
  try {
    return decodeDesign(encodeDesign(raw as DesignConfig)) ?? standardConfig;
  } catch {
    return standardConfig;
  }
}

const clampKelvin = (k: number) => Math.min(kelvinRange.max, Math.max(kelvinRange.min, Math.round(k / kelvinRange.step) * kelvinRange.step));

const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `d-${Date.now().toString(36)}`);

/** Prerender has no browser storage; Node's global `localStorage` stub only warns. */
const serverStorage: StateStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

export const useSanctuaryStore = create<SanctuaryState>()(
  persist(
    (set, get) => {
      /** Apply a change to the design and record the previous design as one undo step. */
      const commit = (next: (d: DesignConfig) => DesignConfig) =>
        set((s) => {
          const before = s.gestureStart ?? s.design;
          return {
            design: next(s.design),
            past: [...s.past, before].slice(-HISTORY_LIMIT),
            future: [],
            gestureStart: null,
          };
        });

      return {
        design: standardConfig,
        past: [],
        future: [],
        gestureStart: null,
        savedDesigns: [],
        compareUnitIds: [],
        preferences: { audioEnabled: false, areaUnit: "sqft" },
        hasHydrated: false,
        savedDrawerOpen: false,
        commandPaletteOpen: false,

        setLayer: (layer, value) => commit((d) => ({ ...d, [layer]: value, theme: null })),
        toggleAccent: (id) => commit((d) => ({ ...d, accents: { ...d.accents, [id]: !d.accents[id] }, theme: null })),
        setTimeOfDay: (timeOfDay) => commit((d) => ({ ...d, timeOfDay })),
        setKelvin: (kelvin, transient = false) => {
          if (transient) {
            set((s) => ({ gestureStart: s.gestureStart ?? s.design, design: { ...s.design, kelvin: clampKelvin(kelvin) } }));
          } else {
            commit((d) => ({ ...d, kelvin: clampKelvin(kelvin) }));
          }
        },
        applyTheme: (id) => commit((d) => ({ ...d, ...getTheme(id).layers, theme: id })),
        resetToStandard: () => commit((d) => ({ ...d, ...standardLayers, theme: null })),
        loadDesign: (config) => commit(() => sanitizeDesign(config)),
        setRoom: (room) => set((s) => ({ design: { ...s.design, room } })),
        setUnit: (unitId) => set((s) => ({ design: { ...s.design, unitId } })),

        undo: () =>
          set((s) => {
            const previous = s.past.at(-1);
            if (!previous) return s;
            // Room and unit are navigation (setRoom/setUnit keep no history): undo leaves them where they are.
            return {
              design: { ...previous, room: s.design.room, unitId: s.design.unitId },
              past: s.past.slice(0, -1),
              future: [s.design, ...s.future].slice(0, HISTORY_LIMIT),
              gestureStart: null,
            };
          }),
        redo: () =>
          set((s) => {
            const [next, ...rest] = s.future;
            if (!next) return s;
            return {
              design: { ...next, room: s.design.room, unitId: s.design.unitId },
              past: [...s.past, s.design].slice(-HISTORY_LIMIT),
              future: rest,
              gestureStart: null,
            };
          }),

        saveDesign: (name) => {
          const id = newId();
          const now = Date.now();
          const entry: SavedDesign = { id, name: name.trim() || "Untitled Sanctuary", config: get().design, createdAt: now, updatedAt: now };
          set((s) => ({ savedDesigns: [entry, ...s.savedDesigns] }));
          return id;
        },
        renameDesign: (id, name) =>
          set((s) => ({ savedDesigns: s.savedDesigns.map((d) => (d.id === id ? { ...d, name: name.trim() || d.name, updatedAt: Date.now() } : d)) })),
        deleteDesign: (id) => set((s) => ({ savedDesigns: s.savedDesigns.filter((d) => d.id !== id) })),
        restoreDesign: (id) => {
          const saved = get().savedDesigns.find((d) => d.id === id);
          if (saved) get().loadDesign(saved.config);
        },

        toggleCompareUnit: (unitId) =>
          set((s) => {
            const id = unitId.toLowerCase();
            if (s.compareUnitIds.includes(id)) return { compareUnitIds: s.compareUnitIds.filter((u) => u !== id) };
            return { compareUnitIds: [...s.compareUnitIds, id].slice(-MAX_COMPARE) };
          }),
        clearCompare: () => set({ compareUnitIds: [] }),

        setPreference: (key, value) => set((s) => ({ preferences: { ...s.preferences, [key]: value } })),
        setSavedDrawerOpen: (savedDrawerOpen) => set({ savedDrawerOpen }),
        setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
      };
    },
    {
      name: "sukoon-sanctuary",
      version: 1,
      storage: createJSONStorage(() => (typeof window === "undefined" ? serverStorage : window.localStorage)),
      skipHydration: true,
      partialize: (s) => ({
        design: s.design,
        savedDesigns: s.savedDesigns,
        compareUnitIds: s.compareUnitIds,
        // Audio never auto-resumes on a new visit: browsers require a fresh gesture.
        preferences: { ...s.preferences, audioEnabled: false },
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<SanctuaryState>;
        return {
          ...current,
          design: sanitizeDesign(p.design ?? current.design),
          savedDesigns: Array.isArray(p.savedDesigns) ? p.savedDesigns.map((d) => ({ ...d, config: sanitizeDesign(d.config) })) : [],
          compareUnitIds: Array.isArray(p.compareUnitIds) ? p.compareUnitIds.slice(0, MAX_COMPARE) : [],
          preferences: { ...current.preferences, ...(p.preferences ?? {}), audioEnabled: false },
        };
      },
      onRehydrateStorage: () => () => {
        useSanctuaryStore.setState({ hasHydrated: true });
      },
    },
  ),
);

/** Count of saved designs, 0 until hydrated (keeps the header badge hydration-safe). */
export const useSavedCount = () => useSanctuaryStore((s) => (s.hasHydrated ? s.savedDesigns.length : 0));
export const useCanUndo = () => useSanctuaryStore((s) => s.past.length > 0);
export const useCanRedo = () => useSanctuaryStore((s) => s.future.length > 0);
