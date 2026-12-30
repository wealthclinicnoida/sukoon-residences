"use client";

import Link from "next/link";
import type { Route } from "next";
import { useEffect, useRef, type RefObject } from "react";
import * as THREE from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { ownedCanvasTexture } from "@/components/three/canvas-textures";
import type { PbrTextures } from "@/components/three/pbr-textures";
import { bloomFor, createPostPipeline, gradeForMood, type GradeSettings, type PostPipeline } from "@/components/three/post-pipeline";
import { prepareFrame } from "@/components/three/frame-cache";
import { NO_REFLECT_LAYER, postTier, quality, setQualityHigh } from "@/components/three/post-state";
import { createRain } from "@/components/three/rain-core";
import { createReflectiveWater, type ReflectiveSurface } from "@/components/three/reflective-water";
import { applyRockSets, buildBoulder, createRockMaterial } from "@/components/three/rocks";
import { buildDriveGeometry, litterAt, SITE_TERRAIN } from "@/components/three/site-ground";
import { applyTerrainSets, buildTerrainGeometry, createTerrainMaterial, valueNoise } from "@/components/three/terrain-material";
import { buildFarForest, buildFarTerrain, buildGanga, buildValleyLights, createFarTerrainMaterial, createRiverMaterial, createValleyLightsMaterial } from "@/components/three/valley-context";
import { buildVegetationGeometry, driveFoliage, withWind, type TreeKind } from "@/components/three/Vegetation";
import { applyWetness, createLiveWeather, publishWeather, stepWeather } from "@/components/three/weather-state";
import type { WeatherId } from "@/data/weather-options";
import { hdris, pbrSets, type PbrSetId } from "@/lib/pbr-sets";
import { mulberry32 } from "@/lib/plates";
import { COURT, DRIVE, groundAt, SITE_HX, SITE_HZ, VALLEY_FLOOR } from "@/lib/site-terrain";
import { palette } from "@/lib/tokens";
import { MASSING_SKY, MASSING_WEATHER } from "./massing-sky";

export interface MassingLevel {
  id: string;
  use: "basement" | "wellness" | "residential" | "sky-villa";
  elevation: number;
  height: number;
}

export interface MassingData {
  width: number;
  depth: number;
  levels: MassingLevel[];
  /** Height of the Sky Villa mezzanine above the F5 floor, metres. */
  mezzanine: number;
}

export interface PortalHotspot {
  id: string;
  index: number;
  label: string;
  position: readonly [number, number, number];
  href: Route;
  /** Level the hotspot sits on, so its beacon rides with that level when the stack opens. */
  level: string;
  /** On the Sky Villa mezzanine (lifts with the loft). */
  mezzanine: boolean;
}

/**
 * Shared, mutable steering for the model. The teaser writes it from event handlers and
 * effects; the render loop reads it every frame. `wake` restarts an idle loop.
 */
export interface MassingControl {
  /** 0 assembled … 1 exploded (the visitor's choice). */
  explode: number;
  /** Scroll-linked hint, 0 … ~0.3 (desktop, until the visitor chooses). */
  nudge: number;
  /** Level ids to glow, or null. */
  focus: readonly string[] | null;
  /** Orbit offset from the north-north-west view, degrees. */
  yaw: number;
  /** True once the visitor has orbited: the idle sway stops. */
  steered: boolean;
  /** 0 overcast day … 1 dusk (lamps on behind the glass). */
  dusk: number;
  /** Clear, Mist or Rain: fog and mist decks, rain streaks, wet stone and a rippled pool. */
  weather: WeatherId;
  wake: () => void;
}

interface PortalMassingProps {
  massing: MassingData;
  hotspots: PortalHotspot[];
  /** Stable callback (a state setter): true after the first lit frame has drawn. */
  onReady: (ready: boolean) => void;
  controlRef: RefObject<MassingControl>;
}

type Box = [w: number, d: number, dz: number];

/** Vertical gap opened between successive levels at full explode, metres. */
const GAP = 2.6;
/** Extra lift of the Sky Villa loft (mezzanine slab, upper glass, roof) at full explode. */
const MEZZ_GAP = 3.6;
const BASE_BEARING = 330;
const BASE_PITCH = 12;
const BASE_DIST = 124;


const LOOK = {
  day: { env: 1.0, sun: "#FFF0DC", sunI: 2.1, sunPos: [-80, 72, -34] as const, exposure: 1.0, lamps: 0, mistO: 0.5 },
  dusk: { env: 0.16, sun: "#F2A36E", sunI: 0.55, sunPos: [-110, 16, -10] as const, exposure: 1.15, lamps: 1.9, mistO: 0.42 },
};

/** Lit basin under the pool's reflection (linear). */
const BASIN = new THREE.Color("#0d3135");

/** Blend two grades (day ↔ dusk) so the colour grade eases with the light. */
function mixGrade(a: GradeSettings, b: GradeSettings, t: number): GradeSettings {
  const l = (x: number, y: number) => x + (y - x) * t;
  const v = (x: readonly number[], y: readonly number[]) => [l(x[0], y[0]), l(x[1], y[1]), l(x[2], y[2])] as [number, number, number];
  return { lift: v(a.lift, b.lift), gain: v(a.gain, b.gain), saturation: l(a.saturation, b.saturation), contrast: l(a.contrast, b.contrast), vignette: l(a.vignette, b.vignette) };
}

/** Local slope (rise over run) of the site terrain. */
function slopeAt(x: number, z: number): number {
  return Math.hypot(groundAt(x + 1, z) - groundAt(x - 1, z), groundAt(x, z + 1) - groundAt(x, z - 1)) / 2;
}

/**
 * Slab and enclosure per level use, in the language of the /explore model: a solid plinth
 * (B2), a glazed spa set back behind a terrace cantilevered nine metres toward the valley
 * (B1), long slabs running past the end walls with deep north decks (F1–F4), and the Sky
 * Villa level with wrap-around decks under a deep roof (F5).
 */
function volumes(use: MassingLevel["use"], w: number, d: number): { slab: Box; pane: Box; solid: boolean; terrace?: Box } {
  switch (use) {
    case "basement":
      return { slab: [w, d, 0], pane: [w, d, 0], solid: true };
    case "wellness":
      return { slab: [w, d, 0], pane: [w - 2.4, d - 2.4, 1.2], solid: false, terrace: [28, 9.8, -d / 2 - 3.7] };
    case "residential":
      return { slab: [w + 4.4, d + 2.6, -1.3], pane: [w - 0.6, d - 4, -0.2], solid: false };
    case "sky-villa":
      return { slab: [w + 2.8, d + 2.4, -1.2], pane: [w - 1, d * 0.62, -d * 0.18], solid: false };
  }
}

/**
 * Box with metric UVs (one unit per metre on every face), so photographic sets tile at
 * their true size. `paneV` keeps v at 0…1 up the side faces (one interior plate per storey).
 */
