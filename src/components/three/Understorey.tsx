"use client";

/**
 * Ground dressing for the exterior: instanced boulders (outcrops and scree share the
 * same few shapes at different scales) and ferns from the CC0 Poly Haven fern_02
 * model (glTF geometry; its alpha-cut diffuse re-packed as RGBA WebP). Placement is
 * the caller's (from groundAt), so the dressing always sits on the schematic ground.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mulberry32 } from "@/lib/plates";
import { cachedGeometry } from "./geometry";
import { customMaterial } from "./materials";
import { loadPbrSet } from "./pbr-textures";
import { NO_REFLECT_LAYER } from "./post-state";
import { applyRockSets, buildBoulder, createRockMaterial } from "./rocks";
import { withWind } from "./Vegetation";

export interface RockSpec {
  x: number;
  y: number;
  z: number;
  /** Size (m) and squash, yaw, tilt. */
  s: number;
  sy?: number;
  yaw: number;
  tilt?: number;
}

const SHAPES = 4;
const rockMaterial = () => customMaterial("site-rock", createRockMaterial);
const tint = new THREE.Color();

/** Boulders, outcrops and scree: one instanced draw per shape. */
export function Boulders({ items }: { items: RockSpec[] }) {
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const groups = useMemo(() => Array.from({ length: SHAPES }, (_, k) => items.filter((_, i) => i % SHAPES === k)), [items]);

  useEffect(() => {
    let live = true;
    Promise.all([loadPbrSet("rock"), loadPbrSet("mossyRock")])
      .then(([rock, moss]) => {
        if (live) applyRockSets(rockMaterial(), rock, moss);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    const rand = mulberry32(items.length * 7 + 3);
    groups.forEach((list, k) => {
      const mesh = refs.current[k];
      if (!mesh) return;
      list.forEach((r, i) => {
        o.position.set(r.x, r.y - r.s * (r.sy ?? 1) * 0.28, r.z);
        o.rotation.set(r.tilt ?? 0, r.yaw, (r.tilt ?? 0) * 0.6);
        o.scale.set(r.s, r.s * (r.sy ?? 1), r.s);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
        const v = 0.82 + rand() * 0.3;
        tint.setRGB(v, v * (0.97 + rand() * 0.05), v * (0.93 + rand() * 0.06));
        mesh.setColorAt(i, tint);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    });
  }, [items, groups]);

  return (
    <group>
      {groups.map((list, k) =>
        list.length ? (
          <instancedMesh
            key={k}
            ref={(m) => {
              refs.current[k] = m;
            }}
            args={[cachedGeometry(`boulder|${k}`, () => buildBoulder(31 + k * 7)), rockMaterial(), list.length]}
            castShadow
            receiveShadow
          />
        ) : null,
      )}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Ferns                                                               */
/* ------------------------------------------------------------------ */

export interface FernSpec {
  x: number;
  y: number;
  z: number;
  s: number;
  yaw: number;
}

const FERN_URL = "/assets/3d/models/fern_02/fern_02.gltf";
const FERN_MAP = "/assets/3d/models/fern_02/fern_02_diff_alpha_1k.webp";
const FERN_NOR = "/assets/3d/models/fern_02/fern_02_nor_gl_1k.webp";

let fernJob: Promise<THREE.BufferGeometry[]> | null = null;

/** The four fern variants from the glTF, centred on their base. Cached with the GPU caches. */
function loadFerns(): Promise<THREE.BufferGeometry[]> {
  fernJob ??= new GLTFLoader().loadAsync(FERN_URL).then((gltf) => {
    const out: THREE.BufferGeometry[] = [];
    gltf.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const g = mesh.geometry.clone();
      g.computeBoundingBox();
      const b = g.boundingBox!;
      g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
      out.push(cachedGeometry(`fern|${out.length}`, () => g));
      mesh.geometry.dispose();
    });
    return out;
  });
  fernJob.catch(() => {
    fernJob = null;
  });
  return fernJob;
}

function fernMaterial(): THREE.MeshStandardMaterial {
  return customMaterial("fern", () => {
    const loader = new THREE.TextureLoader();
    const map = loader.load(FERN_MAP);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const normal = loader.load(FERN_NOR);
    const m = new THREE.MeshStandardMaterial({ map, normalMap: normal, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8, color: "#C9D3B4" });
    m.addEventListener("dispose", () => {
      map.dispose();
      normal.dispose();
    });
    return withWind(m, 0.08, true, 0.5);
  });
}

/** Ferns on the shaded ground (main camera only: no mirrors, no shadow casting). */
export function Ferns({ items }: { items: FernSpec[] }) {
  const [shapes, setShapes] = useState<THREE.BufferGeometry[] | null>(null);
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);

  useEffect(() => {
    let live = true;
    loadFerns()
      .then((g) => {
        if (live) setShapes(g);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  useLayoutEffect(() => {
    if (!shapes) return;
    const o = new THREE.Object3D();
    const rand = mulberry32(911);
    shapes.forEach((_, k) => {
      const mesh = refs.current[k];
      if (!mesh) return;
      mesh.layers.set(NO_REFLECT_LAYER);
      let i = 0;
      items.forEach((f, n) => {
        if (n % shapes.length !== k) return;
        o.position.set(f.x, f.y - 0.04, f.z);
        o.rotation.set(0, f.yaw, 0);
        o.scale.setScalar(f.s);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
        const v = 0.78 + rand() * 0.35;
        tint.setRGB(v * (0.92 + rand() * 0.15), v, v * 0.92);
        mesh.setColorAt(i, tint);
        i++;
      });
      mesh.count = i;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    });
  }, [shapes, items]);

  // Instanced counts are fixed at creation: size each variant for its share.
  const share = shapes ? Math.ceil(items.length / shapes.length) : 0;
  if (!shapes) return null;
  return (
    <group>
      {shapes.map((g, k) => (
        <instancedMesh
          key={k}
          ref={(m) => {
            refs.current[k] = m;
          }}
          args={[g, fernMaterial(), share]}
          receiveShadow
        />
      ))}
    </group>
  );
}

/** Forget the fern job when the GPU caches go (its geometry was cached there). */
export function resetFernCache(): void {
  fernJob = null;
}
