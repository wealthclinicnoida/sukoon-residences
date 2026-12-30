"use client";

/**
 * The single WebGL canvas behind /explore. Loaded with next/dynamic (ssr: false)
 * from ExploreApp, so three.js never reaches the server bundle.
 *
 * Lifecycle and GPU safety
 * - One renderer, one context: exterior, cutaway and the six rooms swap scenes
 *   inside it rather than mounting canvases.
 * - Next.js keeps visited routes alive with React <Activity>. When /explore is
 *   hidden, the layout-effect cleanup below stops the render loop, frees every
 *   cached texture, material and geometry, terminates the texture workers, and
 *   re-keys the canvas so the hidden tree drops it and R3F releases the context.
 *   Returning to the route mounts a fresh canvas. Moving between / ↔ /explore ↔
 *   /studio therefore never accumulates live WebGL contexts.
 * - A lost context (driver reset, too many contexts in other tabs) or a renderer
 *   error unmounts the canvas and hands over to the architectural fallback.
 */
import { Canvas, useFrame, type RootState } from "@react-three/fiber";
import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { getUnit } from "@/data/residences";
import { exteriorMoods } from "@/data/tours";
import type { ExploreState } from "@/lib/routes";
import { AdaptiveQuality, initialDpr } from "@/components/three/AdaptiveQuality";
import { releaseGpuCaches } from "@/components/three/gpu";
import { SceneWarmer, warmScene } from "@/components/three/warmup";
import { WebGLBoundary } from "@/components/three/WebGLBoundary";
import { CutawayScene } from "./CutawayScene";
import { useExploreStore } from "./explore-store";
import { ExteriorScene } from "./exterior/ExteriorScene";
import { stageKey } from "./stage-key";
import { TourScene } from "./TourScene";

/**
 * Lifts the veil a few frames after a scene (or a new room) has actually rendered, once
 * every material in it has compiled and every texture has uploaded (warmup.ts), so the
 * first orbit or look-around never stalls on a shader.
 */
function SceneReady({ token }: { token: string }) {
  const frames = useRef(0);
  const seen = useRef("");
  const warming = useRef(false);
  const [warmer] = useState(() => new SceneWarmer());
  useEffect(() => () => warmer.dispose(), [warmer]);
  useFrame(({ gl, scene, camera }) => {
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
      const s = useExploreStore.getState();
      s.setReady(true);
      s.setVeil(false);
    }
  });
  return null;
}

interface StageProps {
  state: ExploreState;
  go: (next: ExploreState) => void;
  reducedMotion: boolean;
}

function SceneSwitch({ state, go, reducedMotion }: StageProps) {
  const moodId = useExploreStore((s) => s.mood);
  const mood = exteriorMoods.find((m) => m.id === moodId) ?? exteriorMoods[0];
  if (state.view === "scene") return <TourScene key="tour" sceneId={state.scene} mood={mood} reducedMotion={reducedMotion} go={go} />;
  if (state.view === "cutaway") {
    return <CutawayScene key="cutaway" level={state.level} mood={mood} reducedMotion={reducedMotion} onEnterScene={(scene) => go({ view: "scene", scene })} />;
  }
  const focus = state.view === "level" ? state.level : state.view === "unit" ? (getUnit(state.unitId)?.levelId ?? null) : null;
  return <ExteriorScene key="exterior" mood={mood} focus={focus} reducedMotion={reducedMotion} />;
}

export default function ExploreStage({ state, go, reducedMotion }: StageProps) {
  const [generation, setGeneration] = useState(0);
  const [dpr, setDpr] = useState(initialDpr);
  const failure = useExploreStore((s) => s.failure);
  const attempt = useExploreStore((s) => s.attempt);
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
      useExploreStore.getState().setReady(false);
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
      useExploreStore.getState().setFailure("lost");
    };
    canvas.addEventListener("webglcontextlost", lost);
    detach.current = () => canvas.removeEventListener("webglcontextlost", lost);
  };

  if (failure) return null;

  return (
    <WebGLBoundary key={`${generation}-${attempt}`} fallback={() => null} onError={() => useExploreStore.getState().setFailure("error")}>
      <Canvas
        shadows="percentage"
        dpr={[1, dpr]}
        gl={{ antialias: true, powerPreference: "high-performance", alpha: false, stencil: false }}
        camera={{ fov: 38, near: 0.5, far: 6000, position: [-40, 34, -70] }}
        onCreated={onCreated}
        style={{ touchAction: "none" }}
      >
        <color attach="background" args={["#071224"]} />
        <AdaptiveQuality onDpr={setDpr} />
        {/* SceneReady shares the boundary, so the veil only lifts once the scene has resolved and drawn. */}
        <Suspense fallback={null}>
          <SceneSwitch state={state} go={go} reducedMotion={reducedMotion} />
          <SceneReady token={stageKey(state)} />
        </Suspense>
      </Canvas>
    </WebGLBoundary>
  );
}
