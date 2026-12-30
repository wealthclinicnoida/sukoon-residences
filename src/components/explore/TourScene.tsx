"use client";

import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { ArrowUpRight, Plus } from "lucide-react";
import { Suspense, useCallback, useEffect, useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import type { TourSceneId } from "@/data/ids";
import { getTourScene, guidedTourOrder, viewAnglesTo, type LightingMood, type ScenePortal, type TourScene as TourSceneData } from "@/data/tours";
import { normaliseDeg } from "@/lib/format";
import type { ExploreState } from "@/lib/routes";
import { cachedGeometry } from "@/components/three/geometry";
import { HimalayanRidges } from "@/components/three/HimalayanRidges";
import { MoodRig } from "@/components/three/MoodRig";
import { ProceduralEnvironment } from "@/components/three/ProceduralEnvironment";
import { SkyDome } from "@/components/three/SkyDome";
import { SceneHtml } from "@/components/three/SceneHtml";
import { PostEffects } from "@/components/three/PostEffects";
import { RainEffect } from "@/components/three/RainEffect";
import { WeatherRig } from "@/components/three/WeatherRig";
import { VALLEY_FLOOR } from "@/lib/site-terrain";
import { useExploreStore } from "./explore-store";
import { floorY } from "./residence/layout";
import { ShowResidence } from "./residence/ShowResidence";

export const FOV_MIN = 35;
export const FOV_MAX = 85;
const PITCH_LIMIT = 60;
const ARRIVAL_FOV = 14;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const rad = THREE.MathUtils.degToRad;
/** Signed shortest turn from a to b, degrees. */
const turn = (a: number, b: number) => ((((b - a) % 360) + 540) % 360) - 180;

function stopGuided() {
  const s = useExploreStore.getState();
  if (s.guided) s.setGuided(false);
}

interface LookState {
  yaw: number;
  pitch: number;
  fov: number;
  targetFov: number;
  vy: number;
  vp: number;
  dragging: boolean;
  look: { fromYaw: number; fromPitch: number; dYaw: number; toPitch: number; t: number; duration: number } | null;
  guided: { t: number; fromYaw: number; done: boolean } | null;
  departing: boolean;
  publishIn: number;
  published: { yaw: number; pitch: number; fov: number; aspect: number };
}

interface LookRigProps {
  scene: TourSceneData;
  reducedMotion: boolean;
  go: (next: ExploreState) => void;
  /** Hands the portal-departure routine to the markers (null on unmount). */
  registerDepart: (fn: ((portal: ScenePortal) => void) | null) => void;
}

/**
 * Seated or standing 360° camera at the scene's eye point. Drag (mouse or one
 * finger) to look with inertia, wheel or pinch to change the field of view,
 * arrow keys and +/− from the keyboard. The guided tour sweeps each room and
 * walks on; any drag, wheel or key stops it at once.
 */
function LookRig({ scene, reducedMotion, go, registerDepart }: LookRigProps) {
  const get = useThree((s) => s.get);
  const st = useRef<LookState>({
    yaw: scene.initialView.yaw,
    pitch: scene.initialView.pitch,
    fov: scene.initialView.fov + (reducedMotion ? 0 : ARRIVAL_FOV),
    targetFov: scene.initialView.fov,
    vy: 0,
    vp: 0,
    dragging: false,
    look: null,
    guided: null,
    departing: false,
    publishIn: 0,
    published: { yaw: NaN, pitch: NaN, fov: NaN, aspect: NaN },
  });
  const look = useExploreStore((s) => s.look);
  const zoom = useExploreStore((s) => s.zoom);
  const handledLook = useRef(look?.nonce ?? 0);
  const handledZoom = useRef(zoom?.nonce ?? 0);

  // Place the camera at the eye point for this room.
  useLayoutEffect(() => {
    const cam = get().camera as THREE.PerspectiveCamera;
    const fy = floorY(scene.level);
    cam.position.set(scene.eye.x, fy + scene.eye.h, scene.eye.y);
    cam.rotation.order = "YXZ";
    cam.near = 0.05;
    cam.far = 6000;
    cam.fov = st.current.fov;
    cam.updateProjectionMatrix();
  }, [get, scene]);

  // Portals: turn toward the doorway and dolly in while the veil closes.
  useEffect(() => {
    registerDepart((portal) => {
      const s = st.current;
      if (s.departing) return;
      stopGuided();
      if (!reducedMotion) {
        const a = viewAnglesTo(scene, portal.door);
        s.look = { fromYaw: s.yaw, fromPitch: s.pitch, dYaw: turn(s.yaw, a.yaw), toPitch: 0, t: 0, duration: 0.5 };
        s.targetFov = Math.max(FOV_MIN - 8, s.fov * 0.66);
        s.departing = true;
      }
      go({ view: "scene", scene: portal.to });
    });
    return () => registerDepart(null);
  }, [registerDepart, scene, reducedMotion, go]);

  useEffect(() => {
    if (!look || look.nonce === handledLook.current) return;
    handledLook.current = look.nonce;
    const s = st.current;
    const toPitch = look.pitch ?? s.pitch;
    s.vy = s.vp = 0;
    if (reducedMotion) {
      s.yaw = normaliseDeg(look.yaw);
      s.pitch = clamp(toPitch, -PITCH_LIMIT, PITCH_LIMIT);
      return;
    }
    s.look = { fromYaw: s.yaw, fromPitch: s.pitch, dYaw: turn(s.yaw, look.yaw), toPitch: clamp(toPitch, -PITCH_LIMIT, PITCH_LIMIT), t: 0, duration: 0.7 };
  }, [look, reducedMotion]);

  useEffect(() => {
    if (!zoom || zoom.nonce === handledZoom.current) return;
    handledZoom.current = zoom.nonce;
    const s = st.current;
    s.targetFov = clamp(s.targetFov * zoom.factor, FOV_MIN, FOV_MAX);
  }, [zoom]);

  // Pointer, wheel and keyboard input on the canvas.
  useEffect(() => {
    const el = get().gl.domElement;
    const s = st.current;
    const pointers = new Map<number, { x: number; y: number; t: number }>();
    let pinchFrom = 0;
    let pinchFov = 0;
    const spread = () => {
      const [a, b] = [...pointers.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };

    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      el.setPointerCapture?.(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp });
      s.dragging = true;
      s.vy = s.vp = 0;
      s.look = null;
      stopGuided();
      if (pointers.size === 2) {
        pinchFrom = spread();
        pinchFov = s.targetFov;
      }
    };
    const move = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      if (pointers.size === 1) {
        const degPerPx = s.fov / Math.max(1, el.clientHeight);
        const dYaw = -(e.clientX - p.x) * degPerPx;
        const dPitch = (e.clientY - p.y) * degPerPx;
        s.yaw += dYaw;
        s.pitch = clamp(s.pitch + dPitch, -PITCH_LIMIT, PITCH_LIMIT);
        const dt = Math.max(8, e.timeStamp - p.t) / 1000;
        s.vy = s.vy * 0.4 + (dYaw / dt) * 0.6;
        s.vp = s.vp * 0.4 + (dPitch / dt) * 0.6;
      }
      p.x = e.clientX;
      p.y = e.clientY;
      p.t = e.timeStamp;
      if (pointers.size === 2 && pinchFrom > 0) {
        s.targetFov = clamp((pinchFov * pinchFrom) / Math.max(1, spread()), FOV_MIN, FOV_MAX);
        s.fov = s.targetFov;
      }
    };
    const up = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId);
      pointers.delete(e.pointerId);
      // A pointer that stopped before release carries no fling.
      if (p && e.timeStamp - p.t > 80) s.vy = s.vp = 0;
      if (pointers.size < 2) pinchFrom = 0;
      if (pointers.size === 0) s.dragging = false;
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      stopGuided();
      s.targetFov = clamp(s.targetFov * Math.exp(e.deltaY * 0.0011), FOV_MIN, FOV_MAX);
    };
    const key = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const onStage = !target || target === document.body || target.dataset?.stage === "true";
      if (!onStage || e.altKey || e.metaKey || e.ctrlKey) return;
      const step = e.shiftKey ? 15 : 5;
      switch (e.key) {
        case "ArrowLeft":
          s.yaw -= step;
          break;
        case "ArrowRight":
          s.yaw += step;
          break;
        case "ArrowUp":
          s.pitch = clamp(s.pitch + step, -PITCH_LIMIT, PITCH_LIMIT);
          break;
        case "ArrowDown":
          s.pitch = clamp(s.pitch - step, -PITCH_LIMIT, PITCH_LIMIT);
          break;
        case "+":
        case "=":
          s.targetFov = clamp(s.targetFov * 0.88, FOV_MIN, FOV_MAX);
          break;
        case "-":
        case "_":
          s.targetFov = clamp(s.targetFov / 0.88, FOV_MIN, FOV_MAX);
          break;
        default:
          return;
      }
      e.preventDefault();
      s.look = null;
      s.vy = s.vp = 0;
      stopGuided();
    };

    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("keydown", key);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", key);
    };
  }, [get]);

  useFrame(({ camera, size }, delta) => {
    const s = st.current;
    const store = useExploreStore.getState();

    // Guided tour: sweep this room, then walk on to the next.
    if (store.guided && !s.dragging && !s.departing) {
      if (!s.guided) s.guided = { t: 0, fromYaw: s.yaw, done: false };
      const g = s.guided;
      g.t += delta;
      const k = Math.min(1, g.t / scene.guided.dwellSeconds);
      if (!reducedMotion) {
        s.yaw = g.fromYaw + scene.guided.sweepDeg * ease(k);
        s.pitch += (scene.initialView.pitch - s.pitch) * (1 - Math.exp(-delta * 1.2));
      }
      if (k >= 1 && !g.done) {
        g.done = true;
        const i = guidedTourOrder.indexOf(scene.id);
        const next: TourSceneId | undefined = guidedTourOrder[i + 1];
        if (next) {
          s.departing = !reducedMotion;
          if (!reducedMotion) s.targetFov = Math.max(FOV_MIN - 8, s.fov * 0.72);
          go({ view: "scene", scene: next });
        } else {
          store.setGuided(false);
        }
      }
    } else if (!store.guided) {
      s.guided = null;
    }

    if (s.look) {
      const l = s.look;
      l.t = Math.min(1, l.t + delta / l.duration);
      const k = ease(l.t);
      s.yaw = l.fromYaw + l.dYaw * k;
      s.pitch = l.fromPitch + (l.toPitch - l.fromPitch) * k;
      if (l.t >= 1) s.look = null;
    } else if (!s.dragging && !reducedMotion && (Math.abs(s.vy) > 0.05 || Math.abs(s.vp) > 0.05)) {
      s.yaw += s.vy * delta;
      s.pitch = clamp(s.pitch + s.vp * delta, -PITCH_LIMIT, PITCH_LIMIT);
      const decay = Math.exp(-delta * 4.5);
      s.vy *= decay;
      s.vp *= decay;
    } else if (!s.dragging) {
      s.vy = s.vp = 0;
    }

    s.yaw = normaliseDeg(s.yaw);
    s.fov += (s.targetFov - s.fov) * (reducedMotion ? 1 : 1 - Math.exp(-delta * (s.departing ? 4 : 5)));

    const cam = camera as THREE.PerspectiveCamera;
    cam.rotation.set(rad(s.pitch), -rad(s.yaw), 0, "YXZ");
    if (Math.abs(cam.fov - s.fov) > 0.01) {
      cam.fov = s.fov;
      cam.updateProjectionMatrix();
    }

    s.publishIn -= delta;
    const aspect = size.width / Math.max(1, size.height);
    const p = s.published;
    if (s.publishIn <= 0 && (Math.abs(turn(p.yaw, s.yaw)) > 0.3 || Math.abs(p.pitch - s.pitch) > 0.3 || Math.abs(p.fov - s.fov) > 0.3 || p.aspect !== aspect || Number.isNaN(p.yaw))) {
      s.publishIn = 1 / 20;
      s.published = { yaw: s.yaw, pitch: s.pitch, fov: s.fov, aspect };
      const hfov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(rad(s.fov) / 2) * aspect));
      store.setHeading({ yaw: s.yaw, pitch: s.pitch, fov: s.fov, hfov });
    }
  });

  return null;
}

