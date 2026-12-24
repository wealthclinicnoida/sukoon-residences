"use client";

import Link from "next/link";
import type { Route } from "next";
import { useEffect, useRef } from "react";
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
}

export interface PortalHotspot {
  id: string;
  index: number;
  label: string;
  position: readonly [number, number, number];
  href: Route;
}

interface PortalMassingProps {
  massing: MassingData;
  hotspots: PortalHotspot[];
  /** Stable callback (a state setter): true after the first frame has drawn. */
  onReady: (ready: boolean) => void;
}

type Box = [w: number, d: number, dz: number];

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
 * Plain three.js massing model for the landing teaser (the full R3F tour lives on /explore).
 * Plain three keeps create/dispose deterministic under <Activity>: everything is built in
 * the effect and torn down in its cleanup, including the WebGL context.
 */
export function PortalMassing({ massing, hotspots, onReady }: PortalMassingProps) {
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
    scene.fog = new THREE.Fog(palette.navyDeep, 120, 280);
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

    const stone = track(new THREE.MeshStandardMaterial({ color: palette.travertine, roughness: 0.9 }));
    const glass = track(new THREE.MeshStandardMaterial({ color: "#16253F", roughness: 0.25, metalness: 0.2, emissive: "#F4C98A", emissiveIntensity: 0.22 }));
    const timber = track(new THREE.MeshStandardMaterial({ color: "#8A6E52", roughness: 0.8 }));
    const unitBox = track(new THREE.BoxGeometry(1, 1, 1));

    const model = new THREE.Group();
    scene.add(model);
    const slabT = 0.45;
    const finsPerLevel: { x: number; y: number; z: number; h: number }[] = [];

    const concrete = track(new THREE.MeshStandardMaterial({ color: "#8E8A80", roughness: 0.95 }));
    const water = track(new THREE.MeshStandardMaterial({ color: "#3D5E66", roughness: 0.15, emissive: "#3D5E66", emissiveIntensity: 0.25 }));
    const addBox = (mat: THREE.Material, [w, d, dz]: Box, y0: number, h: number) => {
      const mesh = new THREE.Mesh(unitBox, mat);
      mesh.scale.set(w, h, d);
      mesh.position.set(0, y0 + h / 2, dz);
      model.add(mesh);
    };

    for (const level of massing.levels) {
      const v = volumes(level.use, massing.width, massing.depth);
      const glassH = level.height - slabT;
      if (v.solid) {
        // The plinth runs down into the slope.
        addBox(concrete, v.slab, level.elevation - 3, level.height + 3);
        continue;
      }
      addBox(stone, v.slab, level.elevation, slabT);
      addBox(glass, v.pane, level.elevation + slabT, glassH);
      if (v.terrace) {
        addBox(stone, v.terrace, level.elevation - 0.75, 0.75);
        addBox(water, [26, 5, v.terrace[2] - 2], level.elevation, 0.06);
      }
      if (level.use === "residential" || level.use === "sky-villa") {
        const [pw, pd, pdz] = v.pane;
        for (let x = -pw / 2 + 1.6; x < pw / 2 - 1; x += 2.4) {
          finsPerLevel.push({ x, y: level.elevation + slabT + glassH / 2, z: pdz - pd / 2 - 0.35, h: glassH });
        }
      }
    }
    const top = massing.levels[massing.levels.length - 1];
    const roof = new THREE.Mesh(unitBox, stone);
    roof.scale.set(massing.width + 3.6, 0.6, massing.depth * 0.72);
    roof.position.set(0, top.elevation + top.height + 0.3, -massing.depth * 0.18 - 1.6);
    model.add(roof);

    const fins = new THREE.InstancedMesh(unitBox, timber, finsPerLevel.length);
    const m = new THREE.Matrix4();
    finsPerLevel.forEach((f, i) => {
      m.compose(new THREE.Vector3(f.x, f.y, f.z), new THREE.Quaternion(), new THREE.Vector3(0.18, f.h, 0.7));
      fins.setMatrixAt(i, m);
    });
    model.add(fins);
    track(fins);

    // The ridge the building is stepped into, with a bronze survey mesh over it.
    const terrain = (size: number, segments: number, lift: number) => {
      const g = track(new THREE.PlaneGeometry(size, size, segments, segments));
      g.rotateX(-Math.PI / 2);
      g.translate(0, 0, -40);
      const pos = g.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) pos.setY(i, groundAt(pos.getX(i), pos.getZ(i)) + lift);
      g.computeVertexNormals();
      return g;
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

    const place = (t: number) => {
      // A slow sway around the north-north-west view rather than a full spin.
      const bearing = ((330 + (reduced ? 0 : Math.sin(t * 0.08) * 24)) * Math.PI) / 180;
      const elev = (12 * Math.PI) / 180;
      const dist = 112;
      const flat = Math.cos(elev) * dist;
      camera.position.set(target.x + Math.sin(bearing) * flat, target.y + Math.sin(elev) * dist, target.z - Math.cos(bearing) * flat);
      camera.lookAt(target);
      camera.updateMatrixWorld();

      hotspots.forEach((h, i) => {
        const el = beaconRefs.current[i];
        if (!el) return;
        projected.set(h.position[0], h.position[1], h.position[2]).project(camera);
        const visible = projected.z < 1 && Math.abs(projected.x) < 1.05 && Math.abs(projected.y) < 1.05;
        el.style.transform = `translate3d(${(((projected.x + 1) / 2) * width).toFixed(1)}px, ${(((1 - projected.y) / 2) * height).toFixed(1)}px, 0)`;
        el.style.opacity = visible ? "1" : "0";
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
    let inView = true;
    let readySent = false;
    const render = (now: number) => {
      place(now / 1000);
      renderer.render(scene, camera);
      if (!readySent) {
        readySent = true;
        onReady(true);
      }
    };
    const frame = (now: number) => {
      raf = 0;
      if (!inView || document.hidden) return;
      render(now);
      if (!reduced) raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (!raf && inView && !document.hidden) raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    resize();
    const ro = new ResizeObserver(() => {
      resize();
      render(performance.now());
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
    start();

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      onReady(false);
      for (const d of disposables) d.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [massing, hotspots, onReady]);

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
