"use client";

import { EnvironmentPortal, Lightformer } from "@react-three/drei";
import { useEffect, useState } from "react";
import * as THREE from "three";
import type { LightingMood } from "@/data/tours";
import type { HdriId } from "@/lib/pbr-sets";
import { loadHdri } from "./hdri";
import { sunDirection } from "./mood";

interface Loaded {
  id: HdriId;
  texture: THREE.Texture;
}

/**
 * The photographed sky that suits the light: the partly cloudy noon sky under the high
 * sun, the clear low-sun sky at dawn and golden hour, the overcast sky after dusk.
 */
function hdriForMood(mood: LightingMood): HdriId {
  if (mood.id === "high-sun") return "day";
  if (mood.id === "dawn-mist" || mood.id === "golden-hour") return "low";
  return "sky";
}

/** How bright the photographed sky reads in each mood (it is graded, never shown directly). */
function skyGain(mood: LightingMood): number {
  if (mood.sun.elevation <= 0) return 0.1;
  return THREE.MathUtils.lerp(0.5, 1, THREE.MathUtils.clamp(mood.sun.elevation / 45, 0, 1));
}

/**
 * Image-based lighting: a local CC0 HDR (lib/pbr-sets.ts `hdris`) graded toward the
 * mood's horizon colour, plus emissive Lightformer panels for the sun, sky vault and
 * interior bounce, rendered once into the scene's environment cube. Glass, travertine,
 * brass and water reflect a real photographed sky; until the HDR arrives (or if it
 * cannot load) the light-formers alone light the scene, exactly as before.
 * Re-renders when the mood changes, once the choice has held for a moment: tapping
 * through the moods eases the lights at once but rebuilds the environment cube (a
 * cube-camera pass and a PMREM filter) only for the mood that is kept.
 */
const SETTLE_MS = 280;

export function ProceduralEnvironment({ mood: wanted, interior = false, hdri = "auto" }: { mood: LightingMood; interior?: boolean; hdri?: HdriId | "auto" | null }) {
  const [mood, setMood] = useState(wanted);
  useEffect(() => {
    if (mood.id === wanted.id) return;
    const timer = window.setTimeout(() => setMood(wanted), SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [wanted, mood.id]);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const id = hdri === "auto" ? hdriForMood(mood) : hdri;

  useEffect(() => {
    if (!id) return;
    let live = true;
    loadHdri(id)
      .then((texture) => {
        if (live) setLoaded({ id, texture });
      })
      .catch(() => {
        // The light-formers below still light the scene.
      });
    return () => {
      live = false;
    };
  }, [id]);

  // Keep the previous sky until the next one arrives, so a mood change never flashes unlit.
  const photo = loaded ? loaded.texture : null;
  const sun = sunDirection(mood.sun.azimuth, Math.max(mood.sun.elevation, 4)).multiplyScalar(40);
  const daylight = mood.sun.elevation > 0;
  const gain = skyGain(mood);
  const tint = new THREE.Color("#ffffff").lerp(new THREE.Color(mood.sky.horizon), 0.35).multiplyScalar(gain);
  // With a photographed sky in place, the panels only add the mood's colour and the sun.
  const panel = photo ? 0.45 : 1;

  return (
    <EnvironmentPortal key={`${mood.id}-${interior ? "in" : "out"}-${photo ? loaded?.id : "none"}`} frames={1} resolution={256}>
      {photo && (
        <mesh scale={[-1, 1, 1]}>
          <sphereGeometry args={[60, 48, 24]} />
          <meshBasicMaterial map={photo} color={tint} side={THREE.BackSide} toneMapped={false} depthWrite={false} />
        </mesh>
      )}
      {/* Sky vault */}
      <Lightformer form="circle" color={mood.sky.zenith} intensity={(daylight ? 1.1 : 0.35) * panel} position={[0, 40, 0]} rotation-x={Math.PI / 2} scale={70} />
      {/* Horizon band, all around */}
      {[0, 90, 180, 270].map((deg) => {
        const a = (deg * Math.PI) / 180;
        return (
          <Lightformer
            key={deg}
            form="rect"
            color={mood.sky.horizon}
            intensity={(daylight ? 0.9 : 0.25) * panel}
            position={[Math.sin(a) * 30, 4, -Math.cos(a) * 30]}
            rotation-y={-a}
            scale={[60, 9, 1]}
          />
        );
      })}
      {/* Sun or, after dusk, a faint moon */}
      <Lightformer form="rect" color={mood.sun.color} intensity={daylight ? 3 + mood.sun.intensity * 2 : 0.6} position={[sun.x, sun.y, sun.z]} scale={daylight ? [12, 12, 1] : [4, 4, 1]} target={[0, 0, 0]} />
      {/* Warm interior bounce: lamps and the glow from glazing */}
      {interior && <Lightformer form="rect" color="#F4C98A" intensity={0.6 + mood.interiorGlow * 1.4} position={[0, 2, 18]} scale={[30, 4, 1]} target={[0, 2, 0]} />}
      {/* Ground bounce */}
      <Lightformer form="rect" color={mood.fog.color} intensity={0.25} position={[0, -12, 0]} rotation-x={-Math.PI / 2} scale={[80, 80, 1]} />
    </EnvironmentPortal>
  );
}
