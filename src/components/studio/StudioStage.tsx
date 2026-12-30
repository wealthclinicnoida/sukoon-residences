"use client";

/**
 * The single WebGL canvas behind /studio. Loaded with next/dynamic (ssr: false)
 * from StudioApp, so three.js never reaches the server bundle or the page chunk.
 *
 * It renders the same show residence as the /explore tour, dressed with the
 * visitor's design for the current room (ResidenceOverrides). Compare mode mounts a
 * second scene through an R3F portal, in its own lighting scope, and draws both
 * into one context with a scissor split, so the two halves can differ in finish,
 * furniture and even time of day.
 *
 * Lifecycle mirrors ExploreStage: when the route is hidden by <Activity> or
 * unmounted, the frame loop stops, GPU caches are freed, the texture workers are
 * reset and the canvas is dropped; a lost context hands over to the fallback.
 */
import { OrbitControls } from "@react-three/drei";
import { Canvas, createPortal, useFrame, useThree, type RootState } from "@react-three/fiber";
import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import * as THREE from "three";
import { getStudioRoom, standardConfig, type CameraPresetId, type DesignConfig } from "@/data/customizer";
import type { CutawayLevelId, StudioRoomId } from "@/data/ids";
import { useSanctuaryStore } from "@/store/useSanctuaryStore";
import { AdaptiveQuality, initialDpr } from "@/components/three/AdaptiveQuality";
import { prepareFrame, releaseFrameCache } from "@/components/three/frame-cache";
import { releaseGpuCaches } from "@/components/three/gpu";
import { SceneWarmer, warmScene } from "@/components/three/warmup";
import { HimalayanRidges } from "@/components/three/HimalayanRidges";
import { MoodRig } from "@/components/three/MoodRig";
import { createPostPipeline, type PostPipeline } from "@/components/three/post-pipeline";
import { drivePost } from "@/components/three/PostEffects";
import { postState, postTier, quality } from "@/components/three/post-state";
import { WeatherRig } from "@/components/three/WeatherRig";
import { VALLEY_FLOOR } from "@/lib/site-terrain";
import { liveMoodFor } from "@/components/three/mood";
import { MoodScopeContext, useMoodScope } from "@/components/three/mood-context";
import { ProceduralEnvironment } from "@/components/three/ProceduralEnvironment";
import { SkyDome } from "@/components/three/SkyDome";
import { WebGLBoundary } from "@/components/three/WebGLBoundary";
import { ShowResidence } from "@/components/explore/residence/ShowResidence";
import { residenceOverrides, roomFloorY, studioEnvMood, studioMood } from "./scene-config";
import { useStudioStore } from "./studio-store";

const BOTH_LEVELS: CutawayLevelId[] = ["sky-villa-lower", "sky-villa-upper"];
const FLIGHT_S = 1.1;
/** Headroom kept below the ceiling, so the camera stays under cedar beams and the cove soffit. */
const CEILING_CLEAR = 0.42;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

type Controls = ComponentRef<typeof OrbitControls>;

/* ------------------------------------------------------------------ */
/* World                                                               */
/* ------------------------------------------------------------------ */

/**
 * Cove uplights for the configured room. Always mounted (at zero when the ceiling
 * has no cove), so both compare scenes keep the same light count and share shaders.
 */
function CoveLights({ room, cove }: { room: StudioRoomId; cove: boolean }) {
  const scope = useMoodScope();
  const refs = useRef<(THREE.PointLight | null)[]>([]);
  const studio = getStudioRoom(room);
  const r = studio.rect;
  const top = roomFloorY(room) + studio.ceilingHeightM - 0.45;
  const reach = Math.hypot(r.w, r.d) * 0.75;
  const points: [number, number, number][] =
    r.w >= r.d
      ? [
          [r.x + r.w * 0.28, top, r.y + r.d / 2],
          [r.x + r.w * 0.72, top, r.y + r.d / 2],
        ]
      : [
          [r.x + r.w / 2, top, r.y + r.d * 0.28],
          [r.x + r.w / 2, top, r.y + r.d * 0.72],
        ];
  useFrame(() => {
    const live = liveMoodFor(scope);
    for (const light of refs.current) {
      if (!light) continue;
      light.color.copy(live.glowColor);
      light.intensity = cove ? 2.4 * (0.45 + 0.55 * live.glow) : 0;
    }
  });
  return (
    <group>
      {points.map((p, i) => (
        <pointLight
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          position={p}
          distance={reach}
          decay={2}
          intensity={0}
        />
      ))}
    </group>
  );
}

