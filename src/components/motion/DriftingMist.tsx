"use client";

import { useEffect, useRef } from "react";
import { mulberry32 } from "@/lib/plates";

interface DriftingMistProps {
  className?: string;
  /** Mist colour, sRGB 0–255. */
  color?: readonly [number, number, number];
  /** Number of mist banks. */
  banks?: number;
  /** Peak opacity of a bank. */
  opacity?: number;
  /** Twinkling points of starlight in the upper half (0 for none). */
  stars?: number;
  /** Where the banks gather, as a fraction of the height (0 top … 1 bottom). */
  band?: readonly [number, number];
  seed?: number;
}

/**
 * Soft banks of valley mist drifting sideways on a 2D canvas (and, optionally, faint
 * twinkling starlight). Drawn at reduced resolution for softness and cost, about 30 fps,
 * only while on screen and the tab is visible; one still frame under reduced motion.
 * Timers, observers and the frame loop are all released on cleanup (<Activity>-safe).
 */
export function DriftingMist({ className, color = [232, 226, 214], banks = 14, opacity = 0.2, stars = 0, band = [0.4, 1], seed = 7 }: DriftingMistProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [r, g, b] = color;
  const [top, bottom] = band;

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rand = mulberry32(seed);
    const mist = Array.from({ length: banks }, () => ({
      x: rand() * 1.4 - 0.2,
      y: top + rand() * (bottom - top),
      r: 0.16 + rand() * 0.28,
      stretch: 1.6 + rand() * 1.4,
      v: (0.004 + rand() * 0.008) * (rand() < 0.5 ? -1 : 1),
      a: 0.45 + rand() * 0.55,
      ph: rand() * Math.PI * 2,
    }));
    const points = Array.from({ length: stars }, () => ({ x: rand(), y: rand() * 0.5, s: rand() < 0.15 ? 2 : 1, ph: rand() * Math.PI * 2, sp: 0.5 + rand() * 1.6 }));
    const scale = stars ? 1 : 0.5;
    let w = 1;
    let h = 1;

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      for (const m of mist) {
        const x = ((((m.x + m.v * t) % 1.4) + 1.4) % 1.4) - 0.2;
        const radius = m.r * Math.max(w, h * 1.6);
        const alpha = opacity * m.a * (0.7 + 0.3 * Math.sin(t * 0.25 + m.ph));
        ctx.save();
        ctx.translate(x * w, m.y * h);
        ctx.scale(m.stretch, 1);
        const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
        grad.addColorStop(0, `rgba(${r},${g},${b},${alpha.toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(${r},${g},${b},${(alpha * 0.4).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
        ctx.restore();
      }
      for (const p of points) {
        const a = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * p.sp + p.ph));
        ctx.fillStyle = `rgba(244,241,234,${(a * 0.8).toFixed(3)})`;
        ctx.fillRect(Math.round(p.x * w), Math.round(p.y * h), p.s, p.s);
      }
    };

    const resize = () => {
      w = Math.max(1, Math.round(canvas.clientWidth * scale));
      h = Math.max(1, Math.round(canvas.clientHeight * scale));
      canvas.width = w;
      canvas.height = h;
      draw(performance.now() / 1000);
    };

    let raf = 0;
    let last = 0;
    let visible = false;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 33) return;
      last = now;
      draw(now / 1000);
    };
    const start = () => {
      if (reduced || raf || !visible || document.hidden) return;
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
      else stop();
    });
    io.observe(canvas);
    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [banks, opacity, stars, seed, r, g, b, top, bottom]);

  return <canvas ref={ref} aria-hidden="true" className={className} />;
}
