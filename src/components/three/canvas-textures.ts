/**
 * Small canvas-drawn textures for vegetation cards and facade depth, drawn once per
 * GPU generation from fixed seeds (no network, no files):
 *
 *   needles   drooping deodar / pine spray, alpha-tested on tree cards
 *   leaves    lance-leaved olive / broadleaf cluster for planters
 *   grass     ornamental grass blades
 *   interior  what the glazing shows by day: soffit, linen sheers, furniture shadow
 *   lights    the same rooms after dusk (an emissive map: downlights and lamps)
 */
import * as THREE from "three";
import { mulberry32 } from "@/lib/plates";

export type CanvasTextureId = "needles" | "leaves" | "grass" | "interior" | "lights";

const cache = new Map<CanvasTextureId, THREE.CanvasTexture>();

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  return { c, ctx };
}

function mix(a: [number, number, number], b: [number, number, number], t: number) {
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;
}

/** A spray of deodar needles hanging from a twig that runs left to right. */
function drawNeedles(): HTMLCanvasElement {
  const S = 256;
  const { c, ctx } = canvas(S, S);
  const rand = mulberry32(31);
  const dark: [number, number, number] = [46, 64, 48];
  const mid: [number, number, number] = [76, 102, 70];
  const tip: [number, number, number] = [128, 152, 104];
  ctx.lineCap = "round";
  // Main twig, sagging toward its tip.
  const twig = (t: number) => ({ x: S * (0.04 + 0.92 * t), y: S * (0.3 + 0.32 * t * t) });
  ctx.strokeStyle = "rgb(58,44,34)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= 20; i++) {
    const p = twig(i / 20);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  // Side shoots: each a short downward-curving branchlet clothed in needle tufts.
  for (let s = 0; s < 18; s++) {
    const t = 0.06 + (s / 18) * 0.9;
    const base = twig(t);
    const side = s % 2 === 0 ? 1 : -1;
    const len = S * (0.12 + 0.16 * (1 - Math.abs(t - 0.45)) * rand());
    const ang = (side > 0 ? 0.9 : -0.6) + (rand() - 0.5) * 0.5 + 0.35;
    const ex = base.x + Math.cos(ang) * len * 0.6;
    const ey = base.y + Math.sin(Math.abs(ang)) * len;
    ctx.strokeStyle = "rgb(62,48,36)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.quadraticCurveTo((base.x + ex) / 2, base.y + len * 0.2, ex, ey);
    ctx.stroke();
    const tufts = 7;
    for (let k = 0; k <= tufts; k++) {
      const u = k / tufts;
      const px = base.x + (ex - base.x) * u;
      const py = base.y + (ey - base.y) * u + Math.sin(u * Math.PI) * len * 0.08;
      const n = 12 + Math.floor(rand() * 7);
      for (let j = 0; j < n; j++) {
        const a = (j / n) * Math.PI * 2 + rand() * 0.4;
        const r = 7 + rand() * 9;
        const shade = 0.25 + 0.75 * rand() * (0.5 + 0.5 * u);
        ctx.strokeStyle = shade > 0.8 ? mix(mid, tip, (shade - 0.8) * 5) : mix(dark, mid, shade);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r * 0.8 + 2);
        ctx.stroke();
      }
    }
  }
  return c;
}

