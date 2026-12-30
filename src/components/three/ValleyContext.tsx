"use client";

/**
 * R3F wrapper for the 360° outlook (valley-context.ts): far foothills, the curved
 * Ganga with its bars, distant forest and the valley's lights after dusk. Geometry and
 * materials are cached and freed with the other GPU caches (gpu.ts).
 */
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { cachedGeometry } from "./geometry";
import { customMaterial } from "./materials";
import { duskOf, liveMoodFor } from "./mood";
import { useMoodScope } from "./mood-context";
import { buildFarForest, buildFarTerrain, buildGanga, buildValleyLights, createFarTerrainMaterial, createRiverMaterial, createValleyLightsMaterial } from "./valley-context";
import { liveWeather } from "./weather-state";

const farTerrainMaterial = () => customMaterial("far-terrain", createFarTerrainMaterial);
const riverMaterial = () => customMaterial("ganga", createRiverMaterial);
const forestMaterial = () => customMaterial("far-forest", () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
const lightsMaterial = () => customMaterial("valley-lights", createValleyLightsMaterial);

/** World-space outlook. `position` shifts it into another frame (the tours' villa coordinates). */
export function ValleyContext({ position = [0, 0, 0] as [number, number, number] }: { position?: [number, number, number] }) {
  const scope = useMoodScope();
  const terrain = cachedGeometry("far-terrain", () => buildFarTerrain());
  const river = cachedGeometry("ganga", () => buildGanga());
  // 2000 silhouettes (the homepage massing uses 1800): the same seeded spread, thinned evenly.
  const forest = cachedGeometry("far-forest", () => buildFarForest(2000));
  const lights = cachedGeometry("valley-lights", () => buildValleyLights());

  useFrame(({ size }) => {
    const m = liveMoodFor(scope);
    const r = riverMaterial().uniforms;
    (r.uHorizon.value as THREE.Color).copy(m.horizon).lerp(m.fogColor, 0.35);
    (r.uZenith.value as THREE.Color).copy(m.zenith);
    (r.uSunDir.value as THREE.Vector3).copy(m.sunDir);
    (r.uSunColor.value as THREE.Color).copy(m.sunColor).multiplyScalar(m.sunIntensity * (1 - 0.85 * liveWeather.rain));
    r.uTime.value = liveWeather.time;
    r.uRain.value = liveWeather.rain;
    const l = lightsMaterial().uniforms;
    l.uOn.value = THREE.MathUtils.smoothstep(duskOf(m), 0.35, 0.8) * (1 - 0.35 * liveWeather.rain);
    l.uTime.value = liveWeather.time;
    l.uScale.value = size.height * 0.9;
  });

  return (
    <group position={position}>
      <mesh geometry={terrain} material={farTerrainMaterial()} renderOrder={-2} />
      <mesh geometry={forest} material={forestMaterial()} />
      <mesh geometry={river} material={riverMaterial()} renderOrder={1} />
      <points geometry={lights} material={lightsMaterial()} renderOrder={2} frustumCulled={false} />
    </group>
  );
}
