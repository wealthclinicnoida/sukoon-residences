"use client";

import { OrbitControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useEffectEvent, useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type { LevelId } from "@/data/ids";
import { getLevel } from "@/data/residences";
import type { CameraShot } from "@/data/types";
import { exteriorHomeShot, exteriorHotspots, isolationZones, orbitShot, type LightingMood } from "@/data/tours";
import { HimalayanRidges } from "@/components/three/HimalayanRidges";
import { MoodRig } from "@/components/three/MoodRig";
import { ProceduralEnvironment } from "@/components/three/ProceduralEnvironment";
import { SkyDome } from "@/components/three/SkyDome";
import { SceneHtml } from "@/components/three/SceneHtml";
import { PostEffects } from "@/components/three/PostEffects";
import { RainEffect } from "@/components/three/RainEffect";
import { ValleyContext } from "@/components/three/ValleyContext";
import { WeatherRig } from "@/components/three/WeatherRig";
import { useExploreStore } from "../explore-store";
import { Building } from "./Building";
import { levelAtHeight, liveFade, liveLift } from "./isolation";
import { VALLEY_FLOOR } from "@/lib/site-terrain";
import { Landscape } from "./Landscape";

/** Camera framing for a floor plate: from the north-north-west, looking down onto the slab. */
export function levelShot(level: LevelId): CameraShot {
  const e = getLevel(level).elevationM;
  return orbitShot([0, e + 1.7, -4], 330, 58, 30);
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const TARGET_MIN = new THREE.Vector3(-45, 0.6, -60);
const TARGET_MAX = new THREE.Vector3(45, 40, 45);

interface Flight {
  fromPos: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toPos: THREE.Vector3;
  toTarget: THREE.Vector3;
  t: number;
  duration: number;
}

function CameraRig({ focus, reducedMotion }: { focus: LevelId | null; reducedMotion: boolean }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const get = useThree((s) => s.get);
  const flight = useRef<Flight | null>(null);
  const initialFocus = useRef(focus);
  const request = useExploreStore((s) => s.flight);

  const start = useEffectEvent((shot: CameraShot, duration = 1.8) => {
    const c = controls.current;
    if (!c) return;
    const cam = get().camera;
    const toPos = new THREE.Vector3(...shot.position);
    const toTarget = new THREE.Vector3(...shot.target);
    if (reducedMotion) {
      cam.position.copy(toPos);
      c.target.copy(toTarget);
      c.update();
      flight.current = null;
      return;
    }
    flight.current = { fromPos: cam.position.clone(), fromTarget: c.target.clone(), toPos, toTarget, t: 0, duration };
  });

  // Opening shot (and fov) when the exterior mounts.
  useLayoutEffect(() => {
    const cam = get().camera as THREE.PerspectiveCamera;
    cam.fov = 38;
    cam.near = 0.5;
    cam.far = 6000;
    cam.updateProjectionMatrix();
    const shot = initialFocus.current ? levelShot(initialFocus.current) : exteriorHomeShot;
    cam.position.set(...shot.position);
    const c = controls.current;
    if (c) {
      c.target.set(...shot.target);
      c.update();
    }
  }, [get]);

  // Level focus changes fly the camera; leaving a level returns to the home shot.
  const lastFocus = useRef(focus);
  useEffect(() => {
    if (lastFocus.current === focus) return;
    lastFocus.current = focus;
    start(focus ? levelShot(focus) : exteriorHomeShot);
  }, [focus]);

  // Requests made before this scene mounted (an earlier visit) are not replayed.
  const handled = useRef(request?.nonce ?? 0);
  useEffect(() => {
    if (!request || request.nonce === handled.current) return;
    handled.current = request.nonce;
    start(request.shot);
  }, [request]);

  // A drag, pinch or wheel takes over from any flight immediately.
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const cancel = () => {
      flight.current = null;
    };
    const clamp = () => {
      c.target.clamp(TARGET_MIN, TARGET_MAX);
    };
    c.addEventListener("start", cancel);
    c.addEventListener("change", clamp);
    return () => {
      c.removeEventListener("start", cancel);
      c.removeEventListener("change", clamp);
    };
  }, []);

  useFrame(({ camera }, delta) => {
    const f = flight.current;
    const c = controls.current;
    if (!f || !c) return;
    f.t = Math.min(1, f.t + delta / f.duration);
    const k = ease(f.t);
    camera.position.lerpVectors(f.fromPos, f.toPos, k);
    c.target.lerpVectors(f.fromTarget, f.toTarget, k);
    c.update();
    if (f.t >= 1) flight.current = null;
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.55}
      zoomSpeed={0.8}
      panSpeed={0.6}
      minDistance={16}
      maxDistance={190}
      minPolarAngle={0.12}
      maxPolarAngle={Math.PI / 2 - 0.08}
      screenSpacePanning={false}
      touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Hotspots                                                            */
/* ------------------------------------------------------------------ */

const HOTSPOT_LEVELS = exteriorHotspots.map((h) => levelAtHeight(h.position[1]));

function Hotspots() {
  const groups = useRef<(THREE.Group | null)[]>([]);
  const beacons = useRef<(HTMLButtonElement | null)[]>([]);
  const setHotspot = useExploreStore((s) => s.setHotspot);
  const flyTo = useExploreStore((s) => s.flyTo);
  const active = useExploreStore((s) => s.hotspot);

  useFrame(({ camera }) => {
    const { zone } = useExploreStore.getState();
    const zoneLevels = zone === "all" ? null : isolationZones.find((z) => z.id === zone)?.levels;
    exteriorHotspots.forEach((h, i) => {
      const level = HOTSPOT_LEVELS[i];
      const g = groups.current[i];
      if (g) g.position.y = liveLift[level];
      const el = beacons.current[i];
      if (!el) return;
      // Beacons sit on the north face: hide them when the camera is behind the building or the zone is isolated away.
      const facing = camera.position.z < h.position[2] + 8;
      const inZone = !zoneLevels || zoneLevels.includes(level);
      const visible = facing && inZone && liveFade[level] > 0.5;
      const value = visible ? "1" : "0";
      if (el.dataset.visible !== value) {
        el.dataset.visible = value;
        el.tabIndex = visible ? 0 : -1;
        el.setAttribute("aria-hidden", visible ? "false" : "true");
      }
    });
  });

  return (
    <group>
      {exteriorHotspots.map((h, i) => (
        <group
          key={h.id}
          ref={(g) => {
            groups.current[i] = g;
          }}
        >
          <SceneHtml position={h.position as [number, number, number]}>
            <button
              ref={(el) => {
                beacons.current[i] = el;
              }}
              type="button"
              data-visible="1"
              data-active={active === h.id ? "true" : undefined}
              onClick={() => {
                setHotspot(h.id);
                flyTo(h.shot);
              }}
              className="beacon group/beacon relative flex items-center"
              aria-label={`${h.index}. ${h.label}: ${h.caption}`}
            >
              <span className="beacon-dot spec">{h.index}</span>
              <span className="beacon-label">{h.label}</span>
            </button>
          </SceneHtml>
        </group>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ */

/** The covered volume (under the slabs and roofs) where no rain falls. */
const RAIN_EXCLUDE = { min: [-19.6, -4, -17.4] as [number, number, number], max: [19.6, 31.8, 13.4] as [number, number, number] };
const ATMOSPHERE = { base: VALLEY_FLOOR, densityScale: 0.85, falloff: 0.055, decks: [10, 34] as [number, number], skyFog: 0.3 };

export function ExteriorScene({ mood, focus, reducedMotion }: { mood: LightingMood; focus: LevelId | null; reducedMotion: boolean }) {
  const weather = useExploreStore((s) => s.weather);
  return (
    <>
      <WeatherRig weather={weather} still={reducedMotion} />
      <MoodRig mood={mood} fogScale={0.35} shadowCentre={[0, 12, -6]} shadowExtent={48} />
      <SkyDome />
      <HimalayanRidges floor={VALLEY_FLOOR} mistInner={90} inner={false} outer={false} mist={false} />
      <ValleyContext />
      <ProceduralEnvironment mood={mood} />
      <Building focus={focus} reducedMotion={reducedMotion} />
      <Landscape still={reducedMotion} />
      <RainEffect exclude={RAIN_EXCLUDE} />
      <Hotspots />
      <CameraRig focus={focus} reducedMotion={reducedMotion} />
      <PostEffects moodId={mood.id} atmosphere={ATMOSPHERE} />
    </>
  );
}