function StudioWorld({ design }: { design: DesignConfig }) {
  const { room, flooring, wall, ceiling, seating, table, rug, accents, timeOfDay, kelvin } = design;
  // Keyed on the surfaces and furniture only: dragging the Kelvin slider never re-renders the residence.
  const overrides = useMemo(
    () => residenceOverrides({ ...standardConfig, room, flooring, wall, ceiling, seating, table, rug, accents }),
    [room, flooring, wall, ceiling, seating, table, rug, accents],
  );
  const residence = useMemo(() => <ShowResidence levels={BOTH_LEVELS} enclosed overrides={overrides} />, [overrides]);
  return (
    <>
      <MoodRig mood={studioMood(timeOfDay, kelvin)} fogScale={0.35} shadowCentre={[8.5, 3.4, 7]} shadowExtent={16} rate={5} />
      <SkyDome />
      <HimalayanRidges floor={VALLEY_FLOOR - 22.6} mistInner={40} inner={false} outer={false} mist={false} />
      <ProceduralEnvironment mood={studioEnvMood(timeOfDay)} interior />
      {residence}
      <CoveLights room={room} cove={overrides.ceiling?.form === "cove"} />
    </>
  );
}

/** The comparison design, in its own scene and lighting scope. */
function CompareWorld({ design, scene }: { design: DesignConfig; scene: THREE.Scene }) {
  return createPortal(
    <MoodScopeContext.Provider value="compare">
      <color attach="background" args={["#071224"]} />
      <StudioWorld design={design} />
    </MoodScopeContext.Provider>,
    scene,
  );
}

/** The studio's outlook atmosphere: the valley fog in the villa frame (villa floor at 0). */
const STUDIO_ATMOSPHERE = { base: VALLEY_FLOOR - 22.6, densityScale: 0.85, falloff: 0.055, decks: [10, 34] as [number, number], skyFog: 0.3 };

/**
 * Takes over rendering (priority 1). Compare off: the shared post pipeline (height
 * fog and mist in the view, bloom on the lamps, the mood grade). Compare on: two
 * direct passes, the comparison left of the divider and the visitor's design right of
 * it, each with its own exposure (the split stays exactly as it was: no post).
 */
function SplitRenderer({ compareScene, comparing, moodId }: { compareScene: THREE.Scene; comparing: boolean; moodId: string }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);
  const pipeline = useMemo<PostPipeline | null>(() => {
    try {
      const tier = postTier();
      return createPostPipeline(gl, scene, camera, { atmosphere: true, samples: tier.samples, bloomResolution: tier.bloom });
    } catch {
      return null;
    }
  }, [gl, scene, camera]);
  const tierVersion = useRef(quality.version);
  useLayoutEffect(() => {
    pipeline?.setSize(size.width, size.height, dpr);
  }, [pipeline, size.width, size.height, dpr]);
  useEffect(
    () => () => {
      postState.active = false;
      postState.fog = false;
      pipeline?.dispose();
    },
    [pipeline],
  );
  useEffect(() => () => releaseFrameCache(gl), [gl]);

  useFrame(({ gl: renderer, scene: main, camera: cam, size: view }, delta) => {
    const post = !comparing && !!pipeline;
    postState.active = post;
    postState.fog = post;
    if (!comparing) {
      const live = liveMoodFor("main");
      renderer.toneMappingExposure = live.exposure;
      prepareFrame(renderer, main, cam);
      if (pipeline) {
        if (tierVersion.current !== quality.version) {
          tierVersion.current = quality.version;
          const tier = postTier();
          pipeline.setQuality(tier.samples, tier.bloom);
        }
        drivePost(pipeline, live, moodId, STUDIO_ATMOSPHERE);
        pipeline.render(delta);
      } else renderer.render(main, cam);
      return;
    }
    // Compare: the fast direct path, two scissored renders, each with its own cached shadows.
    const cut = Math.round(view.width * useStudioStore.getState().split);
    renderer.setScissorTest(true);
    renderer.setScissor(0, 0, cut, view.height);
    renderer.toneMappingExposure = liveMoodFor("compare").exposure;
    prepareFrame(renderer, compareScene, cam);
    renderer.render(compareScene, cam);
    renderer.setScissor(cut, 0, view.width - cut, view.height);
    renderer.toneMappingExposure = liveMoodFor("main").exposure;
    prepareFrame(renderer, main, cam);
    renderer.render(main, cam);
    renderer.setScissorTest(false);
  }, 1);
  return null;
}

/* ------------------------------------------------------------------ */
/* Camera                                                              */
/* ------------------------------------------------------------------ */

interface Flight {
  fromP: THREE.Vector3;
  fromT: THREE.Vector3;
  toP: THREE.Vector3;
  toT: THREE.Vector3;
  t: number;
}

const lo = new THREE.Vector3();
const hi = new THREE.Vector3();
const offset = new THREE.Vector3();
const spherical = new THREE.Spherical();