function metricBox(w: number, h: number, d: number, paneV = false): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.getAttribute("uv") as THREE.BufferAttribute;
  const spans: [number, number][] = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let f = 0; f < 6; f++) {
    const [su, sv] = spans[f];
    const side = f !== 2 && f !== 3;
    for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      uv.setXY(k, uv.getX(k) * su, paneV && side ? uv.getY(k) : uv.getY(k) * sv);
    }
  }
  return g;
}

/** A soft, edge-faded cloud of mist on a canvas (owned by the scene, disposed with it). */
function mistTexture(seed: number): THREE.CanvasTexture {
  const W = 512;
  const H = 256;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  const rand = mulberry32(seed);
  if (ctx) {
    for (let i = 0; i < 70; i++) {
      const x = W * (0.08 + rand() * 0.84);
      const y = H * (0.15 + rand() * 0.7);
      const r = 30 + rand() * 90;
      const edge = Math.min(x / W, 1 - x / W, y / H, 1 - y / H) * 2.4;
      const a = (0.08 + rand() * 0.12) * Math.min(1, edge);
      const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, `rgba(255,255,255,${a.toFixed(3)})`);
      grad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface TreeSpot {
  x: number;
  y: number;
  z: number;
  h: number;
  kind: TreeKind;
}

/**
 * Deodar and chir on the ridge behind and beside the building, chir down the drop, a line
 * of cypress along the motor court and drive, and shrubs at the plinth ends. Nothing
 * stands between the default north-north-west view and the facade.
 */
function plantSite(): TreeSpot[] {
  const rand = mulberry32(2041);
  const out: TreeSpot[] = [];
  // Keep the orbit ring clear: the camera circles the target 100–195 m out (the mobile fit
  // and the exploded pull-back included) across the visitor's ±80° and the idle sway, about
  // 10 + 0.21·r metres up. Nothing taller than that, less a margin, may stand on the ring.
  const inOrbit = (x: number, z: number, h: number) => {
    const r = Math.hypot(x, z + 6);
    if (r < 100 || r > 195) return false;
    const bearing = ((Math.atan2(x, -(z + 6)) * 180) / Math.PI + 360) % 360;
    const off = Math.abs(((bearing - BASE_BEARING + 540) % 360) - 180);
    return off < 110 && groundAt(x, z) + h > 10 + r * 0.21 - 8;
  };
  const add = (x: number, z: number, h: number, kind: TreeKind) => {
    if (!inOrbit(x, z, h)) out.push({ x, y: groundAt(x, z), z, h, kind });
  };
  const inCourt = (x: number, z: number) => x > COURT.x0 - 2 && x < COURT.x1 + 3 && z > COURT.z0 - 3 && z < COURT.z1 + 2;
  const onDrive = (x: number, z: number) => x > DRIVE.x0 - 2.5 && x < DRIVE.x1 + 2.5 && z > COURT.z1 - 2;
  // Distance (XZ) from the default view's sight line, camera → facade.
  const cam = { x: -54, z: -100 };
  const toLine = (x: number, z: number) => {
    const dx = -cam.x;
    const dz = -6 - cam.z;
    const t = Math.max(0, Math.min(1, ((x - cam.x) * dx + (z - cam.z) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - (cam.x + t * dx), z - (cam.z + t * dz));
  };

  // Ridge behind (south) and the flanks, in groves rather than an even scatter.
  const allowed = (x: number, z: number) => {
    const behind = z > SITE_HZ + 6;
    const flank = Math.abs(x) > SITE_HX + 18 && Math.abs(x) < 100;
    if (!behind && !flank) return false;
    if (inCourt(x, z) || onDrive(x, z)) return false;
    if (!behind && toLine(x, z) < 22) return false;
    if (groundAt(x, z) < VALLEY_FLOOR + 14) return false;
    return true;
  };
  for (let g = 0; g < 400 && out.length < 160; g++) {
    const cx = (rand() * 2 - 1) * 115;
    const cz = -12 + rand() * 118;
    if (!allowed(cx, cz)) continue;
    const n = 3 + Math.floor(rand() * 7);
    const r = 5 + rand() * 10;
    const deodarGrove = rand() < 0.6;
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * r;
      const x = cx + Math.cos(a) * d;
      const z = cz + Math.sin(a) * d;
      if (!allowed(x, z)) continue;
      const kind: TreeKind = rand() < (deodarGrove ? 0.85 : 0.2) ? "deodar" : "chir";
      add(x, z, (kind === "deodar" ? 12 : 10) + rand() * 8, kind);
    }
  }
  // Chir pine down the drop, well below the sight line.
  for (let i = 0; i < 260 && out.length < 200; i++) {
    const x = (rand() * 2 - 1) * 85;
    const z = -20 - rand() * 60;
    if (groundAt(x, z) > -14 || toLine(x, z) < 16) continue;
    // Broadleaf oak in the damp gullies, chir and deodar on the open drop.
    const gully = z < -24 && groundAt(x, z) < -30 && valueNoise(x * 0.04 + 1.7, z * 0.04) > 0.55;
    if (gully) add(x, z, 9 + rand() * 5, "oak");
    else add(x, z, 10 + rand() * 7, rand() < 0.7 ? "chir" : "deodar");
  }
  // Cypress columns along the motor court and up the drive.
  for (let z = COURT.z0 + 1; z <= COURT.z1 - 1; z += 3.2) add(COURT.x1 + 1.6, z, 9 + rand() * 2, "cypress");
  for (let z = COURT.z1 + 4; z < 48; z += 4.4) {
    add(DRIVE.x0 - 1.8, z, 9 + rand() * 3, "cypress");
    add(DRIVE.x1 + 1.8, z + 2.2, 9 + rand() * 3, "cypress");
  }
  // Shrubs against the plinth ends.
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (SITE_HX + 2.5 + rand() * 5);
    const z = -SITE_HZ + 2 + rand() * (2 * SITE_HZ - 4);
    if (inCourt(x, z)) continue;
    add(x, z, 1.6 + rand() * 1.4, "shrub");
  }
  return out;
}

interface LevelGroup {
  id: string;
  order: number;
  root: THREE.Group;
  /** F5 only: the loft that lifts off the main level. */
  loft?: THREE.Group;
  centre: number;
  glow: number;
  stone: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  edges: THREE.LineBasicMaterial;
}

/**
 * Plain three.js massing model for the landing teaser (the full R3F tour lives on /explore).
 *
 * Lit by the local CC0 overcast sky HDRI (prefiltered once with PMREM) and a soft sun,
 * dressed in the photographic limestone, board-formed concrete and walnut sets, with
 * reflective glazing over drawn interiors, bronze mullions, glass balustrades, a smooth
 * shaded ridge, deodar / chir / cypress planting and drifting valley mist. At dusk the
 * sky dims and the rooms light up behind the glass.
 *
 * Each level is its own group, so the stack can open (assembled ↔ exploded, revealing the
 * B1 terrace and the F5 mezzanine loft), a level can glow bronze, and the visitor can orbit.
 * The loop eases frame-rate independently and goes idle once settled; under reduced motion
 * it renders on demand only. Everything (textures included) is created in the effect and
 * disposed in its cleanup, outside the shared 3D caches, so <Activity> hide/show and
 * route changes stay deterministic. Without WebGL the SVG poster simply stays.
 */
export function PortalMassing({ massing, hotspots, onReady, controlRef }: PortalMassingProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const beaconRefs = useRef<(HTMLAnchorElement | null)[]>([]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      // No canvas MSAA: the post pipeline renders the scene into its own multisampled target.
      renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: "low-power" });
    } catch {
      return; // No WebGL: the SVG poster stays.
    }
    let disposed = false;
    // The shared quality tier (post-state.ts): high caps the pixel ratio at 1.5, low at 1.
    const pixelRatio = () => Math.min(window.devicePixelRatio || 1, quality.high ? 1.5 : 1);
    renderer.setPixelRatio(pixelRatio());
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = LOOK.day.exposure;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.className = "absolute inset-0 h-full w-full";
    renderer.domElement.setAttribute("aria-hidden", "true");
    host.prepend(renderer.domElement);

    const scene = new THREE.Scene();
    const fogDay = new THREE.Color(MASSING_SKY.day.fog);
    const fogDusk = new THREE.Color(MASSING_SKY.dusk.fog);
    // Long linear haze so the far spurs and the Ganga read, then melt into the CSS sky.
    const fog = new THREE.Fog(fogDay.clone(), 240, 2700);
    scene.fog = fog;
    const camera = new THREE.PerspectiveCamera(30, 1, 1, 3600);
    // The main view also draws the rain (kept out of the pool's mirror pass).
    camera.layers.enable(NO_REFLECT_LAYER);
    const target = new THREE.Vector3(0, 10, -6);

    const disposables: { dispose: () => void }[] = [];
    const track = <T extends { dispose: () => void }>(x: T) => {
      disposables.push(x);
      return x;
    };

    // Light: a soft sun with shadows, and the HDRI sky (arrives async) as image-based fill.
    const hemi = new THREE.HemisphereLight("#C6CFD6", "#4A4F3E", 0.9);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(LOOK.day.sun, LOOK.day.sunI);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.04;
    const sc = sun.shadow.camera;
    sc.left = -75;
    sc.right = 75;
    sc.top = 75;
    sc.bottom = -75;
    sc.near = 1;
    sc.far = 360;
    scene.add(sun, sun.target);
    sun.target.position.set(0, 4, 0);

    const bronze = new THREE.Color(palette.bronze);
    const stoneBase = track(new THREE.MeshStandardMaterial({ color: "#E4DCCD", roughness: 0.82, emissive: bronze, emissiveIntensity: 0 }));
    const concreteBase = track(new THREE.MeshStandardMaterial({ color: "#A39E93", roughness: 0.92, emissive: bronze, emissiveIntensity: 0 }));
    const glassBase = track(
      new THREE.MeshPhysicalMaterial({
        color: "#A9B3B9",
        roughness: 0.06,
        metalness: 0.1,
        ior: 2.1,
        specularIntensity: 1,
        envMapIntensity: 1.9,
        emissive: "#FFD3A0",
        emissiveIntensity: 0,
      }),
    );
    // Exterior surfaces take the shared rain wetness (darker, glossier, upward faces first).
    const walnut = track(applyWetness(new THREE.MeshStandardMaterial({ color: "#8C7259", roughness: 0.7 }), { porosity: 0.45 }));
    const mullionMat = track(applyWetness(new THREE.MeshStandardMaterial({ color: palette.bronze, metalness: 0.85, roughness: 0.32, envMapIntensity: 1.2 }), { porosity: 0.05 }));
    const balustrade = track(
      new THREE.MeshStandardMaterial({ color: "#B7C6C9", roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.2, depthWrite: false, envMapIntensity: 1.5 }),
    );
    const water = track(new THREE.MeshStandardMaterial({ color: "#3F6A72", roughness: 0.03, metalness: 0.2, envMapIntensity: 2.2 }));

    // Drawn interiors behind the glass (day) and their lamps (dusk): owned, tiled every 6 m.
    const interior = track(ownedCanvasTexture("interior"));
    const lamps = track(ownedCanvasTexture("lights"));
    interior.repeat.set(1 / 6, 1);
    lamps.repeat.set(1 / 6, 1);
    glassBase.map = interior;
    glassBase.emissiveMap = lamps;

    const model = new THREE.Group();
    scene.add(model);
    const pools: ReflectiveSurface[] = [];
    const slabT = 0.45;
    const { width: w, depth: d } = massing;

    const groups: LevelGroup[] = massing.levels.map((level, order) => {
      const root = new THREE.Group();
      model.add(root);
      const g: LevelGroup = {
        id: level.id,
        order,
        root,
        centre: level.elevation + level.height / 2,
        glow: 0,
        stone: track(applyWetness(stoneBase.clone(), { porosity: 0.7 })),
        concrete: track(applyWetness(concreteBase.clone(), { porosity: 0.85 })),
        glass: track(glassBase.clone()),
        edges: track(new THREE.LineBasicMaterial({ color: bronze, transparent: true, opacity: 0, depthWrite: false })),
      };
      const fins: { x: number; y: number; z: number; h: number }[] = [];
      const mullions: { x: number; y: number; z: number; h: number }[] = [];
      const add = (parent: THREE.Object3D, mat: THREE.Material, [bw, bd, dz]: Box, y0: number, h: number, pane = false) => {
        const geo = track(metricBox(bw, h, bd, pane));
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(0, y0 + h / 2, dz);
        mesh.castShadow = !pane;
        mesh.receiveShadow = true;
        parent.add(mesh);
        const edge = new THREE.LineSegments(track(new THREE.EdgesGeometry(geo)), g.edges);
        edge.position.copy(mesh.position);
        parent.add(edge);
      };
      const mullionRow = (pw: number, z: number, y: number, h: number, step = 1.2) => {
        for (let x = -pw / 2 + step / 2; x < pw / 2; x += step) mullions.push({ x, y, z, h });
      };

      const v = volumes(level.use, w, d);
      const glassH = level.height - slabT;
      if (v.solid) {
        // The plinth runs down into the slope.
        add(root, g.concrete, v.slab, level.elevation - 3, level.height + 3);
        return g;
      }
      add(root, g.stone, v.slab, level.elevation, slabT);

      if (level.use === "sky-villa") {
        // Double-height glass toward the valley; behind it, the loft over the main level.
        const [pw, pd, pdz] = v.pane;
        const front = pdz - pd / 2;
        const back = pdz + pd / 2;
        const split = -4.2;
        const loftY = level.elevation + massing.mezzanine;
        add(root, g.glass, [pw, split - front, (front + split) / 2], level.elevation + slabT, glassH, true);
        add(root, g.glass, [pw, back - split, (split + back) / 2], level.elevation + slabT, massing.mezzanine - slabT, true);
        const loft = new THREE.Group();
        root.add(loft);
        g.loft = loft;
        add(loft, g.stone, [pw, back - split, (split + back) / 2], loftY, 0.3);
        add(loft, g.glass, [pw, back - split, (split + back) / 2], loftY + 0.3, level.elevation + level.height - loftY - 0.3, true);
        add(loft, g.stone, [w + 3.6, d * 0.72, -d * 0.18 - 1.6], level.elevation + level.height, 0.6);
        for (let x = -pw / 2 + 1.6; x < pw / 2 - 1; x += 2.4) fins.push({ x, y: level.elevation + slabT + glassH / 2, z: front - 0.35, h: glassH });
        mullionRow(pw, front - 0.04, level.elevation + slabT + glassH / 2, glassH, 1.8);
        // Glass balustrade around the wrap-around deck.
        add(root, balustrade, [v.slab[0] - 0.2, 0.04, v.slab[2] - v.slab[1] / 2 + 0.12], level.elevation + slabT, 1.05, true);
      } else {
        add(root, g.glass, v.pane, level.elevation + slabT, glassH, true);
        const [pw, pd, pdz] = v.pane;
        mullionRow(pw, pdz - pd / 2 - 0.04, level.elevation + slabT + glassH / 2, glassH);
        if (v.terrace) {
          add(root, g.stone, v.terrace, level.elevation - 0.75, 0.75);
          // The infinity pool: a planar mirror of the ridge and sky through rippled water
          // (rain rings while it rains); a glossy sheet if the reflection cannot be made.
          let mirror: ReflectiveSurface | null = null;
          try {
            mirror = track(createReflectiveWater(track(new THREE.PlaneGeometry(26, 5)), { fog: true, scale: 0.5 }));
          } catch {
            mirror = null;
          }
          if (mirror) {
            mirror.mesh.rotation.x = -Math.PI / 2;
            mirror.mesh.position.set(0, level.elevation + 0.035, v.terrace[2] - 2);
            root.add(mirror.mesh);
            pools.push(mirror);
          } else {
            const pool = new THREE.Mesh(track(new THREE.BoxGeometry(26, 0.06, 5)), water);
            pool.position.set(0, level.elevation + 0.03, v.terrace[2] - 2);
            pool.receiveShadow = true;
            root.add(pool);
          }
          add(root, balustrade, [v.terrace[0] - 0.2, 0.04, v.terrace[2] - v.terrace[1] / 2 + 0.1], level.elevation, 1.05, true);
        }
        if (level.use === "residential") {
          for (let x = -pw / 2 + 1.6; x < pw / 2 - 1; x += 2.4) fins.push({ x, y: level.elevation + slabT + glassH / 2, z: pdz - pd / 2 - 0.35, h: glassH });
          add(root, balustrade, [v.slab[0] - 0.2, 0.04, v.slab[2] - v.slab[1] / 2 + 0.12], level.elevation + slabT, 1.05, true);
        }
      }

      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const instanced = (items: typeof fins, mat: THREE.Material, size: readonly [number, number], shadow: boolean) => {
        if (!items.length) return;
        const geo = track(metricBox(1, 1, 1));
        const mesh = track(new THREE.InstancedMesh(geo, mat, items.length));
        items.forEach((f, i) => mesh.setMatrixAt(i, m.compose(new THREE.Vector3(f.x, f.y, f.z), q, new THREE.Vector3(size[0], f.h, size[1]))));
        mesh.castShadow = shadow;
        mesh.receiveShadow = true;
        root.add(mesh);
      };
      instanced(fins, walnut, [0.18, 0.7], true);
      instanced(mullions, mullionMat, [0.05, 0.07], false);
      return g;
    });
    const orderOf = new Map(groups.map((g) => [g.id, g.order]));

    // The ridge the building is stepped into: the shared photographed ground (lush and dry
    // grass, needle litter and bare earth, triplanar rock with moss on the ledges), blended
    // per pixel with rain puddles in the hollows. Same grid and rules as /explore.
    const terrainGeo = track(buildTerrainGeometry({ bounds: SITE_TERRAIN, ground: groundAt, litter: litterAt }));
    const groundMat = track(createTerrainMaterial());
    const terrain = new THREE.Mesh(terrainGeo, groundMat);
    terrain.receiveShadow = true;
    scene.add(terrain);

    // Motor court and drive: split-slate setts, stone retaining walls with bronze copings.
    const paving = track(applyWetness(new THREE.MeshStandardMaterial({ color: "#5F625B", roughness: 0.9 }), { porosity: 0.4 }));
    const courtStone = track(applyWetness(new THREE.MeshStandardMaterial({ color: "#CFC6B4", roughness: 0.85 }), { porosity: 0.7 }));
    {
      const block = (mat: THREE.Material, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, cast = true) => {
        const mesh = new THREE.Mesh(track(metricBox(x1 - x0, y1 - y0, z1 - z0)), mat);
        mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
        mesh.castShadow = cast;
        mesh.receiveShadow = true;
        scene.add(mesh);
      };
      block(paving, COURT.x0, COURT.x1, -2.5, 0.04, COURT.z0, COURT.z1, false);
      block(courtStone, COURT.x1, COURT.x1 + 0.6, -2.5, 6.8, COURT.z0, COURT.z1 + 0.6);
      block(courtStone, COURT.x0, COURT.x1 + 0.6, -2.5, 1.1, COURT.z0 - 0.6, COURT.z0);
      block(courtStone, SITE_HX, DRIVE.x0, -0.3, 7.2, COURT.z1, COURT.z1 + 0.6);
      block(mullionMat, COURT.x1 - 0.06, COURT.x1 + 0.66, 6.8, 6.88, COURT.z0 - 0.04, COURT.z1 + 0.64);
      block(mullionMat, COURT.x0 - 0.04, COURT.x1 + 0.64, 1.1, 1.18, COURT.z0 - 0.66, COURT.z0 + 0.06);
      block(mullionMat, SITE_HX, DRIVE.x0, 7.2, 7.28, COURT.z1 - 0.06, COURT.z1 + 0.66);
      const drive = new THREE.Mesh(track(buildDriveGeometry()), paving);
      drive.receiveShadow = true;
      scene.add(drive);
    }

    // Outcrops on the steep valley face and the flanks, scree below them (mossy_rock and
    // rock_face_03, triplanar; three seeded shapes, instanced).
    const rockMat = track(createRockMaterial());
    {
      const rand = mulberry32(7331);
      const shapes = [0, 1, 2].map((i) => track(buildBoulder(11 + i * 7)));
      const spots: { x: number; z: number; s: number; sy: number; yaw: number; tilt: number }[][] = [[], [], []];
      const clear = (x: number, z: number) =>
        !(Math.abs(x) < SITE_HX + 6 && z > -SITE_HZ - 24 && z < SITE_HZ + 4) && !(x > COURT.x0 - 3 && x < COURT.x1 + 4 && z > COURT.z0 - 4 && z < 70);
      let n = 0;
      for (let guard = 0; guard < 5000 && n < 90; guard++) {
        const x = (rand() * 2 - 1) * 150;
        const z = -180 + rand() * 230;
        if (!clear(x, z)) continue;
        const slope = slopeAt(x, z);
        const big = slope > 0.55;
        if (!big && (slope < 0.25 || rand() > 0.35)) continue;
        spots[n % 3].push({ x, z, s: big ? 2.2 + rand() * 3.4 : 0.4 + rand() * 0.8, sy: 0.55 + rand() * 0.3, yaw: rand() * 6.28, tilt: (rand() - 0.5) * 0.6 });
        n++;
      }
      const o = new THREE.Object3D();
      const tone = new THREE.Color();
      spots.forEach((list, i) => {
        if (!list.length) return;
        const mesh = track(new THREE.InstancedMesh(shapes[i], rockMat, list.length));
        list.forEach((r, k) => {
          o.position.set(r.x, groundAt(r.x, r.z) - r.s * 0.18, r.z);
          o.rotation.set(r.tilt, r.yaw, r.tilt * 0.5);
          o.scale.set(r.s, r.s * r.sy, r.s * (0.8 + 0.4 * ((k * 7) % 5) / 5));
          o.updateMatrix();
          mesh.setMatrixAt(k, o.matrix);
          const v = 0.82 + ((k * 13) % 7) / 20;
          mesh.setColorAt(k, tone.setRGB(v, v, v * 0.96));
        });
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        mesh.computeBoundingSphere();
        scene.add(mesh);
      });
    }

    // The 360° outlook: foothill spurs and the far bank, the curved Ganga with its bars,
    // far forest on the spurs, and the valley's lights after dusk (valley-context.ts).
    const farTerrain = new THREE.Mesh(track(buildFarTerrain()), track(createFarTerrainMaterial()));
    farTerrain.renderOrder = -2;
    const farForest = new THREE.Mesh(track(buildFarForest(1800)), track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true })));
    const riverMat = track(createRiverMaterial());
    const river = new THREE.Mesh(track(buildGanga()), riverMat);
    river.renderOrder = 1;
    const lightsMat = track(createValleyLightsMaterial());
    const valleyLights = new THREE.Points(track(buildValleyLights()), lightsMat);
    valleyLights.frustumCulled = false;
    valleyLights.renderOrder = 2;
    scene.add(farTerrain, farForest, river, valleyLights);

    // Planting: instanced cores (trunk + tiers) and alpha-tested needle / leaf cards.
    const needles = track(ownedCanvasTexture("needles"));
    const leaves = track(ownedCanvasTexture("leaves"));
    // Wind in the vertex shader (gust waves, stronger in the rain), crown occlusion and a
    // back-light through the leaves; driven each frame by driveFoliage.
    const coreMat = {
      needles: track(withWind(new THREE.MeshStandardMaterial({ color: "#34483A", roughness: 0.92, vertexColors: true }), 0.012, true, 0.12)),
      leaves: track(withWind(new THREE.MeshStandardMaterial({ color: "#44553A", roughness: 0.92, vertexColors: true }), 0.012, true, 0.12)),
    };
    const cardMat = {
      needles: track(
        withWind(new THREE.MeshStandardMaterial({ color: "#E4ECDC", map: needles, alphaTest: 0.42, alphaToCoverage: true, roughness: 0.88, vertexColors: true, side: THREE.DoubleSide }), 0.014, true, 0.32),
      ),
      leaves: track(
        withWind(new THREE.MeshStandardMaterial({ color: "#E6ECDA", map: leaves, alphaTest: 0.42, alphaToCoverage: true, roughness: 0.88, vertexColors: true, side: THREE.DoubleSide }), 0.014, true, 0.55),
      ),
    };
    const barkMat = track(withWind(new THREE.MeshStandardMaterial({ color: "#4A3C31", roughness: 0.95, vertexColors: true }), 0.012, true, 0));
    const tint: Record<TreeKind, [number, number, number]> = { deodar: [0.86, 0.97, 1.0], chir: [1.06, 1.04, 0.8], cypress: [0.86, 0.95, 0.84], shrub: [1, 1, 0.94], oak: [0.9, 0.98, 0.86] };
    {
      const spots = plantSite();
      const rand = mulberry32(77);
      const o = new THREE.Object3D();
      const tone = new THREE.Color();
      for (const kind of ["deodar", "chir", "cypress", "shrub", "oak"] as const) {
        const items = spots.filter((s) => s.kind === kind);
        if (!items.length) continue;
        const geo = buildVegetationGeometry(kind);
        track(geo.core);
        track(geo.cards);
        track(geo.trunk);
        const spray = kind === "shrub" || kind === "oak" ? "leaves" : "needles";
        const core = track(new THREE.InstancedMesh(geo.core, coreMat[spray], items.length));
        const cards = track(new THREE.InstancedMesh(geo.cards, cardMat[spray], items.length));
        const hasTrunk = (geo.trunk.getAttribute("position")?.count ?? 0) > 0;
        const trunk = hasTrunk ? track(new THREE.InstancedMesh(geo.trunk, barkMat, items.length)) : null;
        items.forEach((t, i) => {
          const spread = 0.9 + rand() * 0.25;
          o.position.set(t.x, t.y - 0.05, t.z);
          o.rotation.set(0, rand() * Math.PI * 2, 0);
          o.scale.set(t.h * spread, t.h, t.h * spread);
          o.updateMatrix();
          core.setMatrixAt(i, o.matrix);
          cards.setMatrixAt(i, o.matrix);
          trunk?.setMatrixAt(i, o.matrix);
          const v = 0.86 + rand() * 0.26;
          const [tr, tg, tb] = tint[kind];
          tone.setRGB(tr * v, tg * v, tb * v);
          core.setColorAt(i, tone);
          cards.setColorAt(i, tone);
        });
        core.castShadow = true;
        core.receiveShadow = true;
        cards.receiveShadow = true;
        if (trunk) {
          trunk.castShadow = true;
          trunk.receiveShadow = true;
        }
        for (const mesh of trunk ? [core, cards, trunk] : [core, cards]) {
          mesh.instanceMatrix.needsUpdate = true;
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
          mesh.computeBoundingSphere();
          scene.add(mesh);
        }
      }
    }

    // Valley mist: soft layers below the terrace, drifting slowly.
    const mistDay = new THREE.Color(MASSING_SKY.day.mist);
    const mistDusk = new THREE.Color(MASSING_SKY.dusk.mist);
    const mist = [
      { y: -12, z: -95, x: 0, s: [560, 260] as const, o: 1, seed: 3 },
      { y: -24, z: -120, x: 40, s: [620, 300] as const, o: 0.85, seed: 11 },
      { y: -38, z: -150, x: -30, s: [700, 340] as const, o: 0.7, seed: 23 },
    ].map((l) => {
      const mat = track(new THREE.MeshBasicMaterial({ color: mistDay.clone(), map: track(mistTexture(l.seed)), transparent: true, opacity: LOOK.day.mistO * l.o, depthWrite: false, fog: false }));
      const mesh = new THREE.Mesh(track(new THREE.PlaneGeometry(l.s[0], l.s[1])), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(l.x, l.y, l.z);
      mesh.renderOrder = 2;
      scene.add(mesh);
      return { mesh, mat, base: l };
    });

    // Photographic sets and the HDRI: owned here (not the shared caches), applied on arrival.
    const owned: THREE.Texture[] = [];
    const texLoader = new THREE.TextureLoader();
    const loadTex = (url: string, color: boolean) =>
      texLoader.loadAsync(url).then((t) => {
        if (disposed) {
          t.dispose();
          throw new Error("disposed");
        }
        t.wrapS = THREE.RepeatWrapping;
        t.wrapT = THREE.RepeatWrapping;
        t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        owned.push(t);
        return t;
      });
    /** Bind a set to metric-UV materials; `tint` is a linear multiplier over the photograph. */
    const applySet = (id: PbrSetId, sizeM: number, mats: THREE.MeshStandardMaterial[], roughness = true, tint: [number, number, number] = [1, 1, 1], normalScale = 0.6) => {
      const set = pbrSets[id];
      return Promise.all([loadTex(set.map, true), loadTex(set.normal, false), roughness && set.roughness ? loadTex(set.roughness, false) : Promise.resolve(null)]).then(([map, normal, rough]) => {
        for (const t of [map, normal, rough]) t?.repeat.set(1 / sizeM, 1 / sizeM);
        for (const mat of mats) {
          mat.map = map;
          mat.normalMap = normal;
          mat.normalScale.set(normalScale, normalScale);
          if (rough) mat.roughnessMap = rough;
          mat.color.setRGB(...tint);
          mat.needsUpdate = true;
        }
      });
    };
    /** A whole set at repeat 1, for the world-projected terrain and rock shaders. */
    const loadSet = (id: PbrSetId): Promise<PbrTextures> => {
      const set = pbrSets[id];
      return Promise.all([loadTex(set.map, true), loadTex(set.normal, false), set.roughness ? loadTex(set.roughness, false) : Promise.resolve(null)]).then(([map, normalMap, roughnessMap]) => ({
        map,
        normalMap,
        roughnessMap,
      }));
    };
    const stoneMats = groups.map((g) => g.stone);
    const concreteMats = groups.map((g) => g.concrete);
    const assets = Promise.allSettled([
      applySet("limestone", pbrSets.limestone.sizeM, [...stoneMats, courtStone]),
      applySet("concrete", pbrSets.concrete.sizeM, concreteMats),
      applySet("walnut", 1.2, [walnut]),
      applySet("paving", pbrSets.paving.sizeM, [paving], true, [1.5, 1.66, 1.62], 0.8),
      applySet("bark", 1, [barkMat], true, [0.59, 0.5, 0.44], 1.2),
      // The terrain reads only the earth photograph (its normal and roughness stay unloaded).
      Promise.all([loadSet("grass"), loadSet("rock"), loadTex(pbrSets.earth.map, true), loadSet("litter"), loadSet("mossyRock")]).then(([grass, rock, earthMap, litter, moss]) => {
        applyTerrainSets(groundMat, { grass, rock, earth: { map: earthMap, normalMap: earthMap, roughnessMap: null }, litter, moss });
        applyRockSets(rockMat, rock, moss);
      }),
      new HDRLoader().loadAsync(hdris.sky.url).then((hdr) => {
        if (disposed) {
          hdr.dispose();
          return;
        }
        hdr.mapping = THREE.EquirectangularReflectionMapping;
        const pmrem = new THREE.PMREMGenerator(renderer);
        const env = track(pmrem.fromEquirectangular(hdr));
        pmrem.dispose();
        hdr.dispose();
        scene.environment = env.texture;
        // The sky now carries the fill; the hemisphere only lifts the shadows a touch.
        hemi.intensity = 0.25;
      }),
    ]);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const projected = new THREE.Vector3();

    // Weather: the massing's own live state (not the /explore singleton), eased toward the
    // teaser's Clear / Mist / Rain choice and frozen under reduced motion.
    const weather = createLiveWeather(controlRef.current.weather);
    // 6000 streaks fill the 90 m box at full rain; the low tier draws half of them.
    const rain = track(createRain({ count: 6000, box: [90, 60, 90], length: 0.9, width: 0.014 }));
    scene.add(rain.mesh);
    const rainDay = new THREE.Color("#C4CACF");
    const rainDusk = new THREE.Color("#55607A");
    const rainColor = new THREE.Color();
    const weatherFog = {
      mist: [new THREE.Color(MASSING_WEATHER.mist.day.fog), new THREE.Color(MASSING_WEATHER.mist.dusk.fog)] as const,
      rain: [new THREE.Color(MASSING_WEATHER.rain.day.fog), new THREE.Color(MASSING_WEATHER.rain.dusk.fog)] as const,
    };
    const tmpColor = new THREE.Color();
    const sunDir = new THREE.Vector3();
    const sunLight = new THREE.Color();
    const zenithDay = new THREE.Color("#8E9DAA");
    const zenithDusk = new THREE.Color("#3D3A55");
    const gradeDay = gradeForMood("high-sun");
    const gradeDusk = gradeForMood("twilight");
    let foliageDt = 0;

    // Post: height fog with Mie and mist decks (sky pixels stay clear for the CSS sky),
    // selective bloom on the lamps and glints, the grade, then one ACES + sRGB pass.
    let post: PostPipeline | null = null;
    try {
      const tier = postTier();
      post = createPostPipeline(renderer, scene, camera, { atmosphere: true, samples: tier.samples, bloomResolution: tier.bloom });
    } catch {
      post = null;
    }
    // The pipeline's feathered mist decks replace the flat mist sheets (kept as the fallback).
    if (post) for (const { mesh } of mist) mesh.visible = false;
    let width = 1;
    let height = 1;

    const swayAt = (now: number) => (reduced ? 0 : Math.sin((now / 1000) * 0.08) * 24);
    const s = { e: 0, yaw: 0, sway: swayAt(performance.now()), ty: target.y, pitch: BASE_PITCH, dim: 0, dusk: controlRef.current.dusk };
    const sunDay = new THREE.Color(LOOK.day.sun);
    const sunDusk = new THREE.Color(LOOK.dusk.sun);
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

    const applyLook = (now: number) => {
      const t = s.dusk;
      const wr = weather.rain;
      // Rain also raises some mist; the Mist view's own weight is what lies beyond that.
      const wm = Math.max(0, weather.mist - 0.45 * wr);
      fog.color.copy(fogDay).lerp(fogDusk, t);
      fog.color.lerp(tmpColor.copy(weatherFog.mist[0]).lerp(weatherFog.mist[1], t), wm);
      fog.color.lerp(tmpColor.copy(weatherFog.rain[0]).lerp(weatherFog.rain[1], t), wr);
      fog.near = lerp(240, 30, Math.min(1, wm * 0.9 + wr * 0.45));
      fog.far = lerp(2700, 620, Math.min(1, wm * 0.85 + wr * 0.55));
      sun.color.copy(sunDay).lerp(sunDusk, t);
      sun.intensity = lerp(LOOK.day.sunI, LOOK.dusk.sunI, t) * (1 - 0.75 * wr) * (1 - 0.35 * wm);
      sun.position.set(lerp(LOOK.day.sunPos[0], LOOK.dusk.sunPos[0], t), lerp(LOOK.day.sunPos[1], LOOK.dusk.sunPos[1], t), lerp(LOOK.day.sunPos[2], LOOK.dusk.sunPos[2], t));
      sunDir.copy(sun.position).sub(sun.target.position).normalize();
      sunLight.copy(sun.color).multiplyScalar(sun.intensity);
      scene.environmentIntensity = lerp(LOOK.day.env, LOOK.dusk.env, t) * (1 - 0.3 * wr);
      hemi.color.set("#C6CFD6").lerp(fogDusk, t * 0.8);
      renderer.toneMappingExposure = lerp(LOOK.day.exposure, LOOK.dusk.exposure, t) * (1 - 0.1 * wr);

      // Pool, river and the valley's lights follow the same light and weather.
      for (const pool of pools) {
        const u = pool.uniforms;
        u.uTime.value = weather.time;
        u.uRain.value = wr;
        u.uWave.value = 1 + weather.gust * 0.6 + wr * 0.8;
        (u.uBody.value as THREE.Color).copy(BASIN).multiplyScalar(lerp(1.5, 0.35, t) * (1 - 0.3 * wr));
        (u.uSunDir.value as THREE.Vector3).copy(sunDir);
        (u.uSunColor.value as THREE.Color).copy(sunLight).multiplyScalar(1 - 0.85 * wr);
        u.uGlow.value = t * 0.28;
      }
      const ru = riverMat.uniforms;
      (ru.uHorizon.value as THREE.Color).copy(fog.color);
      (ru.uZenith.value as THREE.Color).copy(zenithDay).lerp(zenithDusk, t).lerp(fog.color, wr * 0.6);
      (ru.uSunDir.value as THREE.Vector3).copy(sunDir);
      (ru.uSunColor.value as THREE.Color).copy(sunLight).multiplyScalar(1 - 0.85 * wr);
      ru.uTime.value = weather.time;
      ru.uRain.value = wr;
      const lu = lightsMat.uniforms;
      lu.uOn.value = THREE.MathUtils.smoothstep(t, 0.35, 0.8) * (1 - 0.35 * wr) * (1 - 0.5 * wm);
      lu.uTime.value = weather.time;
      lu.uScale.value = height * 0.9;
      rainColor.copy(rainDay).lerp(rainDusk, t);

      if (post) {
        post.atmosphere({
          fogColor: fog.color,
          sunColor: tmpColor.copy(sunLight).multiplyScalar(0.22),
          sunDir,
          density: 0.004 + 0.012 * wm + 0.006 * wr,
          falloff: 0.055,
          base: VALLEY_FLOOR,
          distance: 0,
          skyFog: 0,
          mie: lerp(0.35, 0.6, t) * (1 - 0.6 * wr),
          mist: Math.min(1, 0.4 + wm * 0.6 + wr * 0.2),
          decks: [VALLEY_FLOOR + 10, VALLEY_FLOOR + 34],
          droplets: 0,
          time: weather.time,
        });
        post.bloom(bloomFor(t));
        const grade = mixGrade(gradeDay, gradeDusk, t);
        const wet = gradeForMood("", wr);
        post.grade({ ...grade, saturation: grade.saturation * wet.saturation, contrast: grade.contrast * wet.contrast, vignette: grade.vignette + (wet.vignette - 0.18) });
      }

      const drift = reduced ? 0 : now / 1000;
      mist.forEach(({ mesh, mat, base }, i) => {
        mat.color.copy(mistDay).lerp(mistDusk, t);
        mat.opacity = Math.min(1, lerp(LOOK.day.mistO, LOOK.dusk.mistO, t) * base.o * (1 + 0.8 * wm + 0.4 * wr));
        mesh.position.x = base.x + Math.sin(drift * 0.035 + i * 2.1) * 14;
        mesh.position.z = base.z + Math.cos(drift * 0.027 + i) * 6;
      });
    };

    /** Advance every eased value by dt; true when nothing is left to move. */
    const step = (now: number, dt: number) => {
      const c = controlRef.current;
      const ease = (v: number, to: number, rate: number) => (reduced ? to : v + (to - v) * (1 - Math.exp(-dt * rate)));
      let settled = true;
      const near = (a: number, b: number, eps = 1e-3) => Math.abs(a - b) < eps;

      const eTo = Math.max(c.explode, c.nudge);
      s.e = ease(s.e, eTo, 3.2);
      settled &&= near(s.e, eTo);
      s.yaw = ease(s.yaw, c.yaw, 7);
      settled &&= near(s.yaw, c.yaw, 0.02);
      if (!c.steered) s.sway = ease(s.sway, swayAt(now), 2.5);
      s.dusk = ease(s.dusk, c.dusk, 1.6);
      settled &&= near(s.dusk, c.dusk);

      weather.target = c.weather;
      const before = weather.rain + weather.mist + weather.wet + weather.gust;
      stepWeather(weather, dt, { snap: reduced, still: reduced });
      settled &&= Math.abs(weather.rain + weather.mist + weather.wet + weather.gust - before) < 1e-4;
      foliageDt += dt;

      const focus = c.focus;
      s.dim = ease(s.dim, focus ? 1 : 0, 6);
      settled &&= near(s.dim, focus ? 1 : 0);

      let focusY = 0;
      let focusN = 0;
      const lampsOn = lerp(LOOK.day.lamps, LOOK.dusk.lamps, s.dusk);
      for (const g of groups) {
        const to = focus?.includes(g.id) ? 1 : 0;
        g.glow = ease(g.glow, to, 6);
        settled &&= near(g.glow, to);
        const lift = g.order * GAP * s.e;
        g.root.position.y = lift;
        if (g.loft) g.loft.position.y = MEZZ_GAP * s.e;
        g.stone.emissiveIntensity = g.glow * 0.3;
        g.concrete.emissiveIntensity = g.glow * 0.3;
        g.glass.emissiveIntensity = Math.max(0, lampsOn + g.glow * 0.9 - s.dim * (1 - g.glow) * lampsOn * 0.45);
        g.edges.opacity = g.glow * 0.9;
        g.edges.visible = g.glow > 0.005;
        if (to) {
          focusY += g.centre + lift;
          focusN += 1;
        }
      }

      // Look a little toward the highlighted level; pitch up for the upper floors.
      const restY = 10 + 4 * GAP * s.e * 0.75;
      const centre = focusN ? focusY / focusN : restY;
      const tyTo = focusN ? restY + (centre - restY) * 0.45 : restY;
      const pitchTo = focusN ? BASE_PITCH + Math.max(-4, Math.min(6, (centre - 14) / 2.5)) : BASE_PITCH;
      s.ty = ease(s.ty, tyTo, 3);
      s.pitch = ease(s.pitch, pitchTo, 3);
      settled &&= near(s.ty, tyTo) && near(s.pitch, pitchTo);

      // Falling rain keeps the loop running (unless motion is reduced: then it hangs still).
      return settled && (c.steered || reduced) && (reduced || weather.rain < 0.01);
    };

    const place = () => {
      const c = controlRef.current;
      const bearing = ((BASE_BEARING + s.sway + s.yaw) * Math.PI) / 180;
      const elev = (s.pitch * Math.PI) / 180;
      const aspect = width / height;
      const fit = aspect < 1 ? 1.3 : aspect < 1.25 ? 1.08 : 1;
      const dist = (BASE_DIST + 16 * s.e) * fit;
      const flat = Math.cos(elev) * dist;
      target.y = s.ty;
      camera.position.set(target.x + Math.sin(bearing) * flat, target.y + Math.sin(elev) * dist, target.z - Math.cos(bearing) * flat);
      camera.lookAt(target);
      camera.updateMatrixWorld();

      hotspots.forEach((h, i) => {
        const el = beaconRefs.current[i];
        if (!el) return;
        const lift = (orderOf.get(h.level) ?? 0) * GAP * s.e + (h.mezzanine ? MEZZ_GAP * s.e : 0);
        projected.set(h.position[0], h.position[1] + lift, h.position[2]).project(camera);
        const visible = projected.z < 1 && Math.abs(projected.x) < 1.05 && Math.abs(projected.y) < 1.05;
        el.style.transform = `translate3d(${(((projected.x + 1) / 2) * width).toFixed(1)}px, ${(((1 - projected.y) / 2) * height).toFixed(1)}px, 0)`;
        el.style.opacity = !visible ? "0" : c.focus && !c.focus.includes(h.level) ? "0.35" : "1";
      });
    };

    const resize = () => {
      width = Math.max(1, host.clientWidth);
      height = Math.max(1, host.clientHeight);
      renderer.setSize(width, height, false);
      post?.setSize(width, height, renderer.getPixelRatio());
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };

    let raf = 0;
    let last = 0;
    let inView = true;
    let live = false;
    let readySent = false;
    const render = (now: number) => {
      if (!live) return;
      applyLook(now);
      place();
      publishWeather(weather);
      driveFoliage(foliageDt, sunDir, sunLight, reduced);
      foliageDt = 0;
      rain.update(camera, weather.time, weather.rain * (quality.high ? 1 : 0.5), weather.gust, rainColor, height);
      // Shadows and the pool mirror re-render only when something they show has changed.
      prepareFrame(renderer, scene, camera);
      if (post) post.render(1 / 60);
      else renderer.render(scene, camera);
      if (!readySent) {
        readySent = true;
        onReady(true);
      }
    };
    // Frame timer for the quality tier: over 2 s of back-to-back frames, an average under
    // 30 fps drops to the low tier (pixel ratio 1, no MSAA, half-res bloom, half the rain).
    // It never steps back up, so a GPU on the edge cannot oscillate. The first frames
    // (shader compiles, texture uploads) are not counted.
    const timer = { ms: 0, frames: 0, warmup: 45 };
    const lowerTier = () => {
      setQualityHigh(false);
      renderer.setPixelRatio(pixelRatio());
      const tier = postTier();
      post?.setQuality(tier.samples, tier.bloom);
      resize();
    };
    const time = (interval: number) => {
      if (!quality.high) {
        if (renderer.getPixelRatio() !== pixelRatio()) lowerTier();
        return;
      }
      if (interval <= 0 || interval > 250) return; // first frame after a pause, or a tab switch
      if (timer.warmup > 0) {
        timer.warmup -= 1;
        return;
      }
      timer.ms += interval;
      timer.frames += 1;
      if (timer.ms < 2000) return;
      const slow = timer.ms / timer.frames > 1000 / 30;
      timer.ms = 0;
      timer.frames = 0;
      if (slow) lowerTier();
    };
    const frame = (now: number) => {
      raf = 0;
      if (!inView || document.hidden || !live) return;
      const interval = now - last;
      const dt = Math.min(0.1, Math.max(0, interval / 1000));
      last = now;
      const idle = step(now, dt);
      render(now);
      time(interval);
      // Mist keeps drifting while the view sways; a steered, settled view goes idle.
      if (!idle) raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (raf || !inView || document.hidden || !live) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    resize();
    const ro = new ResizeObserver(() => {
      resize();
      if (inView && !document.hidden) render(performance.now());
    });
    ro.observe(host);
    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView) start();
      else stop();
    });
    io.observe(host);
    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVisibility);
    // A lost context (GPU reset, too many tabs): stop drawing and let the poster return.
    const onContextLost = (e: Event) => {
      e.preventDefault();
      live = false;
      stop();
      onReady(false);
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);
    const control = controlRef.current;
    control.wake = start;

    // Go live once the textures and sky have arrived (or failed, or 5 s passed): the
    // poster then crossfades to a fully dressed first frame, never a grey one.
    const goLive = () => {
      if (disposed || live) return;
      live = true;
      render(performance.now());
      start();
    };
    void assets.then(goLive);
    const fallback = window.setTimeout(goLive, 5000);

    return () => {
      disposed = true;
      window.clearTimeout(fallback);
      stop();
      control.wake = () => {};
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      onReady(false);
      post?.dispose();
      scene.environment = null;
      sun.shadow.dispose();
      for (const t of owned) t.dispose();
      for (const x of disposables) x.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [massing, hotspots, onReady, controlRef]);

  return (
    <div ref={hostRef} className="absolute inset-0">
      {hotspots.map((h, i) => (
        <Link
          key={h.id}
          href={h.href}
          ref={(el) => {
            beaconRefs.current[i] = el;
          }}
          tabIndex={-1}
          aria-hidden="true"
          data-cursor="360"
          className="group absolute left-0 top-0 z-[2] opacity-0 transition-opacity duration-500"
        >
          <span className="absolute -left-3 -top-3 flex size-6 items-center justify-center">
            <span className="beacon-pulse absolute inset-0 rounded-full border border-alabaster/80" />
            <span className="spec relative flex size-5 items-center justify-center rounded-full bg-alabaster text-[9px] text-navy-deep shadow-[0_0_0_1px_rgba(7,18,36,0.25)]">{h.index}</span>
          </span>
          <span className="spec pointer-events-none absolute left-5 top-0 -translate-y-1/2 whitespace-nowrap bg-navy-deep/85 px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-alabaster opacity-0 transition-opacity duration-300 group-hover:opacity-100">
            {h.label}
          </span>
        </Link>
      ))}
    </div>
  );
}
