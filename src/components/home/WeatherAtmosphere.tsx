"use client";

import { useEffect, useMemo, useRef } from "react";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { CALM_ATMOSPHERE, type AtmosphereParams } from "@/lib/weather";
import { cx } from "@/lib/cx";
import { useTownWeather } from "./useTownWeather";

/* ------------------------------------------------------------------ */
/* Canvas 2D engine                                                     */
/* ------------------------------------------------------------------ */

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A soft elliptical puff, pre-rendered once and scaled with drawImage (cheap per frame). */
function puff(rgb: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, `rgb(${rgb} / 1)`);
  grad.addColorStop(0.45, `rgb(${rgb} / 0.55)`);
  grad.addColorStop(0.75, `rgb(${rgb} / 0.18)`);
  grad.addColorStop(1, `rgb(${rgb} / 0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  return c;
}

interface Bank {
  x: number;
  y: number;
  rx: number;
  ry: number;
  v: number;
  a: number;
}
interface Drop {
  x: number;
  y: number;
  v: number;
  len: number;
}
interface Star {
  x: number;
  y: number;
  s: number;
  a: number;
  w: number;
  p: number;
}

const RAIN_LAYERS = [
  { share: 0.5, v: [380, 480], len: [7, 12], alpha: 0.1, width: 0.6 },
  { share: 0.33, v: [640, 780], len: [14, 21], alpha: 0.15, width: 0.8 },
  { share: 0.17, v: [940, 1150], len: [24, 36], alpha: 0.2, width: 1.05 },
] as const;

const KEYS = ["mist", "cloud", "rain", "snow", "stars"] as const;

interface Engine {
  setTarget(p: AtmosphereParams): void;
  destroy(): void;
}

/**
 * Weather drawn over a photograph: cloud haze across the upper sky, mist banks along the
 * valley, rain in three depths (slant from the wind), snow, starlight in the upper sky and,
 * in a thunderstorm, a rare slow glow high in the cloud (one soft swell, never a strobe).
 * Eases between states, at most 30 fps, paused off screen or in a hidden tab, and idle when
 * there is nothing to draw. Reduced motion: one still frame, without rain, snow or glow.
 */
function createAtmosphere(
  canvas: HTMLCanvasElement,
  opts: { reduced: boolean; seed: number; initial: AtmosphereParams },
): Engine {
  const ctx = canvas.getContext("2d");
  if (!ctx) return { setTarget() {}, destroy() {} };
  const rand = mulberry32(opts.seed);
  const cloudPuff = puff("206 214 228");
  const mistPuff = puff("226 229 233");
  let target: AtmosphereParams = { ...opts.initial };
  const cur: AtmosphereParams = opts.reduced ? { ...opts.initial } : { ...CALM_ATMOSPHERE, wind: opts.initial.wind };
  let thunder = 0;
  let w = 0;
  let h = 0;
  let dpr = 1;
  let clouds: Bank[] = [];
  let mists: Bank[] = [];
  let drops: Drop[][] = [];
  let flakes: Drop[] = [];
  let stars: Star[] = [];
  let raf = 0;
  let last = 0;
  let clock = 0;
  let onScreen = false;
  let glow: { at: number; x: number; y: number; peak: number } | null = null;
  let nextGlow = 4;

  const between = (lo: number, hi: number) => lo + (hi - lo) * rand();

  function layout() {
    const r = canvas.getBoundingClientRect();
    w = Math.max(1, r.width);
    h = Math.max(1, r.height);
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    if (w * h * dpr * dpr > 2.6e6) dpr = Math.sqrt(2.6e6 / (w * h));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const area = (w * h) / (1440 * 740);
    clouds = Array.from({ length: 7 }, () => ({
      x: rand() * w,
      y: h * between(0.1, 0.38),
      rx: w * between(0.22, 0.46),
      ry: h * between(0.05, 0.11),
      v: between(3, 9),
      a: between(0.55, 1),
    }));
    mists = Array.from({ length: 11 }, () => ({
      x: rand() * w,
      y: h * between(0.44, 0.74),
      rx: w * between(0.22, 0.45),
      ry: h * between(0.035, 0.08),
      v: between(3, 10),
      a: between(0.5, 1),
    }));
    const total = Math.round(380 * area);
    drops = RAIN_LAYERS.map((l) =>
      Array.from({ length: Math.round(total * l.share) }, () => ({
        x: rand() * w * 1.3 - w * 0.3,
        y: rand() * h,
        v: between(l.v[0], l.v[1]),
        len: between(l.len[0], l.len[1]),
      })),
    );
    flakes = Array.from({ length: Math.round(150 * area) }, () => ({
      x: rand() * w,
      y: rand() * h,
      v: between(18, 46),
      len: between(1.1, 2.3),
    }));
    stars = Array.from({ length: Math.round(Math.min(120, 72 * (w / 1440))) }, () => ({
      x: rand() * w,
      y: h * 0.3 * Math.pow(rand(), 1.4) + h * 0.015,
      s: between(0.7, 1.6),
      a: between(0.3, 0.85),
      w: between(0.35, 1.1),
      p: rand() * Math.PI * 2,
    }));
  }

  const busy = () =>
    KEYS.some((k) => cur[k] > 0.004 || target[k] > 0.004) || thunder > 0.004 || target.thunder;

  function drawBanks(banks: Bank[], sprite: HTMLCanvasElement, strength: number, scale: number) {
    if (strength < 0.004) return;
    for (const b of banks) {
      const span = w + b.rx * 2;
      const x = ((((b.x + b.v * clock * (1 + Math.min(cur.wind, 40) / 40)) % span) + span) % span) - b.rx;
      ctx!.globalAlpha = Math.min(1, b.a * strength * scale);
      ctx!.drawImage(sprite, x - b.rx, b.y - b.ry, b.rx * 2, b.ry * 2);
    }
  }

  function draw(dt: number) {
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx!.clearRect(0, 0, w, h);
    ctx!.globalCompositeOperation = "source-over";

    // Starlight, upper sky only (already attenuated by cloud cover).
    if (cur.stars > 0.004) {
      ctx!.fillStyle = "rgb(236 240 248)";
      for (const s of stars) {
        const tw = opts.reduced ? 1 : 0.72 + 0.28 * Math.sin(clock * s.w + s.p);
        ctx!.globalAlpha = s.a * tw * cur.stars;
        ctx!.fillRect(s.x, s.y, s.s, s.s);
      }
    }

    // A distant, slow glow inside the storm cloud.
    if (!opts.reduced && thunder > 0.004) {
      if (!glow && clock >= nextGlow) {
        glow = { at: clock, x: w * between(0.18, 0.82), y: h * between(0.18, 0.34), peak: between(0.09, 0.15) };
        nextGlow = clock + between(9, 18);
      }
      if (glow) {
        const age = clock - glow.at;
        const env = age < 0.5 ? (age / 0.5) ** 2 * (3 - (2 * age) / 0.5) : Math.max(0, 1 - (age - 0.5) / 1.7) ** 2;
        if (age > 2.2) glow = null;
        else {
          const a = glow.peak * env * thunder;
          const g = ctx!.createRadialGradient(glow.x, glow.y, 0, glow.x, glow.y, w * 0.55);
          g.addColorStop(0, `rgb(206 214 236 / ${a})`);
          g.addColorStop(0.5, `rgb(206 214 236 / ${a * 0.35})`);
          g.addColorStop(1, "rgb(206 214 236 / 0)");
          ctx!.globalAlpha = 1;
          ctx!.fillStyle = g;
          ctx!.fillRect(0, 0, w, h * 0.7);
        }
      }
    }

    drawBanks(clouds, cloudPuff, cur.cloud, 0.17);
    drawBanks(mists, mistPuff, cur.mist, 0.3);

    // Rain: three depths, one stroke per depth.
    if (!opts.reduced && cur.rain > 0.004) {
      const slant = 0.1 + (Math.min(cur.wind, 45) / 45) * 0.24;
      const lenScale = 0.55 + 0.45 * Math.min(1, cur.rain / 0.6);
      ctx!.lineCap = "butt";
      RAIN_LAYERS.forEach((l, i) => {
        const set = drops[i];
        const n = Math.round(set.length * Math.min(1, cur.rain));
        ctx!.beginPath();
        for (let j = 0; j < set.length; j++) {
          const d = set[j];
          d.y += d.v * dt;
          d.x += d.v * dt * slant;
          if (d.y - d.len > h || d.x > w + 40) {
            d.y = -d.len - rand() * h * 0.25;
            d.x = rand() * w * 1.3 - w * 0.3;
          }
          if (j >= n) continue;
          const len = d.len * lenScale;
          ctx!.moveTo(d.x, d.y);
          ctx!.lineTo(d.x - len * slant, d.y - len);
        }
        ctx!.globalAlpha = l.alpha * (0.65 + 0.35 * Math.min(1, cur.rain));
        ctx!.strokeStyle = "rgb(224 232 242)";
        ctx!.lineWidth = l.width;
        ctx!.stroke();
      });
    }

    // Snow: slow square flakes with a little sway.
    if (!opts.reduced && cur.snow > 0.004) {
      const n = Math.round(flakes.length * Math.min(1, cur.snow));
      ctx!.fillStyle = "rgb(240 242 246)";
      ctx!.globalAlpha = 0.55 * Math.min(1, cur.snow + 0.3);
      for (let j = 0; j < flakes.length; j++) {
        const f = flakes[j];
        f.y += f.v * dt;
        f.x += Math.sin(clock * 0.8 + j) * 6 * dt + (cur.wind / 40) * 12 * dt;
        if (f.y > h + 4) {
          f.y = -4;
          f.x = rand() * w;
        }
        if (j < n) ctx!.fillRect(f.x, f.y, f.len, f.len);
      }
    }
    ctx!.globalAlpha = 1;
  }

  function ease(dt: number) {
    const k = 1 - Math.exp(-dt / 1.1);
    for (const key of KEYS) cur[key] += (target[key] - cur[key]) * k;
    cur.wind += (target.wind - cur.wind) * k;
    thunder += ((target.thunder ? 1 : 0) - thunder) * k;
  }

  function frame(now: number) {
    raf = 0;
    if (!onScreen || document.hidden) return;
    const dtMs = last ? now - last : 33;
    if (dtMs < 32) {
      raf = requestAnimationFrame(frame);
      return;
    }
    last = now;
    const dt = Math.min(0.1, dtMs / 1000);
    clock += dt;
    ease(dt);
    draw(dt);
    if (busy()) raf = requestAnimationFrame(frame);
    else ctx!.clearRect(0, 0, canvas.width, canvas.height);
  }

  function wake() {
    if (opts.reduced) {
      Object.assign(cur, target);
      thunder = 0;
      draw(0);
      return;
    }
    if (!raf && onScreen && !document.hidden && busy()) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  }

  layout();
  if (opts.reduced) draw(0);

  const ro = new ResizeObserver(() => {
    layout();
    if (opts.reduced) draw(0);
  });
  ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    wake();
  });
  io.observe(canvas);
  const onVisibility = () => wake();
  document.addEventListener("visibilitychange", onVisibility);

  return {
    setTarget(p) {
      target = { ...p };
      wake();
    },
    destroy() {
      cancelAnimationFrame(raf);
      raf = 0;
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    },
  };
}

/* ------------------------------------------------------------------ */
/* Component                                                            */
/* ------------------------------------------------------------------ */

interface WeatherAtmosphereProps {
  /** "aperture": over the opening view (no starlight: that photograph is a sunset sky). */
  variant: "aperture" | "stage";
  /**
   * Starlight is a time-of-day cue, so it shows only while the photograph is the live
   * match; weather (cloud, mist, rain) always shows. Default true.
   */
  timeOfDay?: boolean;
  className?: string;
}

/**
 * The live weather as a light atmospheric layer over the view photographs. Decorative and
 * click-through; empty until a reading (or a dev preview) arrives.
 */
export function WeatherAtmosphere({
  variant,
  timeOfDay = true,
  className,
}: WeatherAtmosphereProps) {
  const weather = useTownWeather();
  const reduced = usePrefersReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const source = weather.atmosphere;
  const stars = variant === "stage" && timeOfDay;
  const params = useMemo<AtmosphereParams>(() => {
    const p = source ?? CALM_ATMOSPHERE;
    return stars ? p : { ...p, stars: 0 };
  }, [source, stars]);
  const paramsRef = useRef(params);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = createAtmosphere(canvas, {
      reduced,
      seed: variant === "aperture" ? 17 : 43,
      initial: paramsRef.current,
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [reduced, variant]);

  useEffect(() => {
    paramsRef.current = params;
    engineRef.current?.setTarget(params);
  }, [params]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-atmosphere={variant}
      className={cx("pointer-events-none absolute inset-0 size-full", className)}
    />
  );
}
