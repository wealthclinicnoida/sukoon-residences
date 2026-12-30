"use client";

/**
 * A photographer's studio for the cutaway model: a seamless, unlit backdrop grading
 * from slate blue overhead to alabaster at the horizon and underfoot, a floor that
 * only catches shadow (the sun's, through the cut walls), and soft contact shadows
 * under the slab and furniture. The backdrop follows the selected light (deep navy
 * after dusk) so the model never sits on a glowing white sweep at night.
 *
 * The contact shadow is drawn here rather than with drei's ContactShadows: that one
 * clears its depth target with the renderer's clear alpha, which is opaque on these
 * canvases (alpha: false), so it would lay a dark veil over the whole floor.
 */
import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { HorizontalBlurShader } from "three/examples/jsm/shaders/HorizontalBlurShader.js";
import { VerticalBlurShader } from "three/examples/jsm/shaders/VerticalBlurShader.js";
import { customMaterial } from "./materials";
import { duskOf, liveMoodFor } from "./mood";
import { useMoodScope } from "./mood-context";

const DAY = { top: new THREE.Color("#8E9BAA"), horizon: new THREE.Color("#EEEAE2"), bottom: new THREE.Color("#E4DFD5") };
const NIGHT = { top: new THREE.Color("#0E1626"), horizon: new THREE.Color("#2E3542"), bottom: new THREE.Color("#1E232C") };

interface BackdropUniforms {
  [name: string]: THREE.IUniform;
  uTop: THREE.IUniform<THREE.Color>;
  uHorizon: THREE.IUniform<THREE.Color>;
  uBottom: THREE.IUniform<THREE.Color>;
}

const VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uBottom;
varying vec3 vDir;
void main() {
  float h = normalize(vDir).y;
  vec3 col = h >= 0.0 ? mix(uHorizon, uTop, pow(smoothstep(0.0, 0.9, h), 0.75)) : mix(uHorizon, uBottom, smoothstep(0.0, -0.35, h));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

function backdropMaterial(): THREE.ShaderMaterial {
  return customMaterial("studio-backdrop", () => {
    const uniforms: BackdropUniforms = {
      uTop: { value: DAY.top.clone() },
      uHorizon: { value: DAY.horizon.clone() },
      uBottom: { value: DAY.bottom.clone() },
    };
    return new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false });
  });
}

function floorMaterial(): THREE.ShadowMaterial {
  return customMaterial("studio-floor", () => new THREE.ShadowMaterial({ color: "#2A2622", opacity: 0.2, depthWrite: false }));
}

/* ------------------------------------------------------------------ */
/* Contact shadow                                                      */
/* ------------------------------------------------------------------ */

interface ShadowRig {
  target: THREE.WebGLRenderTarget;
  scratch: THREE.WebGLRenderTarget;
  camera: THREE.OrthographicCamera;
  depth: THREE.MeshDepthMaterial;
  hBlur: THREE.ShaderMaterial;
  vBlur: THREE.ShaderMaterial;
  /** Full-target quad and its camera for the blur passes. */
  quad: THREE.Mesh;
  quadCamera: THREE.OrthographicCamera;
  display: THREE.MeshBasicMaterial;
}

function createShadowRig(size: number, far: number, resolution: number, color: string, opacity: number): ShadowRig {
  const target = new THREE.WebGLRenderTarget(resolution, resolution);
  const scratch = new THREE.WebGLRenderTarget(resolution, resolution);
  target.texture.generateMipmaps = scratch.texture.generateMipmaps = false;
  // Looking straight up from the floor: image u is world +x, v is world +z.
  const camera = new THREE.OrthographicCamera(-size / 2, size / 2, size / 2, -size / 2, 0, far);
  camera.rotation.x = Math.PI / 2;
  const depth = new THREE.MeshDepthMaterial({ depthTest: false, depthWrite: false });
  const tint = new THREE.Color(color);
  depth.onBeforeCompile = (shader) => {
    shader.uniforms.uTint = { value: tint };
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "uniform vec3 uTint;\nvoid main() {")
      // Darkest where geometry touches the floor, fading with height.
      .replace("vec4( vec3( 1.0 - fragCoordZ ), opacity );", "vec4( uTint * fragCoordZ * 2.0, 1.0 - fragCoordZ );");
  };
  depth.customProgramCacheKey = () => "studio-contact-depth";
  const blur = (shader: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }) =>
    new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.clone(shader.uniforms), vertexShader: shader.vertexShader, fragmentShader: shader.fragmentShader, depthTest: false });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
  const display = new THREE.MeshBasicMaterial({ map: target.texture, transparent: true, opacity, depthWrite: false });
  return { target, scratch, camera, depth, hBlur: blur(HorizontalBlurShader), vBlur: blur(VerticalBlurShader), quad, quadCamera, display };
}