/** Lance-shaped leaves on a few twigs (olive by default; tinted per material). */
function drawLeaves(): HTMLCanvasElement {
  const S = 256;
  const { c, ctx } = canvas(S, S);
  const rand = mulberry32(57);
  for (let b = 0; b < 5; b++) {
    const ox = S * (0.2 + rand() * 0.6);
    const oy = S * (0.25 + rand() * 0.5);
    const dir = rand() * Math.PI * 2;
    const len = S * (0.22 + rand() * 0.18);
    ctx.strokeStyle = "rgb(70,62,50)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ox + Math.cos(dir) * len, oy + Math.sin(dir) * len);
    ctx.stroke();
    for (let k = 0; k < 11; k++) {
      const u = 0.1 + (k / 11) * 0.9;
      const px = ox + Math.cos(dir) * len * u;
      const py = oy + Math.sin(dir) * len * u;
      const a = dir + (k % 2 ? 0.7 : -0.7) + (rand() - 0.5) * 0.4;
      const l = 16 + rand() * 12;
      const w = 3.2 + rand() * 1.6;
      const g = 0.55 + rand() * 0.45;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(a);
      const grad = ctx.createLinearGradient(0, -w, 0, w);
      grad.addColorStop(0, `rgb(${Math.round(120 * g)},${Math.round(138 * g)},${Math.round(104 * g)})`);
      grad.addColorStop(1, `rgb(${Math.round(78 * g)},${Math.round(96 * g)},${Math.round(66 * g)})`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(l * 0.45, -w, l, 0);
      ctx.quadraticCurveTo(l * 0.45, w, 0, 0);
      ctx.fill();
      ctx.restore();
    }
  }
  return c;
}

/** Arching grass blades rising from the bottom edge. */
function drawGrass(): HTMLCanvasElement {
  const W = 256;
  const H = 256;
  const { c, ctx } = canvas(W, H);
  const rand = mulberry32(83);
  for (let i = 0; i < 70; i++) {
    const x = W * (0.08 + 0.84 * rand());
    const h = H * (0.45 + 0.5 * rand());
    const lean = (rand() - 0.5) * W * 0.35;
    const g = 0.6 + 0.4 * rand();
    const dry = rand() < 0.25;
    ctx.strokeStyle = dry ? `rgb(${Math.round(160 * g)},${Math.round(146 * g)},${Math.round(98 * g)})` : `rgb(${Math.round(98 * g)},${Math.round(122 * g)},${Math.round(72 * g)})`;
    ctx.lineWidth = 1.2 + rand() * 1.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.quadraticCurveTo(x + lean * 0.2, H - h * 0.6, x + lean, H - h);
    ctx.stroke();
  }
  return c;
}

/**
 * Rooms behind the glass by day: a pale soffit band, a darker room depth, linen sheers
 * half drawn and the low silhouettes of furniture. Tiles horizontally every 6 m.
 */
function drawInterior(): HTMLCanvasElement {
  const W = 512;
  const H = 256;
  const { c, ctx } = canvas(W, H);
  const rand = mulberry32(19);
  const depth = ctx.createLinearGradient(0, 0, 0, H);
  depth.addColorStop(0, "rgb(92,86,78)");
  depth.addColorStop(0.12, "rgb(70,64,58)");
  depth.addColorStop(0.55, "rgb(44,40,37)");
  depth.addColorStop(1, "rgb(56,50,44)");
  ctx.fillStyle = depth;
  ctx.fillRect(0, 0, W, H);
  // Back wall lit from the windows, with picture-frame and joinery shadows.
  for (let i = 0; i < 4; i++) {
    const x = (i / 4) * W + rand() * 40;
    ctx.fillStyle = `rgba(150,138,122,${0.18 + rand() * 0.12})`;
    ctx.fillRect(x, H * 0.22, 60 + rand() * 50, H * 0.42);
  }
  // Furniture silhouettes: sofas, tables, beds.
  for (let i = 0; i < 7; i++) {
    const x = rand() * W;
    const w = 40 + rand() * 90;
    const h = 18 + rand() * 26;
    ctx.fillStyle = `rgba(28,25,22,${0.55 + rand() * 0.3})`;
    ctx.fillRect(x, H * 0.72 - h, w, h);
    ctx.fillStyle = "rgba(170,156,136,0.18)";
    ctx.fillRect(x, H * 0.72 - h, w, 3);
  }
  // Linen sheers: soft vertical folds, a few panels drawn, most open.
  for (let p = 0; p < 6; p++) {
    if (rand() < 0.55) continue;
    const x0 = (p / 6) * W;
    const w = (W / 6) * (0.25 + rand() * 0.35);
    for (let f = 0; f < w; f += 3) {
      const shade = 0.5 + 0.5 * Math.sin(f * 0.5 + p);
      ctx.fillStyle = `rgba(${Math.round(176 + 26 * shade)},${Math.round(168 + 24 * shade)},${Math.round(152 + 22 * shade)},0.4)`;
      ctx.fillRect(x0 + f, H * 0.1, 3, H * 0.86);
    }
  }
  // Soffit band and recessed lights (dark by day).
  ctx.fillStyle = "rgb(156,148,136)";
  ctx.fillRect(0, 0, W, H * 0.1);
  return c;
}

/** The same rooms after dusk: warm downlight pools and lamp glows (used as an emissive map). */
function drawLights(): HTMLCanvasElement {
  const W = 512;
  const H = 256;
  const { c, ctx } = canvas(W, H);
  const rand = mulberry32(19);
  ctx.fillStyle = "rgb(18,14,10)";
  ctx.fillRect(0, 0, W, H);
  // Wall washes beneath each downlight.
  for (let i = 0; i < 10; i++) {
    const x = ((i + 0.5) / 10) * W + (rand() - 0.5) * 14;
    const g = ctx.createRadialGradient(x, H * 0.12, 2, x, H * 0.45, H * 0.6);
    g.addColorStop(0, "rgba(255,236,212,0.95)");
    g.addColorStop(0.35, "rgba(244,214,180,0.42)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - H * 0.6, 0, H * 1.2, H);
    ctx.fillStyle = "rgba(255,236,206,1)";
    ctx.fillRect(x - 3, H * 0.08, 6, 3);
  }
  // A few table lamps.
  for (let i = 0; i < 4; i++) {
    const x = rand() * W;
    const y = H * (0.55 + rand() * 0.12);
    const g = ctx.createRadialGradient(x, y, 1, x, y, 26);
    g.addColorStop(0, "rgba(255,226,186,1)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - 26, y - 26, 52, 52);
  }
  return c;
}

const draw: Record<CanvasTextureId, () => HTMLCanvasElement> = {
  needles: drawNeedles,
  leaves: drawLeaves,
  grass: drawGrass,
  interior: drawInterior,
  lights: drawLights,
};

/** A fresh, uncached texture the caller owns and disposes (plain three.js scenes outside the shared caches). */
export function ownedCanvasTexture(id: CanvasTextureId): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(draw[id]());
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  if (id === "interior" || id === "lights") {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
  }
  return texture;
}

export function canvasTexture(id: CanvasTextureId): THREE.CanvasTexture {
  const existing = cache.get(id);
  if (existing) return existing;
  const texture = new THREE.CanvasTexture(draw[id]());
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  if (id === "interior" || id === "lights") {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
  }
  cache.set(id, texture);
  return texture;
}

export function disposeCanvasTextures(): void {
  for (const t of cache.values()) t.dispose();
  cache.clear();
}
