"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { project } from "@/data/project";
import { introCrest } from "@/lib/assets";
import { motion as motionTokens } from "@/lib/tokens";
import type { Atmosphere, CrestRenderer } from "./preloader-engine";
import { crestGeometry as G } from "./preloader-geometry";

declare global {
  interface Window {
    /** performance.now() when the head script started the intro (layout.tsx). */
    __sukoonIntroT0?: number;
    /** True when `?preloader=1` asked for the intro: the overture then always plays in full. */
    __sukoonIntroPreview?: boolean;
  }
}

/**
 * Choreography, in seconds from the moment the crest engine starts (nominally 0.30 s after
 * first paint; Act I before that is pure CSS: the velvet, the horizon thread, the halo).
 *
 *   Act II   bloom        0.00 → 1.15   both lotus crowns draw outward from the spine
 *   Act III  SUKOON       0.66 → 1.54   rises out of the thread, tracking settles outward
 *            RES(I)DENCES 0.92 → 1.68   settles beneath; the brackets open around the I
 *            engraving    1.25          NARENDRA NAGAR · RISHIKESH
 *   Act IV   foil sweep   1.56 → 2.12   champagne glint clipped to the gold
 *            hold         → 2.25        then waits for the hero photograph and the fonts
 *   Act V    parting      1.05 s        the velvet opens along the thread onto the hero, the
 *                                       crest split at its own thread riding away on it
 */
const TL = {
  lead: 0.3,
  bloom: 1.15,
  sukoon: { start: 0.66, spread: 0.14, dur: 0.74 },
  residences: { start: 0.92, spread: 0.12, dur: 0.64 },
  brackets: { start: 1.04, dur: 0.82 },
  engrave: 1.25,
  sweep: { start: 1.56, dur: 0.56 },
  hold: 2.25,
} as const;
/** From first paint: the parting starts by this, whatever is still loading (budget 4.5 s). */
const EXIT_BY = (motionTokens.preloaderBudgetMs - motionTokens.preloaderExitMs) / 1000;
/**
 * A preview (`?preloader=1`) times the overture from the moment the engine is ready, so a slow
 * hydration (the dev bundle takes seconds) never cuts it short: it waits up to this long after
 * the hold for the hero and the fonts, and parts by PREVIEW_CAP from first paint regardless.
 */
const PREVIEW_GRACE = 0.6;
const PREVIEW_CAP = 8.5;
/**
 * Not a preview: if the WebGL overture has not begun by this (from first paint), the CSS
 * reveal of the same artwork plays instead, which lands exactly on the budget. Before React
 * arrives the stylesheet starts it by itself at this moment (globals.css).
 */
const CSS_START = EXIT_BY - TL.hold;
/** Below this much time before the parting, part at once. */
const MIN_GLIMPSE = 0.6;
/** A fast exit (skip, or an engine that arrived too late to play the whole overture). */
const FAST_EXIT_MS = 700;
const BASE_LIGHT: readonly [number, number] = [-0.42, -0.62];

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** CSS-style cubic-bezier easing. */
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const ax = 3 * x1 - 3 * x2 + 1;
  const bx = 3 * x2 - 6 * x1;
  const cx = 3 * x1;
  const ay = 3 * y1 - 3 * y2 + 1;
  const by = 3 * y2 - 6 * y1;
  const cy = 3 * y1;
  const x = (t: number) => ((ax * t + bx) * t + cx) * t;
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (p: number) => {
    const v = clamp01(p);
    let t = v;
    for (let i = 0; i < 6; i += 1) {
      const d = dx(t);
      if (Math.abs(d) < 1e-6) break;
      t -= (x(t) - v) / d;
    }
    t = clamp01(t);
    return ((ay * t + by) * t + cy) * t;
  };
}
const easeBloom = bezier(0.45, 0.05, 0.25, 1);
const easeSweep = bezier(0.42, 0, 0.25, 1);
const easeSettle = bezier(0.22, 1, 0.36, 1);

/** Glyph start offsets, centre-out from the spine. */
function staggers(glyphs: readonly (readonly number[])[], spread: number) {
  const dist = glyphs.map(([a, b]) => Math.abs((a + b) / 2 - G.spine));
  const max = Math.max(...dist);
  return dist.map((d) => (d / max) * spread);
}
const SUKOON_DELAY = staggers(G.sukoon.glyphs, TL.sukoon.spread);
const RES_DELAY = staggers(G.residences.glyphs, TL.residences.spread);

