"use client";

import Link from "next/link";
import type { Route } from "next";
import { useEffect, useRef, type RefObject } from "react";
import * as THREE from "three";
import { groundAt, VALLEY_FLOOR } from "@/lib/site-terrain";
import { palette } from "@/lib/tokens";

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
  wake: () => void;
}

interface PortalMassingProps {
  massing: MassingData;
  hotspots: PortalHotspot[];
  /** Stable callback (a state setter): true after the first frame has drawn. */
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
const BASE_DIST = 112;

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
 * Each level is its own group, so the stack can open (assembled ↔ exploded, revealing the
 * B1 terrace and the F5 mezzanine loft), a level can glow bronze, and the visitor can orbit.
 * The loop eases frame-rate independently and goes idle once settled; under reduced motion
 * it renders on demand only. Plain three keeps create/dispose deterministic under
 * <Activity>: everything is built in the effect and torn down in its cleanup.
 */
export function PortalMassing({ massing, hotspots, onReady, controlRef }: PortalMassingProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const beaconRefs = useRef<(HTMLAnchorElement | null)[]>([]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    } catch {
      return; // No WebGL: the SVG poster stays.
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.domElement.className = "absolute inset-0 h-full w-full";
    renderer.domElement.setAttribute("aria-hidden", "true");
    host.prepend(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(palette.navyDeep, 120, 300);
    const camera = new THREE.PerspectiveCamera(30, 1, 1, 900);
    const target = new THREE.Vector3(0, 10, -6);

    scene.add(new THREE.HemisphereLight("#9FB2C6", palette.navyDeep, 1.1));
    const sun = new THREE.DirectionalLight("#F6C9A0", 2.4);
    sun.position.set(60, 40, -30);
    scene.add(sun);

    const disposables: { dispose: () => void }[] = [];
    const track = <T extends { dispose: () => void }>(x: T) => {
      disposables.push(x);
      return x;
    };

    const bronze = new THREE.Color(palette.bronze);
    const stoneBase = track(new THREE.MeshStandardMaterial({ color: palette.travertine, roughness: 0.9, emissive: bronze, emissiveIntensity: 0 }));
    const glassBase = track(new THREE.MeshStandardMaterial({ color: "#16253F", roughness: 0.25, metalness: 0.2, emissive: "#F4C98A", emissiveIntensity: 0.22 }));
    const concreteBase = track(new THREE.MeshStandardMaterial({ color: "#8E8A80", roughness: 0.95, emissive: bronze, emissiveIntensity: 0 }));
    const timber = track(new THREE.MeshStandardMaterial({ color: "#8A6E52", roughness: 0.8 }));
    const water = track(new THREE.MeshStandardMaterial({ color: "#3D5E66", roughness: 0.15, emissive: "#3D5E66", emissiveIntensity: 0.25 }));
    const unitBox = track(new THREE.BoxGeometry(1, 1, 1));
    const unitEdges = track(new THREE.EdgesGeometry(unitBox));

    const model = new THREE.Group();
    scene.add(model);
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
        stone: track(stoneBase.clone()),
        concrete: track(concreteBase.clone()),
        glass: track(glassBase.clone()),
        edges: track(new THREE.LineBasicMaterial({ color: bronze, transparent: true, opacity: 0, depthWrite: false })),
      };
      const fins: { x: number; y: number; z: number; h: number }[] = [];
      const add = (parent: THREE.Object3D, mat: THREE.Material, [bw, bd, dz]: Box, y0: number, h: number) => {
        const mesh = new THREE.Mesh(unitBox, mat);
        mesh.scale.set(bw, h, bd);
        mesh.position.set(0, y0 + h / 2, dz);
        parent.add(mesh);
        const edge = new THREE.LineSegments(unitEdges, g.edges);
        edge.scale.copy(mesh.scale);
        edge.position.copy(mesh.position);
        parent.add(edge);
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
        add(root, g.glass, [pw, split - front, (front + split) / 2], level.elevation + slabT, glassH);
        add(root, g.glass, [pw, back - split, (split + back) / 2], level.elevation + slabT, massing.mezzanine - slabT);
        const loft = new THREE.Group();
        root.add(loft);
        g.loft = loft;
        add(loft, g.stone, [pw, back - split, (split + back) / 2], loftY, 0.3);
        add(loft, g.glass, [pw, back - split, (split + back) / 2], loftY + 0.3, level.elevation + level.height - loftY - 0.3);
        add(loft, g.stone, [w + 3.6, d * 0.72, -d * 0.18 - 1.6], level.elevation + level.height, 0.6);
        for (let x = -pw / 2 + 1.6; x < pw / 2 - 1; x += 2.4) fins.push({ x, y: level.elevation + slabT + glassH / 2, z: front - 0.35, h: glassH });
      } else {
        add(root, g.glass, v.pane, level.elevation + slabT, glassH);
        if (v.terrace) {
          add(root, g.stone, v.terrace, level.elevation - 0.75, 0.75);
          const pool = new THREE.Mesh(unitBox, water);
          pool.scale.set(26, 0.06, 5);
          pool.position.set(0, level.elevation + 0.03, v.terrace[2] - 2);
          root.add(pool);
        }
        if (level.use === "residential") {
          const [pw, pd, pdz] = v.pane;
          for (let x = -pw / 2 + 1.6; x < pw / 2 - 1; x += 2.4) fins.push({ x, y: level.elevation + slabT + glassH / 2, z: pdz - pd / 2 - 0.35, h: glassH });
        }
      }

      if (fins.length) {
        const mesh = track(new THREE.InstancedMesh(unitBox, timber, fins.length));
        const m = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        fins.forEach((f, i) => mesh.setMatrixAt(i, m.compose(new THREE.Vector3(f.x, f.y, f.z), q, new THREE.Vector3(0.18, f.h, 0.7))));
        root.add(mesh);
      }
      return g;
    });
    const orderOf = new Map(groups.map((g) => [g.id, g.order]));

