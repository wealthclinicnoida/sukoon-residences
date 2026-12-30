"use client";

import { OrbitControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type { CutawayLevelId, TourSceneId } from "@/data/ids";
import type { PlanRoom } from "@/data/residences";
import { rectArea } from "@/data/types";
import { getTourScene, orbitShot, type LightingMood } from "@/data/tours";
import { formatDimensions } from "@/lib/format";
import { metricPlane } from "@/components/three/geometry";
import { customMaterial } from "@/components/three/materials";
import { MoodRig } from "@/components/three/MoodRig";
import { PostEffects } from "@/components/three/PostEffects";
import { WeatherRig } from "@/components/three/WeatherRig";
import { ProceduralEnvironment } from "@/components/three/ProceduralEnvironment";
import { SceneHtml } from "@/components/three/SceneHtml";
import { StudioBackdrop } from "@/components/three/StudioBackdrop";
import { useExploreStore } from "./explore-store";
import { RESIDENCE_DEPTH, RESIDENCE_WIDTH, UPPER_FLOOR_Y, floorY, planFor } from "./residence/layout";
import { ShowResidence } from "./residence/ShowResidence";

export const CUT_HEIGHT = 1.15;

/** Where the model stands on the studio floor: under the base slab, or under the upper level's slabs. */
const standY = (level: CutawayLevelId) => (level === "sky-villa-lower" ? -0.46 : UPPER_FLOOR_Y - 0.21);

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function centreOf(level: CutawayLevelId) {
  return new THREE.Vector3(RESIDENCE_WIDTH / 2, floorY(level), RESIDENCE_DEPTH / 2);
}

interface Dive {
  to: THREE.Vector3;
  look: THREE.Vector3;
}

function CutawayCamera({ level, dive, reducedMotion }: { level: CutawayLevelId; dive: Dive | null; reducedMotion: boolean }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const get = useThree((s) => s.get);
  const anim = useRef<{ fromPos: THREE.Vector3; fromTarget: THREE.Vector3; toPos: THREE.Vector3; toTarget: THREE.Vector3; t: number; duration: number } | null>(null);
  const initial = useRef(level);

  useLayoutEffect(() => {
    const { camera, size } = get();
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / Math.max(1, size.height);
    const distance = Math.min(78, 36 * Math.max(1, 1.25 / aspect));
    cam.fov = 28;
    cam.near = 0.3;
    cam.far = 6000;
    cam.updateProjectionMatrix();
    const target = centreOf(initial.current);
    const shot = orbitShot([target.x, target.y, target.z], 160, distance, 50);
    cam.position.set(...shot.position);
    controls.current?.target.copy(target);
    controls.current?.update();
  }, [get]);

  const fly = useEffectEvent((toPos: THREE.Vector3, toTarget: THREE.Vector3, duration: number) => {
    const c = controls.current;
    if (!c) return;
    const cam = get().camera;
    if (reducedMotion) {
      cam.position.copy(toPos);
      c.target.copy(toTarget);
      c.update();
      return;
    }
    anim.current = { fromPos: cam.position.clone(), fromTarget: c.target.clone(), toPos, toTarget, t: 0, duration };
  });

  // Floor picker: glide to the other level, keeping the viewing angle.
  const last = useRef(level);
  useEffect(() => {
    if (last.current === level) return;
    last.current = level;
    const c = controls.current;
    if (!c) return;
    const cam = get().camera;
    const target = centreOf(level);
    const offset = cam.position.clone().sub(c.target);
    fly(target.clone().add(offset), target, 1.1);
  }, [level, get]);

  // Room chosen: dive toward its 360° viewpoint while the veil closes.
  useEffect(() => {
    if (dive) fly(dive.to, dive.look, 0.9);
  }, [dive]);

  useFrame(({ camera }, delta) => {
    const a = anim.current;
    const c = controls.current;
    if (!a || !c) return;
    a.t = Math.min(1, a.t + delta / a.duration);
    const k = ease(a.t);
    camera.position.lerpVectors(a.fromPos, a.toPos, k);
    c.target.lerpVectors(a.fromTarget, a.toTarget, k);
    c.update();
    if (a.t >= 1) anim.current = null;
  });

  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const cancel = () => {
      anim.current = null;
    };
    c.addEventListener("start", cancel);
    return () => c.removeEventListener("start", cancel);
  }, []);

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enablePan={false}
      rotateSpeed={0.5}
      minDistance={14}
      maxDistance={90}
      minPolarAngle={0.25}
      maxPolarAngle={1.2}
      touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE }}
    />
  );
}