/** Resolves when the hero photograph is decoded and the fonts are ready, or after `maxMs`. */
function contentReady(maxMs: number): Promise<void> {
  const img = document.querySelector<HTMLImageElement>("#hero img");
  const decoded = img
    ? new Promise<void>((resolve) => {
        const done = () => {
          img.decode().then(resolve, resolve);
        };
        if (img.complete && img.naturalWidth) done();
        else {
          img.addEventListener("load", done, { once: true });
          img.addEventListener("error", () => resolve(), { once: true });
        }
      })
    : Promise.resolve();
  const fonts = document.fonts ? document.fonts.ready.then(() => undefined) : Promise.resolve();
  return Promise.race([Promise.all([decoded, fonts]).then(() => undefined), new Promise<void>((r) => setTimeout(r, maxMs))]);
}

type Engine = typeof import("./preloader-engine");
interface Booted {
  engine: Engine;
  canvas: HTMLCanvasElement;
  renderer: CrestRenderer | null;
}
let boot: Promise<Booted | null> | null = null;

/**
 * Starts the crest engine as soon as this module runs, while React is still hydrating, so the
 * overture is ready about when the page is: the chunk downloads, the textures upload and the
 * shader compiles alongside hydration, on a canvas of the engine's own that the component then
 * places in the overlay. Repeat views never call it, so they never download the engine.
 */
function bootEngine(): Promise<Booted | null> {
  boot ??= import("./preloader-engine")
    .then(async (engine) => {
      const canvas = document.createElement("canvas");
      canvas.className = "preloader-crest";
      canvas.setAttribute("aria-hidden", "true");
      return { engine, canvas, renderer: await engine.createCrestRenderer(canvas, introCrest) };
    })
    .catch(() => null);
  return boot;
}
/** Frees the booted engine (now, or when it arrives) and forgets it. */
function disposeBoot() {
  const booted = boot;
  boot = null;
  void booted?.then((b) => b?.renderer?.dispose());
}
if (typeof window !== "undefined" && document.documentElement.dataset.intro === "pending") void bootEngine();

const subscribeIntro = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-intro"] });
  return () => observer.disconnect();
};
const introSnapshot = () => document.documentElement.dataset.intro ?? "seen";
const serverIntroSnapshot = () => "pending";

/**
 * First-visit preloader: the Sukoon crest drawn in molten gold on midnight velvet, then the
 * velvet parts along the horizon thread straight onto the hero.
 *
 * - The page is server-rendered underneath, whole and crawlable; this is a fixed overlay.
 *   Without JS it never shows. The head script (layout.tsx) arms it before first paint on
 *   the first view of a session (or always with ?preloader=1) and disarms it under reduced
 *   motion; a failsafe there parts the velvet if React never arrives.
 * - The crest engine (WebGL, see preloader-engine.ts) loads with a dynamic import only when
 *   the intro plays, booting alongside hydration; without WebGL a CSS reveal of the same
 *   artwork takes its place, and so it does when the engine is too late for the budget.
 * - Click, tap, Escape, Space, Enter, Tab or a scroll skips to a fast parting.
 * - The parting starts by 3.45 s whatever is still loading (a late start plays the overture
 *   up to about twice as fast; a `?preloader=1` preview instead plays it in full once the
 *   engine is ready, capped at 8.5 s); afterwards every loop, timer, canvas and GL context is
 *   released and the overlay unmounts.
 */