function disposeShadowRig(r: ShadowRig) {
  r.target.dispose();
  r.scratch.dispose();
  r.depth.dispose();
  r.hBlur.dispose();
  r.vBlur.dispose();
  r.quad.geometry.dispose();
  r.display.dispose();
}

const clearColour = new THREE.Color();

/** A soft contact shadow: depth from below, blurred, rendered for `frames` frames then kept. */
function ContactShadow({ position, size, far, blur, opacity, color, frames = 40, resolution = 1024 }: { position: [number, number, number]; size: number; far: number; blur: number; opacity: number; color: string; frames?: number; resolution?: number }) {
  const group = useRef<THREE.Group>(null);
  const plane = useRef<THREE.Mesh>(null);
  const rig = useRef<ShadowRig | null>(null);
  const count = useRef(0);

  useEffect(() => {
    const r = createShadowRig(size, far, resolution, color, opacity);
    const g = group.current;
    rig.current = r;
    count.current = 0;
    g?.add(r.camera);
    if (plane.current) plane.current.material = r.display;
    return () => {
      g?.remove(r.camera);
      rig.current = null;
      disposeShadowRig(r);
    };
  }, [size, far, resolution, color, opacity]);

  useFrame(({ gl, scene }) => {
    const r = rig.current;
    const p = plane.current;
    if (!r || !p || count.current >= frames) return;
    count.current++;
    const background = scene.background;
    const override = scene.overrideMaterial;
    gl.getClearColor(clearColour);
    const alpha = gl.getClearAlpha();
    p.visible = false;
    scene.background = null;
    scene.overrideMaterial = r.depth;
    gl.setClearColor(0x000000, 0);
    gl.setRenderTarget(r.target);
    gl.clear();
    gl.render(scene, r.camera);
    scene.overrideMaterial = override;
    scene.background = background;
    for (const amount of [blur, blur * 0.4]) {
      r.quad.material = r.hBlur;
      r.hBlur.uniforms.tDiffuse.value = r.target.texture;
      r.hBlur.uniforms.h.value = amount / 256;
      gl.setRenderTarget(r.scratch);
      gl.clear();
      gl.render(r.quad, r.quadCamera);
      r.quad.material = r.vBlur;
      r.vBlur.uniforms.tDiffuse.value = r.scratch.texture;
      r.vBlur.uniforms.v.value = amount / 256;
      gl.setRenderTarget(r.target);
      gl.clear();
      gl.render(r.quad, r.quadCamera);
    }
    gl.setRenderTarget(null);
    gl.setClearColor(clearColour, alpha);
    p.visible = true;
  });

  return (
    <group ref={group} position={position}>
      {/* Flat on the floor; v flipped to match the camera's view from below. */}
      <mesh ref={plane} rotation-x={-Math.PI / 2} scale={[1, -1, 1]} renderOrder={1}>
        <planeGeometry args={[size, size]} />
      </mesh>
    </group>
  );
}

/** Backdrop, floor and contact shadows centred on `centre`, with the floor at `floor` (world y). */
export function StudioBackdrop({ centre, floor, shadowKey }: { centre: [number, number]; floor: number; shadowKey: string }) {
  const scope = useMoodScope();
  const sphere = useRef<THREE.Mesh>(null);
  const [cx, cz] = centre;

  useFrame(() => {
    const material = sphere.current?.material as THREE.ShaderMaterial | undefined;
    if (!material) return;
    const night = duskOf(liveMoodFor(scope));
    const u = material.uniforms as BackdropUniforms;
    u.uTop.value.copy(DAY.top).lerp(NIGHT.top, night);
    u.uHorizon.value.copy(DAY.horizon).lerp(NIGHT.horizon, night);
    u.uBottom.value.copy(DAY.bottom).lerp(NIGHT.bottom, night);
  });

  return (
    <group>
      <mesh ref={sphere} position={[cx, floor, cz]} material={backdropMaterial()} renderOrder={-1} frustumCulled={false}>
        <sphereGeometry args={[420, 48, 24]} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[cx, floor, cz]} material={floorMaterial()} receiveShadow>
        <circleGeometry args={[60, 48]} />
      </mesh>
      <ContactShadow key={shadowKey} position={[cx, floor + 0.004, cz]} size={46} far={8} blur={2.6} opacity={0.55} color="#2A2622" />
    </group>
  );
}
