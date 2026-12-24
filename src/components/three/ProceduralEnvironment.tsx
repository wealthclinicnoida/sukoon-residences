"use client";

import { Environment, Lightformer } from "@react-three/drei";
import type { LightingMood } from "@/data/tours";
import { sunDirection } from "./mood";

/**
 * Image-based lighting without a single file: a handful of emissive Lightformer panels
 * rendered once into a cube map. Glass, travertine, brass and water get believable
 * reflections offline, with zero network requests. Re-renders when the mood changes.
 */
export function ProceduralEnvironment({ mood, interior = false }: { mood: LightingMood; interior?: boolean }) {
  const sun = sunDirection(mood.sun.azimuth, Math.max(mood.sun.elevation, 4)).multiplyScalar(40);
  const daylight = mood.sun.elevation > 0;
  return (
    <Environment key={`${mood.id}-${interior ? "in" : "out"}`} frames={1} resolution={256} background={false}>
      {/* Sky vault */}
      <Lightformer form="circle" color={mood.sky.zenith} intensity={daylight ? 1.1 : 0.35} position={[0, 40, 0]} rotation-x={Math.PI / 2} scale={70} />
      {/* Horizon band, all around */}
      {[0, 90, 180, 270].map((deg) => {
        const a = (deg * Math.PI) / 180;
        return <Lightformer key={deg} form="rect" color={mood.sky.horizon} intensity={daylight ? 0.9 : 0.25} position={[Math.sin(a) * 30, 4, -Math.cos(a) * 30]} rotation-y={-a} scale={[60, 9, 1]} />;
      })}
      {/* Sun or, after dusk, a faint moon */}
      <Lightformer form="rect" color={mood.sun.color} intensity={daylight ? 3 + mood.sun.intensity * 2 : 0.6} position={[sun.x, sun.y, sun.z]} scale={daylight ? [12, 12, 1] : [4, 4, 1]} target={[0, 0, 0]} />
      {/* Warm interior bounce: lamps and the glow from glazing */}
      {interior && <Lightformer form="rect" color="#F4C98A" intensity={0.6 + mood.interiorGlow * 1.4} position={[0, 2, 18]} scale={[30, 4, 1]} target={[0, 2, 0]} />}
      {/* Ground bounce */}
      <Lightformer form="rect" color={mood.fog.color} intensity={0.25} position={[0, -12, 0]} rotation-x={-Math.PI / 2} scale={[80, 80, 1]} />
    </Environment>
  );
}
