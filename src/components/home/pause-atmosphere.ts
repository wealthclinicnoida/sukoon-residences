/**
 * The pause band's atmosphere, registered to pause-courtyard.webp (2560 × 1097, measured):
 *
 * - The infinity-pool lip is a shallow arc: highest at 0.745 of the image height around
 *   x ≈ 0.38, falling to ≈ 0.773 at the left edge, ≈ 0.775 at x ≈ 0.81 and ≈ 0.81 behind
 *   the trees on the right. Glints live only on the water below it.
 * - The rock walls meet the sky at 0.19–0.31; their foot, where valley haze lies above
 *   the forest line, sits at 0.38–0.47. The mist banks drift across that band.
 *
 * Both layers are drawn in the coordinates of the over-scanned plate layer, through the
 * same object-fit: cover mapping the photograph uses, so they stay on the pool and the
 * ridge at any viewport shape.
 */
import { mulberry32 } from "@/lib/plates";

export const COURTYARD_ASPECT = 2560 / 1097;

/** The pool's far lip, as a fraction of the image height, at image x (0 left … 1 right). */
export const waterEdge = (x: number) => 0.746 + 0.17 * (x - 0.38) ** 2;

/** Highest point of the lip, less a hair: where the glint canvas begins. */
export const WATER_TOP = 0.736;

/** The foot of the rock walls, above the forest line (fractions of the image height). */
const RIDGE_FOOT: readonly [number, number] = [0.385, 0.47];

export interface Cover {
  ox: number;
  oy: number;
  iw: number;
  ih: number;
}

/** object-fit: cover (centred) of the courtyard photograph in a w × h box, in that box's px. */
export function cover(w: number, h: number): Cover {
  if (w / h < COURTYARD_ASPECT) {
    const iw = h * COURTYARD_ASPECT;
    return { ox: (w - iw) / 2, oy: 0, iw, ih: h };
  }
  const ih = w / COURTYARD_ASPECT;
  return { ox: 0, oy: (h - ih) / 2, iw: w, ih };
}

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const wrap = (v: number, span: number) => ((v % span) + span) % span;

/** A soft horizontal streak (fades to nothing at both ends and both edges). */
function glintSprite(rgb: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 8;
  const g = c.getContext("2d");
  if (!g) return c;
  const across = g.createLinearGradient(0, 0, 64, 0);
  across.addColorStop(0, `rgba(${rgb},0)`);
  across.addColorStop(0.5, `rgba(${rgb},1)`);
  across.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = across;
  g.fillRect(0, 0, 64, 8);
  g.globalCompositeOperation = "destination-in";
  const down = g.createLinearGradient(0, 0, 0, 8);
  down.addColorStop(0, "rgba(0,0,0,0)");
  down.addColorStop(0.5, "rgba(0,0,0,1)");
  down.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = down;
  g.fillRect(0, 0, 64, 8);
  return c;
}

interface Glint {
  x0: number;
  /** Depth on the water: 0 at the far lip … 1 at the near edge of the frame. */
  d: number;
  v: number;
  len: number;
  thick: number;
  period: number;
  phase: number;
  a: number;
  warm: boolean;
}

/**
 * Whisper-light micro-glints on the pool: short soft streaks that swell and fade over
 * several seconds while drifting a few px a second, like a dusk breeze on still water.
 * Smaller, finer and denser toward the far lip (perspective); they follow its curve.
 */
export function createShimmer(seed = 29) {
  const cool = glintSprite("236,242,248");
  const warm = glintSprite("255,226,184");
  let glints: Glint[] = [];
  let w = 1;
  let top = 0;
  let k = 1;
  let c: Cover = { ox: 0, oy: 0, iw: 1, ih: 1 };

  /** width: the layer's px width; canvasTop: where the canvas starts in the layer; scale: canvas px per layer px. */
  const layout = (width: number, cov: Cover, canvasTop: number, scale: number) => {
    w = width;
    c = cov;
    top = canvasTop;
    k = scale;
    const rand = mulberry32(seed);
    const n = Math.round(Math.min(210, Math.max(70, (w / 1440) * 150)));
    glints = Array.from({ length: n }, () => {
      const d = rand() ** 1.35;
      return {
        x0: rand() * w,
        d,
        v: (0.5 + 4.5 * d) * (0.7 + 0.6 * rand()),
        len: c.ih * (0.006 + 0.05 * d ** 1.5) * (0.6 + 0.8 * rand()),
        thick: 0.8 + 1.8 * d,
        period: 5 + rand() * 6,
        phase: rand(),
        a: 0.1 + 0.22 * rand(),
        warm: rand() < 0.18,
      };
    });
  };

  const draw = (ctx: CanvasRenderingContext2D, t: number) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.globalCompositeOperation = "lighter";
    for (const g of glints) {
      const life = Math.sin(Math.PI * wrap(t / g.period + g.phase, 1));
      if (life < 0.05) continue;
      const x = wrap(g.x0 + g.v * t, w);
      const fx = (x - c.ox) / c.iw;
      const edge = waterEdge(fx);
      const fy = edge + 0.012 + g.d * (1 - edge - 0.012);
      const y = c.oy + fy * c.ih - top;
      const alpha = g.a * life * life * smooth(0.012, 0.04, fy - edge);
      if (alpha < 0.004) continue;
      ctx.globalAlpha = alpha;
      ctx.drawImage(g.warm ? warm : cool, (x - g.len / 2) * k, (y - g.thick * 2) * k, g.len * k, g.thick * 4 * k);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  };

  return { layout, draw };
}

interface Bank {
  x0: number;
  fy: number;
  rx: number;
  ry: number;
  v: number;
  a: number;
  ph: number;
}

/**
 * Translucent banks of valley mist lying along the foot of the rock walls. Drawn small
 * and upscaled, so they stay soft without a CSS blur. `t` is the caller's mist clock
 * (it slows while the soundscape plays).
 */
export function createMist(seed = 41) {
  let banks: Bank[] = [];
  let w = 1;
  let k = 1;
  let c: Cover = { ox: 0, oy: 0, iw: 1, ih: 1 };

  const layout = (width: number, cov: Cover, scale: number) => {
    w = width;
    c = cov;
    k = scale;
    const rand = mulberry32(seed);
    banks = Array.from({ length: 9 }, () => ({
      x0: rand() * w,
      fy: RIDGE_FOOT[0] + rand() * (RIDGE_FOOT[1] - RIDGE_FOOT[0]),
      rx: (0.16 + 0.22 * rand()) * w,
      ry: (0.02 + 0.026 * rand()) * c.ih,
      v: (0.003 + 0.006 * rand()) * w * (rand() < 0.8 ? 1 : -1),
      a: 0.05 + 0.065 * rand(),
      ph: rand() * Math.PI * 2,
    }));
  };

  const draw = (ctx: CanvasRenderingContext2D, t: number) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    for (const b of banks) {
      const span = w + 2 * b.rx;
      const x = wrap(b.x0 + b.v * t + b.rx, span) - b.rx;
      const y = c.oy + b.fy * c.ih;
      const alpha = b.a * (0.72 + 0.28 * Math.sin(t * 0.18 + b.ph));
      ctx.setTransform(b.rx * k, 0, 0, b.ry * k, x * k, y * k);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, `rgba(228,226,221,${alpha.toFixed(3)})`);
      g.addColorStop(0.55, `rgba(228,226,221,${(alpha * 0.42).toFixed(3)})`);
      g.addColorStop(1, "rgba(228,226,221,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  };

  return { layout, draw };
}
