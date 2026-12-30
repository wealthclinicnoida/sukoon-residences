/**
 * Transient /explore state shared between the WebGL stage and the DOM overlays.
 * Nothing here persists: the URL (see lib/routes.ts) is the durable state, this
 * store only carries what the canvas and the HUD need to tell each other.
 */
import { create } from "zustand";
import type { CameraShot } from "@/data/types";
import type { LevelId, ZoneId } from "@/data/ids";
import { defaultExteriorMood, type ExteriorMoodId } from "@/data/tours";
import type { WeatherId } from "@/data/weather-options";

export interface Heading {
  yaw: number;
  pitch: number;
  fov: number;
  /** Horizontal field of view, for the minimap's view cone. */
  hfov: number;
}

interface ExploreStore {
  mood: ExteriorMoodId;
  /** Clear / Mist / Rain presentation, shared by the exterior and the tours. */
  weather: WeatherId;
  zone: ZoneId;
  /** Level highlighted from the level rail (hover or focus). */
  hoverLevel: LevelId | null;
  /** Exterior hotspot whose card is open. */
  hotspot: string | null;
  /** Camera fly-to request; the nonce makes repeated requests to the same shot fire. */
  flight: { shot: CameraShot; nonce: number } | null;
  /** Cutaway room under the pointer. */
  hoverRoom: string | null;

  heading: Heading;
  guided: boolean;
  pin: string | null;
  /** Look request from the HUD (compass click, pin focus). */
  look: { yaw: number; pitch?: number; nonce: number } | null;

  /** Full-screen fade used for mode changes and portal transitions. */
  veil: boolean;
  /** Zoom request from the HUD (+ / − buttons): multiplies the field of view. */
  zoom: { factor: number; nonce: number } | null;
  /** True once the current scene has rendered a frame. */
  ready: boolean;
  /** Why the 3D view is unavailable: context lost, renderer error, or none. */
  failure: "lost" | "error" | null;
  /** Bumped by "Reload 3D view" so the canvas remounts fresh. */
  attempt: number;
  /**
   * Photoreal render or the Live 3D model, for views that have a supplied render
   * (lib/renders.ts). Views without one always run Live 3D, whatever this says.
   */
  presentation: Presentation;
  /** Bumped when a supplied render fails to load, so the page re-checks what it can show. */
  renderFaults: number;

  setMood: (mood: ExteriorMoodId) => void;
  setWeather: (weather: WeatherId) => void;
  setZone: (zone: ZoneId) => void;
  setHoverLevel: (level: LevelId | null) => void;
  setHotspot: (id: string | null) => void;
  flyTo: (shot: CameraShot) => void;
  setHoverRoom: (id: string | null) => void;
  setHeading: (heading: Heading) => void;
  setGuided: (on: boolean) => void;
  setPin: (id: string | null) => void;
  lookAt: (yaw: number, pitch?: number) => void;
  setVeil: (on: boolean) => void;
  zoomBy: (factor: number) => void;
  setReady: (ready: boolean) => void;
  setFailure: (failure: "lost" | "error" | null) => void;
  retry: () => void;
  setPresentation: (presentation: Presentation) => void;
  noteRenderFault: () => void;
}

export type Presentation = "render" | "live";

let nonce = 0;

export const useExploreStore = create<ExploreStore>()((set) => ({
  mood: defaultExteriorMood,
  weather: "clear",
  zone: "all",
  hoverLevel: null,
  hotspot: null,
  flight: null,
  hoverRoom: null,
  heading: { yaw: 0, pitch: 0, fov: 70, hfov: 100 },
  guided: false,
  pin: null,
  look: null,
  veil: false,
  zoom: null,
  ready: false,
  failure: null,
  attempt: 0,
  presentation: "render",
  renderFaults: 0,

  setMood: (mood) => set({ mood }),
  setWeather: (weather) => set({ weather }),
  setZone: (zone) => set({ zone }),
  setHoverLevel: (hoverLevel) => set({ hoverLevel }),
  setHotspot: (hotspot) => set({ hotspot }),
  flyTo: (shot) => set({ flight: { shot, nonce: ++nonce } }),
  setHoverRoom: (hoverRoom) => set({ hoverRoom }),
  setHeading: (heading) => set({ heading }),
  setGuided: (guided) => set({ guided }),
  setPin: (pin) => set({ pin }),
  lookAt: (yaw, pitch) => set({ look: { yaw, pitch, nonce: ++nonce } }),
  setVeil: (veil) => set({ veil }),
  zoomBy: (factor) => set({ zoom: { factor, nonce: ++nonce } }),
  setReady: (ready) => set({ ready }),
  setFailure: (failure) => set({ failure }),
  retry: () => set((s) => ({ failure: null, ready: false, attempt: s.attempt + 1 })),
  // The incoming view reports `ready` itself once it has drawn (canvas frame or image load).
  setPresentation: (presentation) => set((s) => (s.presentation === presentation ? s : { presentation, ready: false })),
  noteRenderFault: () => set((s) => ({ renderFaults: s.renderFaults + 1, ready: false })),
}));
