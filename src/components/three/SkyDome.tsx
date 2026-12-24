"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { liveMoodFor } from "./mood";
import { useMoodScope } from "./mood-context";

const vertex = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww; // pinned to the far plane
}`;

const fragment = /* glsl */ `
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uGround;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform float uSun;
uniform float uStars;
varying vec3 vDir;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.55));
  col = mix(col, uGround, smoothstep(0.0, -0.22, h));
  float s = max(dot(d, normalize(uSunDir)), 0.0);
  col += uSunColor * (pow(s, 1400.0) * 6.0 + pow(s, 28.0) * 0.32 + pow(s, 4.0) * 0.1) * uSun;
  if (uStars > 0.001) {
    vec3 cell = floor(d * 380.0);
    float star = step(0.9978, hash(cell)) * (0.5 + 0.5 * hash(cell + 7.0));
    col += vec3(star) * uStars * smoothstep(0.04, 0.35, h);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Gradient sky with a soft sun and a twilight star field, driven by `liveMood`. Network-free. */
export function SkyDome({ radius = 1500 }: { radius?: number }) {
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const scope = useMoodScope();

  useFrame(() => {
    const liveMood = liveMoodFor(scope);
    const u = matRef.current?.uniforms;
    if (!u) return;
    (u.uZenith.value as THREE.Color).copy(liveMood.zenith);
    (u.uHorizon.value as THREE.Color).copy(liveMood.horizon);
    (u.uGround.value as THREE.Color).copy(liveMood.fogColor).multiplyScalar(0.8);
    (u.uSunColor.value as THREE.Color).copy(liveMood.sunColor);
    (u.uSunDir.value as THREE.Vector3).copy(liveMood.sunDir);
    u.uSun.value = THREE.MathUtils.smoothstep(liveMood.sunDir.y, -0.08, 0.02);
    u.uStars.value = liveMood.stars;
  });

  return (
    <mesh renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[radius, 48, 24]} />
      <shaderMaterial
        ref={matRef}
        side={THREE.BackSide}
        depthWrite={false}
        fog={false}
        vertexShader={vertex}
        fragmentShader={fragment}
        uniforms={{
          uZenith: { value: new THREE.Color() },
          uHorizon: { value: new THREE.Color() },
          uGround: { value: new THREE.Color() },
          uSunColor: { value: new THREE.Color() },
          uSunDir: { value: new THREE.Vector3(0, 1, 0) },
          uSun: { value: 1 },
          uStars: { value: 0 },
        }}
      />
    </mesh>
  );
}
