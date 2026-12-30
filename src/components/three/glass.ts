/**
 * Architectural glass without a transmission pass.
 *
 * three's `transmission` renders every opaque object into an extra full-resolution,
 * multisampled, mipmapped target each frame (and again for every planar mirror that
 * sees the glass). For a thin pane that only needs to show the room or the sky behind
 * it, that pass bought nothing a blend cannot do.
 *
 * This is a MeshPhysicalMaterial blended premultiplied (One, OneMinusSrcAlpha):
 * - `opacity` is the pane's absorption: what lies behind shows through at (1 − opacity).
 * - Reflections (environment and sun) are added at full strength, not faded by the
 *   opacity, so the pane keeps the mirror-like read of real glass.
 * - Fresnel takes over at grazing angles: the pane turns into a mirror edge-on, as glass
 *   does, instead of staying a flat tint.
 * - Fog is mixed premultiplied, so a far facade does not fog twice (pane and backdrop).
 *
 * Fading the material (opacity scaled below its base) fades the reflection with it, so
 * isolation and exploded views still work through `material.opacity`.
 */
import * as THREE from "three";

export interface GlassOptions {
  /** Tint of the absorbed light: dark, as a pane seen from outside. */
  color: THREE.ColorRepresentation;
  /** Absorption 0–1: 0.5 shows half of what is behind. */
  opacity: number;
  roughness?: number;
  envMapIntensity?: number;
  side?: THREE.Side;
}

const OPAQUE = /* glsl */ `
float glassFade = clamp( diffuseColor.a / max( uGlassBase, 1e-3 ), 0.0, 1.0 );
float glassF = 0.04 + 0.96 * pow( 1.0 - saturate( dot( geometryNormal, geometryViewDir ) ), 5.0 );
gl_FragColor = vec4(
  totalDiffuse * diffuseColor.a + ( totalSpecular + totalEmissiveRadiance ) * glassFade,
  clamp( diffuseColor.a + ( 1.0 - uGlassBase ) * glassF * glassFade, 0.0, 1.0 )
);
`;

const FOG = THREE.ShaderChunk.fog_fragment.replace("mix( gl_FragColor.rgb, fogColor, fogFactor )", "mix( gl_FragColor.rgb, fogColor * gl_FragColor.a, fogFactor )");

export function createGlass({ color, opacity, roughness = 0.04, envMapIntensity = 1.4, side = THREE.FrontSide }: GlassOptions): THREE.MeshPhysicalMaterial {
  const material = new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness: 0,
    ior: 1.52,
    envMapIntensity,
    transparent: true,
    opacity,
    depthWrite: false,
    side,
  });
  material.blending = THREE.CustomBlending;
  material.blendEquation = THREE.AddEquation;
  material.blendSrc = THREE.OneFactor;
  material.blendDst = THREE.OneMinusSrcAlphaFactor;
  const base = { value: opacity };
  material.userData.glassBase = base;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGlassBase = base;
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "uniform float uGlassBase;\nvoid main() {")
      .replace("#include <opaque_fragment>", OPAQUE)
      .replace("#include <fog_fragment>", FOG);
  };
  material.customProgramCacheKey = () => "sukoon-glass";
  return material;
}