function HoverTint({ level }: { level: CutawayLevelId }) {
  const hover = useExploreStore((s) => s.hoverRoom);
  const room = planFor(level).rooms.find((r) => r.id === hover);
  const tint = customMaterial("cutaway-hover", () => new THREE.MeshBasicMaterial({ color: "#A88B5D", transparent: true, opacity: 0.28, depthWrite: false }));
  if (!room) return null;
  const { x, y, w, d } = room.rect;
  return <mesh rotation-x={-Math.PI / 2} position={[x + w / 2, floorY(level) + 0.03, y + d / 2]} geometry={metricPlane(w - 0.1, d - 0.1)} material={tint} renderOrder={3} />;
}

function RoomLabels({ level, onEnter }: { level: CutawayLevelId; onEnter: (room: PlanRoom) => void }) {
  const hover = useExploreStore((s) => s.hoverRoom);
  const setHover = useExploreStore((s) => s.setHoverRoom);
  const fy = floorY(level);
  return (
    <group>
      {planFor(level).rooms.map((room) => {
        const tour = !!room.tourScene && getTourScene(room.tourScene).planRoomId === room.id;
        const big = rectArea(room.rect) >= 11 || room.kind === "void";
        if (!tour && !big) return null;
        const { x, y, w, d } = room.rect;
        return (
          <SceneHtml key={room.id} position={[x + w / 2, fy + CUT_HEIGHT + 0.25, y + d / 2]}>
            {tour ? (
              <button
                type="button"
                className="cutaway-label"
                data-active={hover === room.id ? "true" : undefined}
                onPointerEnter={() => setHover(room.id)}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(room.id)}
                onBlur={() => setHover(null)}
                onClick={() => onEnter(room)}
              >
                <span className="cutaway-label-name">{room.label}</span>
                <span className="cutaway-label-meta spec">
                  {formatDimensions(w, d)} · Enter 360°
                </span>
              </button>
            ) : (
              <span className="cutaway-label cutaway-label-quiet" aria-hidden="true">
                <span className="cutaway-label-name">{room.label}</span>
              </span>
            )}
          </SceneHtml>
        );
      })}
    </group>
  );
}

interface CutawaySceneProps {
  level: CutawayLevelId;
  mood: LightingMood;
  reducedMotion: boolean;
  onEnterScene: (scene: TourSceneId) => void;
}

export function CutawayScene({ level, mood, reducedMotion, onEnterScene }: CutawaySceneProps) {
  const [dive, setDive] = useState<Dive | null>(null);
  const setHover = useExploreStore((s) => s.setHoverRoom);

  const enter = (room: PlanRoom) => {
    if (!room.tourScene) return;
    const scene = getTourScene(room.tourScene);
    const fy = floorY(scene.level);
    const eye = new THREE.Vector3(scene.eye.x, fy + scene.eye.h + 2.2, scene.eye.y + 2.8);
    setDive({ to: eye, look: new THREE.Vector3(scene.eye.x, fy + 1.2, scene.eye.y) });
    setHover(null);
    onEnterScene(scene.id);
  };

  return (
    <>
      <MoodRig mood={mood} fogScale={0.2} shadowCentre={[8.5, floorY(level), 7]} shadowExtent={15} />
      <StudioBackdrop centre={[RESIDENCE_WIDTH / 2, RESIDENCE_DEPTH / 2]} floor={standY(level)} shadowKey={level} />
      <ProceduralEnvironment mood={mood} interior hdri="studio" />
      <ShowResidence
        key={level}
        levels={[level]}
        cut={CUT_HEIGHT}
        enclosed={false}
        onRoomOver={(room) => setHover(room.id)}
        onRoomOut={(room) => {
          if (useExploreStore.getState().hoverRoom === room.id) setHover(null);
        }}
        onRoomClick={enter}
      />
      <HoverTint level={level} />
      <RoomLabels level={level} onEnter={enter} />
      <CutawayCamera level={level} dive={dive} reducedMotion={reducedMotion} />
      {/* The maquette stays dry and fog-free: only a faint bloom on the lamps and the mood grade. */}
      <WeatherRig weather="clear" still={reducedMotion} />
      <PostEffects moodId={mood.id} atmosphere={false} bloomScale={0.5} />
    </>
  );
}