/**
 * Damped orbit inside the room (drag or one finger to orbit, wheel or pinch to
 * zoom, right-drag or two fingers to pan), eased flights to the four presets,
 * and arrow keys / + − when the stage has focus. The camera never leaves the room.
 */
function StudioCamera({ room, reducedMotion }: { room: StudioRoomId; reducedMotion: boolean }) {
  const controls = useRef<Controls>(null);
  const get = useThree((s) => s.get);
  const preset = useStudioStore((s) => s.preset);
  const handled = useRef(preset?.nonce ?? 0);
  const flight = useRef<Flight | null>(null);
  const studio = getStudioRoom(room);
  const fy = roomFloorY(room);
  const r = studio.rect;
  const diagonal = Math.hypot(r.w, r.d, studio.ceilingHeightM);

  const shotFor = useCallback(
    (id: CameraPresetId) => {
      const shot = studio.cameras[id];
      return {
        p: new THREE.Vector3(shot.position[0], Math.min(shot.position[1], studio.ceilingHeightM - CEILING_CLEAR) + fy, shot.position[2]),
        t: new THREE.Vector3(shot.target[0], shot.target[1] + fy, shot.target[2]),
      };
    },
    [studio, fy],
  );

  // A new room: stand at its hero angle (the veil covers the cut).
  useLayoutEffect(() => {
    const cam = get().camera as THREE.PerspectiveCamera;
    const shot = shotFor("hero");
    cam.position.copy(shot.p);
    cam.near = 0.05;
    cam.far = 6000;
    cam.fov = 52;
    cam.updateProjectionMatrix();
    flight.current = null;
    const c = controls.current;
    if (c) {
      c.target.copy(shot.t);
      c.update();
    } else {
      cam.lookAt(shot.t);
    }
    useStudioStore.getState().setActivePreset("hero");
  }, [get, shotFor]);

  // Preset requests from the camera bar.
  useEffect(() => {
    if (!preset || preset.nonce === handled.current) return;
    handled.current = preset.nonce;
    const c = controls.current;
    if (!c) return;
    const cam = get().camera;
    const to = shotFor(preset.id);
    if (reducedMotion) {
      cam.position.copy(to.p);
      c.target.copy(to.t);
      c.update();
      return;
    }
    c.enableDamping = false;
    flight.current = { fromP: cam.position.clone(), fromT: c.target.clone(), toP: to.p, toT: to.t, t: 0 };
  }, [preset, get, shotFor, reducedMotion]);

  // Keyboard orbit when the stage itself has focus.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.dataset?.stage !== "true" || e.altKey || e.metaKey || e.ctrlKey) return;
      const c = controls.current;
      if (!c) return;
      const cam = get().camera;
      const step = e.shiftKey ? 0.26 : 0.09;
      offset.copy(cam.position).sub(c.target);
      spherical.setFromVector3(offset);
      switch (e.key) {
        case "ArrowLeft":
          spherical.theta -= step;
          break;
        case "ArrowRight":
          spherical.theta += step;
          break;
        case "ArrowUp":
          spherical.phi = Math.max(0.05, spherical.phi - step);
          break;
        case "ArrowDown":
          spherical.phi = Math.min(Math.PI - 0.05, spherical.phi + step);
          break;
        case "+":
        case "=":
          spherical.radius = Math.max(c.minDistance, spherical.radius * 0.88);
          break;
        case "-":
        case "_":
          spherical.radius = Math.min(c.maxDistance, spherical.radius / 0.88);
          break;
        default:
          return;
      }
      e.preventDefault();
      flight.current = null;
      offset.setFromSpherical(spherical);
      cam.position.copy(c.target).add(offset);
      c.update();
      useStudioStore.getState().setActivePreset(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [get]);

  useFrame(({ camera }, delta) => {
    const c = controls.current;
    if (!c) return;
    const f = flight.current;
    if (f) {
      f.t = Math.min(1, f.t + delta / FLIGHT_S);
      const k = ease(f.t);
      camera.position.lerpVectors(f.fromP, f.toP, k);
      c.target.lerpVectors(f.fromT, f.toT, k);
      c.update();
      if (f.t >= 1) {
        flight.current = null;
        c.enableDamping = true;
      }
    }
    // Stay inside the room: walls, floor and ceiling.
    const inset = 0.25;
    lo.set(r.x + inset, fy + 0.4, r.y + inset);
    hi.set(r.x + r.w - inset, fy + studio.ceilingHeightM - CEILING_CLEAR + 0.02, r.y + r.d - inset);
    const before = offset.copy(camera.position);
    camera.position.clamp(lo, hi);
    lo.y = fy;
    c.target.clamp(lo, hi);
    if (!before.equals(camera.position)) camera.lookAt(c.target);
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.55}
      zoomSpeed={0.7}
      panSpeed={0.6}
      minDistance={0.35}
      maxDistance={diagonal}
      touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
      onStart={() => {
        if (flight.current) {
          flight.current = null;
          if (controls.current) controls.current.enableDamping = true;
        }
        useStudioStore.getState().setActivePreset(null);
      }}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Stage                                                               */
/* ------------------------------------------------------------------ */

/** Lifts the veil a few frames after the room has actually rendered. */
/** Lifts the veil once the room has drawn and its materials and textures are warm (warmup.ts). */
function SceneReady({ token, enabled }: { token: string; enabled: boolean }) {
  const frames = useRef(0);
  const seen = useRef("");
  const warming = useRef(false);
  const [warmer] = useState(() => new SceneWarmer());
  useEffect(() => () => warmer.dispose(), [warmer]);
  useFrame(({ gl, scene, camera }) => {
    if (!enabled) return;
    if (seen.current !== token) {
      seen.current = token;
      frames.current = 0;
      warming.current = false;
    }
    if (warming.current) return;
    if (frames.current > 3) {
      warmer.tick(gl, scene, camera);
      return;
    }
    frames.current += 1;
    if (frames.current === 1) {
      warming.current = true;
      void warmScene(gl, scene, camera).then(() => {
        warmer.mark(scene);
        if (seen.current === token) warming.current = false;
      });
      return;
    }
    if (frames.current === 3) {
      const s = useStudioStore.getState();
      s.setReady(true);
      s.setVeil(false);
    }
  });
  return null;
}

function useCompareDesign(design: DesignConfig): DesignConfig {
  const against = useStudioStore((s) => s.against);
  const saved = useSanctuaryStore((s) => s.savedDesigns);
  const room = design.room;
  return useMemo(() => {
    const match = against.kind === "saved" ? saved.find((d) => d.id === against.id) : undefined;
    return { ...(match?.config ?? standardConfig), room };
  }, [against, saved, room]);
}

interface StageProps {
  reducedMotion: boolean;
  /** The URL has been read into the store: the veil may lift once the room has drawn. */
  settled: boolean;
}

export default function StudioStage({ reducedMotion, settled }: StageProps) {
  const [generation, setGeneration] = useState(0);
  const [dpr, setDpr] = useState(initialDpr);
  const [compareScene] = useState(() => new THREE.Scene());
  const failure = useStudioStore((s) => s.failure);
  const attempt = useStudioStore((s) => s.attempt);
  const comparing = useStudioStore((s) => s.compare);
  const design = useSanctuaryStore((s) => s.design);
  const compareDesign = useCompareDesign(design);
  const root = useRef<RootState | null>(null);
  const detach = useRef<(() => void) | null>(null);

  // Hidden by <Activity> or unmounted: pause, free GPU memory, drop the canvas.
  useLayoutEffect(() => {
    return () => {
      root.current?.setFrameloop("never");
      detach.current?.();
      detach.current = null;
      root.current = null;
      releaseGpuCaches();
      useStudioStore.getState().setReady(false);
      setGeneration((g) => g + 1);
    };
  }, []);

  // The canvas is gone after a failure: its caches belonged to the dead context.
  useEffect(() => {
    if (!failure) return;
    detach.current?.();
    detach.current = null;
    root.current = null;
    releaseGpuCaches();
  }, [failure]);

  const onCreated = (s: RootState) => {
    root.current = s;
    const canvas = s.gl.domElement;
    const lost = (event: Event) => {
      event.preventDefault();
      useStudioStore.getState().setFailure("lost");
    };
    canvas.addEventListener("webglcontextlost", lost);
    detach.current = () => canvas.removeEventListener("webglcontextlost", lost);
  };

  if (failure) return null;

  return (
    <WebGLBoundary key={`${generation}-${attempt}`} fallback={() => null} onError={() => useStudioStore.getState().setFailure("error")}>
      <Canvas
        shadows="percentage"
        dpr={[1, dpr]}
        gl={{ antialias: true, powerPreference: "high-performance", alpha: false, stencil: false }}
        camera={{ fov: 52, near: 0.05, far: 6000, position: [6, 1.7, 9.8] }}
        onCreated={onCreated}
        style={{ touchAction: "none" }}
      >
        <color attach="background" args={["#071224"]} />
        <AdaptiveQuality onDpr={setDpr} />
        <WeatherRig weather="clear" still={reducedMotion} />
        <Suspense fallback={null}>
          <StudioWorld design={design} />
          {comparing && <CompareWorld design={compareDesign} scene={compareScene} />}
          <StudioCamera room={design.room} reducedMotion={reducedMotion} />
          <SceneReady token={`${design.room}-${attempt}`} enabled={settled} />
        </Suspense>
        <SplitRenderer compareScene={compareScene} comparing={comparing} moodId={studioEnvMood(design.timeOfDay).id} />
      </Canvas>
    </WebGLBoundary>
  );
}