    // The ridge the building is stepped into, with a bronze survey mesh over it.
    const terrain = (size: number, segments: number, lift: number) => {
      const geo = track(new THREE.PlaneGeometry(size, size, segments, segments));
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, 0, -40);
      const pos = geo.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) pos.setY(i, groundAt(pos.getX(i), pos.getZ(i)) + lift);
      geo.computeVertexNormals();
      return geo;
    };
    const groundMat = track(new THREE.MeshStandardMaterial({ color: palette.navyPanel, roughness: 1, flatShading: true }));
    scene.add(new THREE.Mesh(terrain(320, 160, 0), groundMat));
    const meshMat = track(new THREE.MeshBasicMaterial({ color: palette.bronze, wireframe: true, transparent: true, opacity: 0.13 }));
    scene.add(new THREE.Mesh(terrain(320, 48, 0.08), meshMat));
    const valleyGeo = track(new THREE.PlaneGeometry(1200, 1200));
    const valley = new THREE.Mesh(valleyGeo, groundMat);
    valley.rotation.x = -Math.PI / 2;
    valley.position.y = VALLEY_FLOOR - 0.5;
    scene.add(valley);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const projected = new THREE.Vector3();
    let width = 1;
    let height = 1;

    const swayAt = (now: number) => (reduced ? 0 : Math.sin((now / 1000) * 0.08) * 24);
    const s = { e: 0, yaw: 0, sway: swayAt(performance.now()), ty: target.y, pitch: BASE_PITCH, dim: 0 };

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

      const focus = c.focus;
      s.dim = ease(s.dim, focus ? 1 : 0, 6);
      settled &&= near(s.dim, focus ? 1 : 0);

      let focusY = 0;
      let focusN = 0;
      for (const g of groups) {
        const to = focus?.includes(g.id) ? 1 : 0;
        g.glow = ease(g.glow, to, 6);
        settled &&= near(g.glow, to);
        const lift = g.order * GAP * s.e;
        g.root.position.y = lift;
        if (g.loft) g.loft.position.y = MEZZ_GAP * s.e;
        g.stone.emissiveIntensity = g.glow * 0.32;
        g.concrete.emissiveIntensity = g.glow * 0.32;
        g.glass.emissiveIntensity = 0.22 + g.glow * 0.3 - s.dim * (1 - g.glow) * 0.12;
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

      return settled && (c.steered || reduced);
    };

    const place = () => {
      const c = controlRef.current;
      const bearing = ((BASE_BEARING + s.sway + s.yaw) * Math.PI) / 180;
      const elev = (s.pitch * Math.PI) / 180;
      const dist = BASE_DIST + 16 * s.e;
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
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };

    let raf = 0;
    let last = 0;
    let inView = true;
    let readySent = false;
    const render = () => {
      place();
      renderer.render(scene, camera);
      if (!readySent) {
        readySent = true;
        onReady(true);
      }
    };
    const frame = (now: number) => {
      raf = 0;
      if (!inView || document.hidden) return;
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      const idle = step(now, dt);
      render();
      if (!idle) raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (raf || !inView || document.hidden) return;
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
      render();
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
    const control = controlRef.current;
    control.wake = start;
    start();

    return () => {
      stop();
      control.wake = () => {};
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      onReady(false);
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
          className="group absolute left-0 top-0 opacity-0 transition-opacity duration-500"
        >
          <span className="absolute -left-3 -top-3 flex size-6 items-center justify-center">
            <span className="beacon-pulse absolute inset-0 rounded-full border border-alabaster/70" />
            <span className="spec relative flex size-5 items-center justify-center rounded-full bg-alabaster text-[9px] text-navy-deep">{h.index}</span>
          </span>
          <span className="spec pointer-events-none absolute left-5 top-0 -translate-y-1/2 whitespace-nowrap bg-navy-deep/85 px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-alabaster opacity-0 transition-opacity duration-300 group-hover:opacity-100">
            {h.label}
          </span>
        </Link>
      ))}
    </div>
  );
}