export function Preloader() {
  const phase = useSyncExternalStore(subscribeIntro, introSnapshot, serverIntroSnapshot);
  const rootRef = useRef<HTMLDivElement>(null);
  const crestHostRef = useRef<HTMLDivElement>(null);
  const atmosRef = useRef<HTMLCanvasElement>(null);
  const haloRef = useRef<HTMLDivElement>(null);
  const seamTopRef = useRef<HTMLSpanElement>(null);
  const seamBottomRef = useRef<HTMLSpanElement>(null);
  const whisperRef = useRef<HTMLSpanElement>(null);
  const splitTopRef = useRef<HTMLCanvasElement>(null);
  const splitBottomRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const html = document.documentElement;
    const root = rootRef.current;
    const crestHost = crestHostRef.current;
    const atmosCanvas = atmosRef.current;
    const halo = haloRef.current;
    const seamTop = seamTopRef.current;
    const seamBottom = seamBottomRef.current;
    const whisper = whisperRef.current;
    const splitTop = splitTopRef.current;
    const splitBottom = splitBottomRef.current;
    if (!root || !crestHost || !atmosCanvas || !halo || !seamTop || !seamBottom || !whisper || !splitTop || !splitBottom) return;
    if (html.dataset.intro !== "pending") return;
    // Arrived after the stylesheet began the CSS reveal: keep it running, on its own clock
    // (set before the flip below, so the animation never restarts).
    const cssFromPaint = window.__sukoonIntroPreview !== true && performance.now() - (window.__sukoonIntroT0 ?? 0) >= CSS_START * 1000;
    if (cssFromPaint) {
      root.dataset.cssFrom = "paint";
      root.dataset.engine = "css";
    }
    html.dataset.intro = "playing";

    const T0 = window.__sukoonIntroT0 ?? performance.now();
    const preview = window.__sukoonIntroPreview === true;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    let disposed = false;
    let exited = false;
    let finished = false;
    let fast = false;
    let ready = false;
    let startAt = 0; // performance.now() when the engine began; 0 until then
    let speed = 1;
    let exitAt = 0;
    // performance.now() by which the parting starts, whatever is still loading.
    let exitBy = T0 + (preview ? PREVIEW_CAP : EXIT_BY) * 1000;
    let capTimer = 0;
    let raf = 0;
    let last = 0;
    let engraved = false;
    let split = false;
    let renderer: CrestRenderer | null = null;
    let crestCanvas: HTMLCanvasElement | null = null;
    let atmosphere: Atmosphere | null = null;
    let crestBox = { x: 0, y: 0, w: 0, h: 0 };
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const timers: number[] = [];
    const sukoon = new Array<number>(6).fill(0);
    const residences = new Array<number>(12).fill(0);

    // ---- layout: the crest's thread sits exactly on the velvet's seam (the viewport centre) ----
    let pad = 0.05;
    const layout = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      // Half the height at most, and on phones ~70% of the width, so the velvet keeps its air.
      const h = Math.min(vh * 0.5, vw * (vw < 640 ? 0.7 : 0.78) * (G.height / G.width), 500);
      const w = (h * G.width) / G.height;
      crestBox = { x: vw / 2 - w / 2, y: vh / 2 - (G.thread / G.height) * h, w, h };
      const snap = (v: number) => Math.round(v * dpr) / dpr;
      const cw = snap(w * (1 + 2 * pad));
      const ch = snap(h * (1 + 2 * pad));
      const left = snap(crestBox.x - pad * w);
      const top = snap(crestBox.y - pad * h);
      if (crestCanvas) {
        Object.assign(crestCanvas.style, { left: `${left}px`, top: `${top}px`, width: `${cw}px`, height: `${ch}px` });
        crestCanvas.style.transformOrigin = `50% ${(((G.thread / G.height) * h + pad * h) / ch) * 100}%`;
      }
      // The parting's two halves of the crest, one per velvet plane, at the same place on screen;
      // each plane clips its copy at the thread.
      const bottomPlaneTop = splitBottom.parentElement?.offsetTop ?? vh / 2;
      Object.assign(splitTop.style, { left: `${left}px`, top: `${top}px`, width: `${cw}px`, height: `${ch}px` });
      Object.assign(splitBottom.style, { left: `${left}px`, top: `${top - bottomPlaneTop}px`, width: `${cw}px`, height: `${ch}px` });
      renderer?.resize(cw, ch, dpr);
      atmosphere?.resize(vw, vh, dpr);
    };

    // ---- the frame loop (runs only while the engine plays and the parting finishes) ----
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      const t = Math.max(0, ((now - startAt) / 1000) * speed);
      if (!exited && ((t >= TL.hold && ready) || now >= exitBy)) exit(false);
      const out = exited ? clamp01((now - exitAt) / (fast ? FAST_EXIT_MS : motionTokens.preloaderExitMs)) : 0;

      pointer.x += (pointer.tx - pointer.x) * 0.06;
      pointer.y += (pointer.ty - pointer.y) * 0.06;

      const bloomP = clamp01(t / TL.bloom);
      const bloom = easeBloom(bloomP) * 1.06;
      for (let i = 0; i < 6; i += 1) sukoon[i] = clamp01((t - TL.sukoon.start - SUKOON_DELAY[i]) / TL.sukoon.dur);
      // The brackets descend with the I they hold, then open outward around it.
      for (let i = 0; i < 12; i += 1) {
        const j = i === 3 || i === 5 ? 4 : i;
        residences[i] = clamp01((t - TL.residences.start - RES_DELAY[j]) / TL.residences.dur);
      }
      const open = clamp01((t - TL.brackets.start) / TL.brackets.dur);
      const sweepP = clamp01((t - TL.sweep.start) / TL.sweep.dur);
      if (renderer && crestCanvas && !split) {
        renderer.render({
          bloom,
          sukoon,
          residences,
          open,
          sweep: -0.35 + 1.7 * easeSweep(sweepP),
          sweepAmount: Math.sin(Math.PI * sweepP),
          glow: 0,
          light: [BASE_LIGHT[0] + pointer.x * 0.45, BASE_LIGHT[1] + pointer.y * 0.35],
        });
        // The parting: the crest splits along its own thread and rides away on the velvet.
        // Copied in the same task as the draw, while the GL buffer still holds the frame.
        if (exited) {
          split = true;
          const source = crestCanvas;
          for (const half of [splitTop, splitBottom]) {
            half.width = source.width;
            half.height = source.height;
            half.getContext("2d")?.drawImage(source, 0, 0);
          }
          root.setAttribute("data-split", "");
        }
      }
      atmosphere?.frame({
        time: t,
        dt,
        wake: clamp01(bloomP * 1.4),
        fade: 1 - out,
        bloom,
        pointer,
        crest: crestBox,
      });

      // The halo breathes with the drawing; the thread brightens as the lockup crosses it.
      halo.style.opacity = (0.4 + 0.6 * easeBloom(bloomP) + 0.06 * Math.sin(t * 1.7)).toFixed(3);
      const lockup = clamp01((t - 0.55) / 0.5) * (1 - 0.55 * clamp01((t - 1.35) / 0.6));
      const flare = exited ? Math.min(1, out * 6) * (1 - out) : 0;
      seamTop.style.opacity = Math.max(0.6 + 0.38 * lockup, flare).toFixed(3);
      seamBottom.style.opacity = exited ? flare.toFixed(3) : "0";
      whisper.style.transform = `scaleX(${easeSettle(clamp01(t / TL.hold)).toFixed(4)})`;
      if (!engraved && t >= TL.engrave) {
        engraved = true;
        root.setAttribute("data-engrave", "");
      }
    };

    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };
    const release = () => {
      stop();
      // Only what this run took: StrictMode's discarded first run must leave the engine be.
      if (renderer) disposeBoot();
      atmosphere?.dispose();
      renderer = null;
      atmosphere = null;
      window.removeEventListener("resize", layout);
      window.removeEventListener("pointermove", onMove);
    };

    // ---- the parting ----
    function exit(quick: boolean) {
      if (exited) return;
      exited = true;
      fast = quick;
      exitAt = performance.now();
      removeSkip();
      if (quick) html.setAttribute("data-intro-fast", "");
      html.setAttribute("data-intro-played", "");
      html.dataset.intro = "exit";
      timers.push(
        window.setTimeout(
          () => {
            finished = true;
            release();
            html.removeAttribute("data-intro-fast");
            html.dataset.intro = "done";
          },
          quick ? FAST_EXIT_MS : motionTokens.preloaderExitMs,
        ),
      );
    }

    // ---- skipping: click, tap, Escape, Space, Enter, Tab, wheel or touch scroll ----
    let swallowUntil = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
        e.preventDefault();
        exit(true);
      } else if (e.key === "Tab") exit(true);
    };
    const onDown = () => {
      swallowUntil = performance.now() + 650;
      exit(true);
    };
    // The click that follows a skip tap lands after the overlay stops taking pointer events:
    // swallow it so it never presses a hero button by accident.
    const onClick = (e: MouseEvent) => {
      if (performance.now() < swallowUntil) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const onScrollIntent = () => exit(true);
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("click", onClick, true);
    window.addEventListener("wheel", onScrollIntent, { passive: true });
    window.addEventListener("touchmove", onScrollIntent, { passive: true });
    function removeSkip() {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("wheel", onScrollIntent);
      window.removeEventListener("touchmove", onScrollIntent);
      timers.push(window.setTimeout(() => window.removeEventListener("click", onClick, true), 700));
    }
    if (finePointer) window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("resize", layout);

    // ---- readiness, hard cap, and the engine ----
    contentReady(3200).then(() => {
      ready = true;
    });
    const armCap = () => {
      window.clearTimeout(capTimer);
      capTimer = window.setTimeout(() => exit(false), Math.max(0, exitBy - performance.now()));
      timers.push(capTimer);
    };
    armCap();
    // If the engine is still not ready by CSS_START, the CSS reveal plays instead, so the
    // velvet never parts on an empty stage.
    if (!preview && !cssFromPaint) {
      const cssBy = T0 + CSS_START * 1000 - performance.now();
      timers.push(window.setTimeout(() => start("css"), Math.max(0, cssBy)));
    }

    const start = (mode: "gl" | "css") => {
      if (disposed || exited || startAt) return;
      const now = performance.now();
      const at = cssFromPaint ? T0 + CSS_START * 1000 : Math.max(now, T0 + TL.lead * 1000);
      if (preview) {
        exitBy = Math.min(T0 + PREVIEW_CAP * 1000, at + (TL.hold + PREVIEW_GRACE) * 1000);
        armCap();
      } else {
        const available = EXIT_BY - (at - T0) / 1000;
        // Too late for even a glimpse inside the budget: part straight away.
        if (available < MIN_GLIMPSE) {
          exit(false);
          return;
        }
        // Late: play the whole overture quicker (up to about twice) so the parting lands on budget.
        speed = Math.max(1, TL.hold / available);
      }
      startAt = at;
      root.dataset.engine = mode;
      root.style.setProperty("--intro-rate", speed.toFixed(3));
      // For reviews and the frame harness: when the overture began, from first paint.
      root.dataset.start = String(Math.round(startAt - T0));
      layout();
      raf = requestAnimationFrame(frame);
    };

    if (cssFromPaint) start("css");
    bootEngine().then((booted) => {
      if (disposed) return; // StrictMode's discarded first run: the next run takes the engine
      if (exited || startAt) {
        disposeBoot(); // arrived after a skip, the hard cap, or the CSS reveal: free it at once
        return;
      }
      if (!booted) {
        start("css");
        return;
      }
      pad = booted.engine.CREST_PAD;
      atmosphere = booted.engine.createAtmosphere(atmosCanvas, introCrest.draw, { compact: window.innerWidth < 640 });
      if (booted.renderer) {
        renderer = booted.renderer;
        crestCanvas = booted.canvas;
        crestHost.appendChild(crestCanvas);
      }
      start(renderer ? "gl" : "css");
    });

    return () => {
      disposed = true;
      for (const id of timers) window.clearTimeout(id);
      removeSkip();
      window.removeEventListener("click", onClick, true);
      release();
      if (!exited && html.dataset.intro === "playing") html.dataset.intro = "pending";
      else if (exited && !finished) html.dataset.intro = "done";
    };
  }, []);

  if (phase === "seen" || phase === "done") return null;

  return (
    <div ref={rootRef} className="preloader" role="status" aria-label="Loading Sukoon Residences">
      <div className="preloader-plane preloader-plane--top" aria-hidden="true">
        <canvas ref={splitTopRef} className="preloader-split" />
        <span className="preloader-seam">
          <span ref={seamTopRef} className="preloader-seam-line" />
        </span>
      </div>
      <div className="preloader-plane preloader-plane--bottom" aria-hidden="true">
        <canvas ref={splitBottomRef} className="preloader-split" />
        <span className="preloader-seam">
          <span ref={seamBottomRef} className="preloader-seam-line" />
        </span>
      </div>
      <div className="preloader-halo" aria-hidden="true">
        <div ref={haloRef} className="preloader-halo-core" />
      </div>
      <div className="preloader-fallback" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element -- a CSS-masked reveal of the crest texture itself; hidden whenever WebGL plays */}
        <img src={introCrest.crest} alt="" width={G.width} height={G.height} loading="lazy" decoding="async" />
        <span className="preloader-fallback-sheen" />
      </div>
      {/* The engine's own canvas lands here (see bootEngine). */}
      <div ref={crestHostRef} className="preloader-crest-host" aria-hidden="true" />
      <canvas ref={atmosRef} className="preloader-atmos" aria-hidden="true" />
      <div className="preloader-foot" aria-hidden="true">
        <p className="preloader-engrave">
          {project.locality} · {project.city}
        </p>
        <span className="preloader-whisper">
          <span ref={whisperRef} />
        </span>
      </div>
      <p className="preloader-hint" aria-hidden="true">
        <span className="preloader-hint-fine">Esc · Click to skip</span>
        <span className="preloader-hint-touch">Tap to skip</span>
      </p>
      <span className="sr-only">Loading Sukoon Residences</span>
    </div>
  );
}