/* ------------------------------------------------------------------ */
/* Doors and info pins                                                 */
/* ------------------------------------------------------------------ */

function Markers({ scene, onPortal }: { scene: TourSceneData; onPortal: (p: ScenePortal) => void }) {
  const pin = useExploreStore((s) => s.pin);
  const setPin = useExploreStore((s) => s.setPin);
  const lookAt = useExploreStore((s) => s.lookAt);
  const fy = floorY(scene.level);
  return (
    <group>
      {scene.portals.map((p) => {
        const h = p.kind === "stair" ? 1.0 : p.kind === "slider" ? 1.25 : 1.4;
        return (
          <SceneHtml key={p.to} position={[p.door.x, fy + h, p.door.y]}>
            <button type="button" className="beacon beacon-portal" onClick={() => onPortal(p)} aria-label={`Go to ${p.label}`}>
              <span className="beacon-dot">
                <ArrowUpRight className="size-4" strokeWidth={1.4} aria-hidden="true" />
              </span>
              <span className="beacon-label">{p.label}</span>
            </button>
          </SceneHtml>
        );
      })}
      {scene.pins.map((info) => (
        <SceneHtml key={info.id} position={[info.at.x, fy + info.at.h, info.at.y]}>
          <button
            type="button"
            className="beacon beacon-pin"
            data-active={pin === info.id ? "true" : undefined}
            aria-pressed={pin === info.id}
            aria-label={`About the ${info.title.toLowerCase()}`}
            onClick={() => {
              if (pin === info.id) {
                setPin(null);
                return;
              }
              setPin(info.id);
              const a = viewAnglesTo(scene, info.at);
              lookAt(a.yaw, a.pitch);
            }}
          >
            <span className="beacon-dot">
              <Plus className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
            </span>
            <span className="beacon-label">{info.title}</span>
          </button>
        </SceneHtml>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Optional equirectangular photography                                */
/* ------------------------------------------------------------------ */

function Panorama({ scene, url }: { scene: TourSceneData; url: string }) {
  const texture = useLoader(THREE.TextureLoader, url);
  // Mirrored sphere: the photo reads correctly from inside. Its centre column faces west
  // until rotated, so turn it to put the photograph's north on plan north.
  const geometry = cachedGeometry("panorama-sphere", () => new THREE.SphereGeometry(60, 72, 36).scale(-1, 1, 1));
  const fy = floorY(scene.level);
  return (
    <mesh position={[scene.eye.x, fy + scene.eye.h, scene.eye.y]} rotation-y={rad(270 - (scene.panoramaNorthYaw ?? 0))} geometry={geometry} renderOrder={-5}>
      <meshBasicMaterial
        ref={(m) => {
          if (m?.map && m.map.colorSpace !== THREE.SRGBColorSpace) {
            m.map.colorSpace = THREE.SRGBColorSpace;
            m.map.needsUpdate = true;
          }
        }}
        map={texture}
        toneMapped={false}
        fog={false}
      />
    </mesh>
  );
}

/* ------------------------------------------------------------------ */

interface TourSceneProps {
  sceneId: TourSceneId;
  mood: LightingMood;
  reducedMotion: boolean;
  go: (next: ExploreState) => void;
}

const BOTH_LEVELS = ["sky-villa-lower", "sky-villa-upper"] as const;

/** The valley floor in the tour frame (villa floor at 0, world y 22.6). */
const TOUR_VALLEY = VALLEY_FLOOR - 22.6;
/** Rain never falls inside the villa (under its roof) or the building around it. */
const TOUR_RAIN_EXCLUDE = { min: [-2.2, -30, -3.4] as [number, number, number], max: [36.6, 8.2, 27] as [number, number, number] };
const TOUR_RAIN_BOX: [number, number, number] = [60, 36, 60];
const TOUR_ATMOSPHERE = { base: TOUR_VALLEY, densityScale: 0.85, falloff: 0.055, decks: [10, 34] as [number, number], skyFog: 0.3, droplets: true, glassNear: 14 };

export function TourScene({ sceneId, mood, reducedMotion, go }: TourSceneProps) {
  const scene = getTourScene(sceneId);
  const departRef = useRef<((portal: ScenePortal) => void) | null>(null);
  const registerDepart = useCallback((fn: ((portal: ScenePortal) => void) | null) => {
    departRef.current = fn;
  }, []);
  const residence = <ShowResidence levels={[...BOTH_LEVELS]} enclosed />;
  const weather = useExploreStore((s) => s.weather);
  return (
    <>
      <WeatherRig weather={weather} still={reducedMotion} />
      <MoodRig mood={mood} fogScale={0.35} shadowCentre={[8.5, 3.4, 7]} shadowExtent={16} />
      <SkyDome />
      <HimalayanRidges floor={TOUR_VALLEY} mistInner={40} inner={false} outer={false} mist={false} />
      <ProceduralEnvironment mood={mood} interior />
      <RainEffect exclude={TOUR_RAIN_EXCLUDE} box={TOUR_RAIN_BOX} />
      <PostEffects moodId={mood.id} atmosphere={TOUR_ATMOSPHERE} />
      {scene.equirectangularUrl ? (
        <Suspense fallback={residence}>
          <Panorama scene={scene} url={scene.equirectangularUrl} />
        </Suspense>
      ) : (
        residence
      )}
      <LookRig key={scene.id} scene={scene} reducedMotion={reducedMotion} go={go} registerDepart={registerDepart} />
      <Markers key={`markers-${scene.id}`} scene={scene} onPortal={(p) => departRef.current?.(p)} />
    </>
  );
}
