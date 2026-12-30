/**
 * Preloader engine: the crest renderer (raw WebGL, no library) and the atmosphere (2D canvas).
 * Loaded with a dynamic import only on the first view of a session, so later pages never
 * download it.
 *
 * The crest is the real artwork, never a trace. A fragment shader composites it from two
 * textures made by scripts/build-intro-crest.py: the crest itself, and a draw-time map that
 * says when each pixel of the two lotus medallions lights (geodesic distance along the
 * strokes from the spine, mirrored, so both crowns draw outward in step like ink). The type
 * comes from the same texture, glyph by glyph: SUKOON rises out of the horizon thread,
 * RES(I)DENCES settles beneath it and its brackets open around the I. Light is computed
 * from a blurred mip of the crest's own alpha (an emboss), so the foil sweep and the
 * pointer glint fall on the gold strokes only and never on the velvet.
 */

import { crestGeometry as G } from "./preloader-geometry";

const TEX = 1024; // power-of-two uploads, so every GPU can build mipmaps (WebGL1 included)

export interface CrestFrame {
  /** Medallion bloom, 0 → 1 (a little over 1 lets the feather finish). */
  bloom: number;
  /** Per-glyph progress, 0 → 1. */
  sukoon: readonly number[];
  residences: readonly number[];
  /** The brackets of RES(I)DENCES opening outward around the I, 0 → 1. */
  open: number;
  /** Centre of the diagonal foil sweep, in crest units (−0.4 → 1.4), and its strength. */
  sweep: number;
  sweepAmount: number;
  /** Exit focus: the gold lifts a touch brighter as it leaves. */
  glow: number;
  /** Light direction in crest space (y down). */
  light: readonly [number, number];
}

export interface CrestRenderer {
  /** Size the backing store to the canvas's CSS box. */
  resize(cssWidth: number, cssHeight: number, dpr: number): void;
  render(frame: CrestFrame): void;
  dispose(): void;
}

/** Fraction of the canvas left around the crest for the drawing tip's glow. */
export const CREST_PAD = 0.05;

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

/**
 * With these two extensions the crest is sampled with gradients taken from the unshifted
 * coordinate: each glyph's sample point jumps at its box edge, and implicit derivatives there
 * would pick a far-too-blurry mip and draw a hairline round every moving letter.
 */
const GRAD_HEADER = `#extension GL_OES_standard_derivatives : enable
#extension GL_EXT_shader_texture_lod : enable
#define HAS_GRAD 1
`;

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

varying vec2 vUv;
uniform sampler2D uCrest;
uniform sampler2D uDraw;
uniform float uPad;
uniform float uBloom;
uniform float uSuk[6];
uniform float uRes[12];
uniform vec2 uSukX[6];
uniform vec2 uResX[12];
uniform vec3 uRows;   // upper medallion end, lower medallion start, thread (crest uv, y down)
uniform vec4 uBands;  // SUKOON top, bottom; RES(I)DENCES top, bottom
uniform float uSpine;
uniform float uSweep;
uniform float uSweepAmt;
uniform float uGlow;
uniform vec2 uLight;
uniform float uBias;
uniform float uOpen;

const vec3 GOLD = vec3(0.929, 0.718, 0.322);
const vec3 CHAMPAGNE = vec3(1.0, 0.965, 0.839);
// Molten tip: warm white-gold, never silver. Type that rises out of the thread runs as ember.
const vec3 HOT = vec3(1.0, 0.88, 0.62);
const vec3 EMBER = vec3(1.0, 0.8, 0.46);

vec2 gx;
vec2 gy;
vec4 crestAt(vec2 uv, float bias) {
#ifdef HAS_GRAD
  float b = exp2(bias);
  return texture2DGradEXT(uCrest, uv, gx * b, gy * b);
#else
  return texture2D(uCrest, uv, bias);
#endif
}

float easeOut(float p) {
  float q = 1.0 - clamp(p, 0.0, 1.0);
  return 1.0 - q * q * q;
}

void main() {
  vec2 c = (vUv - vec2(uPad)) / (1.0 - 2.0 * uPad);
  c.y = 1.0 - c.y;
#ifdef HAS_GRAD
  gx = dFdx(c);
  gy = dFdy(c);
#endif
  if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0) {
    gl_FragColor = vec4(0.0);
    return;
  }

  vec2 s = c;
  float vis = 0.0;
  float heat = 0.0;
  float isType = 0.0;
  float aa = 0.0014;

  if (c.y <= uRows.x + 0.025 || c.y >= uRows.y - 0.025) {
    // Lotus medallions: each pixel lights when the bloom reaches its draw time.
    float t = texture2D(uDraw, c).r;
    if (t < 0.994) {
      float d = uBloom - t;
      // A soft pen front with a short molten tip (a long hot tail reads as blocks, not ink).
      vis = smoothstep(0.0, 0.04, d);
      heat = smoothstep(-0.006, 0.003, d) * (1.0 - smoothstep(0.004, 0.05, d));
    }
  } else if (c.y < uRows.z) {
    // SUKOON rises out of the horizon thread; the tracking settles outward from the spine.
    for (int i = 0; i < 6; i++) {
      float e = easeOut(uSuk[i]);
      float mid = 0.5 * (uSukX[i].x + uSukX[i].y);
      float dx = (mid - uSpine) * -0.05 * (1.0 - e);
      float dy = (uRows.z - uBands.x + 0.006) * (1.0 - e);
      if (c.x >= uSukX[i].x + dx - 0.002 && c.x <= uSukX[i].y + dx + 0.002) {
        s = c - vec2(dx, dy);
        float inBand = step(uBands.x - 0.005, s.y) * step(s.y, uBands.y + 0.005);
        float above = 1.0 - smoothstep(uRows.z - aa, uRows.z, c.y);
        vis = inBand * above * smoothstep(0.0, 0.16, uSuk[i]);
        float g = (c.y - uRows.z) / 0.035;
        heat = (1.0 - e) * exp(-g * g) * inBand;
        isType = 1.0;
      }
    }
  } else {
    // RES(I)DENCES settles beneath the thread; the brackets open outward around the I.
    for (int i = 0; i < 12; i++) {
      float e = easeOut(uRes[i]);
      float mid = 0.5 * (uResX[i].x + uResX[i].y);
      float dx = (mid - uSpine) * -0.04 * (1.0 - e);
      if (i == 3) dx += 0.009 * (1.0 - easeOut(uOpen));
      if (i == 5) dx -= 0.009 * (1.0 - easeOut(uOpen));
      float dy = -(uBands.w - uRows.z + 0.006) * (1.0 - e);
      if (c.x >= uResX[i].x + dx - 0.002 && c.x <= uResX[i].y + dx + 0.002) {
        s = c - vec2(dx, dy);
        float inBand = step(uBands.z - 0.006, s.y) * step(s.y, uBands.w + 0.006);
        float below = smoothstep(uRows.z, uRows.z + aa, c.y);
        vis = inBand * below * smoothstep(0.0, 0.2, uRes[i]);
        float g = (c.y - uRows.z) / 0.03;
        heat = (1.0 - e) * exp(-g * g) * inBand;
        isType = 1.0;
      }
    }
  }

  vec4 tex = crestAt(s, 0.0);
  float a = tex.a * vis;
  if (a < 0.002 && heat < 0.002) {
    gl_FragColor = vec4(0.0);
    return;
  }
  vec3 base = tex.a > 0.004 ? tex.rgb / tex.a : GOLD;

  // Emboss: the stroke's height is its own alpha, blurred by a lower mip.
  float k = 0.0034;
  float hl = crestAt(s - vec2(k, 0.0), uBias).a;
  float hr = crestAt(s + vec2(k, 0.0), uBias).a;
  float hu = crestAt(s - vec2(0.0, k), uBias).a;
  float hd = crestAt(s + vec2(0.0, k), uBias).a;
  vec3 n = normalize(vec3((hl - hr) * 1.7, (hu - hd) * 1.7, 1.0));
  vec3 L = normalize(vec3(uLight, 0.85));
  float flatLit = L.z;
  float diff = max(dot(n, L), 0.0);
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float spec = pow(max(dot(n, H), 0.0), 34.0);

  // At rest the gold stays the artwork's own colour; the bevel only shades the flanks.
  vec3 col = base * (1.0 + 0.42 * (diff - flatLit));
  col += CHAMPAGNE * spec * 0.16;

  // Diagonal foil sweep, champagne core and gold flanks, turning with the bevel.
  float diag = dot(c - 0.5, vec2(0.8575, 0.5145)) + 0.5;
  float w = diag - uSweep;
  float band = exp(-w * w / 0.0068);
  float core = exp(-w * w / 0.0008);
  vec3 sheen = mix(GOLD, CHAMPAGNE, core);
  float facing = 0.4 + 0.8 * diff;
  col += sheen * band * uSweepAmt * facing * 0.95;
  col += CHAMPAGNE * spec * band * uSweepAmt * 1.6;

  // The drawing tip runs hot, with a soft bloom that spills just past the stroke.
  vec3 hot = mix(HOT * 1.28, EMBER * 1.18, isType);
  col = mix(col, hot, clamp(heat, 0.0, 1.0) * mix(0.82, 0.6, isType));
  float spill = crestAt(s, uBias + 1.6).a * heat * 0.6;

  vec3 rgb = col * a + hot * spill;
  float alpha = clamp(a + spill * 0.22, 0.0, 1.0);
  gl_FragColor = vec4(rgb * (1.0 + uGlow * 0.38), alpha);
}
`;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      if (img.decode) img.decode().then(() => resolve(img), () => resolve(img));
      else resolve(img);
    };
    img.onerror = () => reject(new Error(`preloader: could not load ${src}`));
    img.src = src;
  });
}

const isPowerOfTwo = (n: number) => n > 0 && (n & (n - 1)) === 0;

/**
 * The shipped textures are already powers of two (scripts/build-intro-crest.py) and upload
 * as they are; any other artwork is first drawn into a power-of-two canvas.
 */
function toPowerOfTwo(img: HTMLImageElement): HTMLImageElement | HTMLCanvasElement {
  if (isPowerOfTwo(img.naturalWidth) && isPowerOfTwo(img.naturalHeight)) return img;
  const canvas = document.createElement("canvas");
  canvas.width = TEX;
  canvas.height = TEX;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("preloader: no 2D context");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, TEX, TEX);
  return canvas;
}

/** Starts a compile; its status is read only once the program has linked (see below). */
function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("preloader: createShader failed");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

/**
 * Waits for the GPU to finish compiling and linking without blocking the main thread, which is
 * busy hydrating the page meanwhile: with KHR_parallel_shader_compile it polls the program's
 * completion each frame; without it, one frame's grace still lets most drivers finish before
 * the first status read forces a wait.
 */
function linked(gl: WebGLRenderingContext, program: WebGLProgram): Promise<void> {
  const ext = gl.getExtension("KHR_parallel_shader_compile") as { COMPLETION_STATUS_KHR: number } | null;
  const started = performance.now();
  return new Promise((resolve) => {
    const poll = () => {
      if (!ext || gl.getProgramParameter(program, ext.COMPLETION_STATUS_KHR) || performance.now() - started > 3000) resolve();
      else requestAnimationFrame(poll);
    };
    requestAnimationFrame(poll);
  });
}

/**
 * Builds the crest renderer, or returns null when WebGL or the textures are unavailable (the
 * caller then falls back to the CSS reveal).
 */
export async function createCrestRenderer(
  canvas: HTMLCanvasElement,
  sources: { crest: string; draw: string },
): Promise<CrestRenderer | null> {
  const images = Promise.all([loadImage(sources.crest), loadImage(sources.draw)]);
  images.catch(() => undefined); // awaited below; never an unhandled rejection if WebGL is absent
  const options: WebGLContextAttributes = {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "high-performance",
  };
  const gl = (canvas.getContext("webgl", options) ?? canvas.getContext("experimental-webgl", options)) as WebGLRenderingContext | null;
  if (!gl) return null;

  let program: WebGLProgram | null = null;
  const shaders: WebGLShader[] = [];
  const textures: WebGLTexture[] = [];
  let buffer: WebGLBuffer | null = null;
  try {
    // The GPU compiles while the textures decode and upload; nothing here waits on the other.
    const grad = Boolean(gl.getExtension("OES_standard_derivatives")) && Boolean(gl.getExtension("EXT_shader_texture_lod"));
    shaders.push(compile(gl, gl.VERTEX_SHADER, VERT), compile(gl, gl.FRAGMENT_SHADER, (grad ? GRAD_HEADER : "") + FRAG));
    program = gl.createProgram();
    if (!program) throw new Error("preloader: createProgram failed");
    for (const s of shaders) gl.attachShader(program, s);
    gl.linkProgram(program);

    const upload = (unit: number, source: HTMLImageElement | HTMLCanvasElement, premultiply: boolean) => {
      const tex = gl.createTexture();
      if (!tex) throw new Error("preloader: createTexture failed");
      textures.push(tex);
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
    };
    const [crestImg, drawImg] = await images;
    upload(0, toPowerOfTwo(crestImg), true);
    upload(1, toPowerOfTwo(drawImg), false);

    await linked(gl, program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const logs = shaders.map((s) => gl.getShaderInfoLog(s)).filter(Boolean).join("\n");
      throw new Error(`preloader: shader program failed: ${gl.getProgramInfoLog(program)} ${logs}`);
    }
    gl.useProgram(program);

    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  } catch (error) {
    for (const t of textures) gl.deleteTexture(t);
    for (const s of shaders) gl.deleteShader(s);
    if (program) gl.deleteProgram(program);
    if (buffer) gl.deleteBuffer(buffer);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    if (process.env.NODE_ENV !== "production") console.warn(error);
    return null;
  }

  const prog = program;
  const u = (name: string) => gl.getUniformLocation(prog, name);
  const loc = {
    crest: u("uCrest"),
    draw: u("uDraw"),
    pad: u("uPad"),
    bloom: u("uBloom"),
    suk: u("uSuk"),
    res: u("uRes"),
    sukX: u("uSukX"),
    resX: u("uResX"),
    rows: u("uRows"),
    bands: u("uBands"),
    spine: u("uSpine"),
    sweep: u("uSweep"),
    sweepAmt: u("uSweepAmt"),
    glow: u("uGlow"),
    light: u("uLight"),
    bias: u("uBias"),
    open: u("uOpen"),
  };
  const X = (px: number) => px / G.width;
  const Y = (px: number) => px / G.height;
  gl.uniform1i(loc.crest, 0);
  gl.uniform1i(loc.draw, 1);
  gl.uniform1f(loc.pad, CREST_PAD / (1 + 2 * CREST_PAD));
  gl.uniform2fv(loc.sukX, new Float32Array(G.sukoon.glyphs.flatMap(([a, b]) => [X(a), X(b + 1)])));
  gl.uniform2fv(loc.resX, new Float32Array(G.residences.glyphs.flatMap(([a, b]) => [X(a), X(b + 1)])));
  gl.uniform3f(loc.rows, Y(G.upper[1] + 1), Y(G.lower[0]), Y(G.thread));
  gl.uniform4f(loc.bands, Y(G.sukoon.band[0]), Y(G.sukoon.band[1] + 1), Y(G.residences.band[0]), Y(G.residences.band[1] + 1));
  gl.uniform1f(loc.spine, X(G.spine));
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  const suk = new Float32Array(6);
  const res = new Float32Array(12);
  let lost = false;
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
  };
  canvas.addEventListener("webglcontextlost", onLost);

  return {
    resize(cssWidth, cssHeight, dpr) {
      const w = Math.max(1, Math.round(cssWidth * dpr));
      const h = Math.max(1, Math.round(cssHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      // Height is read at a fixed blur whatever the display size: aim for mip ≈ 1.7.
      const crestDevicePx = (w / (1 + 2 * CREST_PAD)) || 1;
      const baseLod = Math.log2(TEX / crestDevicePx);
      gl.uniform1f(loc.bias, Math.max(0, 1.7 - baseLod));
    },
    render(f) {
      if (lost) return;
      suk.set(f.sukoon);
      res.set(f.residences);
      gl.uniform1f(loc.bloom, f.bloom);
      gl.uniform1fv(loc.suk, suk);
      gl.uniform1fv(loc.res, res);
      gl.uniform1f(loc.open, f.open);
      gl.uniform1f(loc.sweep, f.sweep);
      gl.uniform1f(loc.sweepAmt, f.sweepAmount);
      gl.uniform1f(loc.glow, f.glow);
      gl.uniform2f(loc.light, f.light[0], f.light[1]);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      canvas.removeEventListener("webglcontextlost", onLost);
      if (!lost) {
        for (const t of textures) gl.deleteTexture(t);
        for (const s of shaders) gl.deleteShader(s);
        gl.deleteProgram(prog);
        if (buffer) gl.deleteBuffer(buffer);
      }
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

/* ------------------------------------------------------------------ */
/* Atmosphere: gold-leaf motes and the sparks thrown off the ink tip   */
/* ------------------------------------------------------------------ */

interface Mote {
  x: number;
  y: number;
  depth: number;
  speed: number;
  sway: number;
  phase: number;
  size: number;
  alpha: number;
  warm: boolean;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
}

export interface AtmosphereFrame {
  /** Seconds since the choreography began. */
  time: number;
  dt: number;
  /** 0 → 1: the motes wake with the bloom. */
  wake: number;
  /** 1 → 0 on the way out. */
  fade: number;
  /** Bloom progress, to throw sparks off the drawing tip. */
  bloom: number;
  /** Eased pointer, −1 → 1. */
  pointer: { x: number; y: number };
  /** The crest's box in CSS px. */
  crest: { x: number; y: number; w: number; h: number };
}

export interface Atmosphere {
  resize(width: number, height: number, dpr: number): void;
  frame(f: AtmosphereFrame): void;
  dispose(): void;
}

/** Stroke points with their draw times, sampled from the draw map, for the sparks. */
async function strokePoints(src: string): Promise<{ u: number; v: number; t: number }[]> {
  const img = await loadImage(src);
  const w = 200;
  const h = Math.round((w * img.naturalHeight) / img.naturalWidth);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  const points: { u: number; v: number; t: number }[] = [];
  const upperEnd = (G.upper[1] + 6) / G.height;
  const lowerStart = (G.lower[0] - 6) / G.height;
  for (let y = 0; y < h; y += 1) {
    const v = y / h;
    if (v > upperEnd && v < lowerStart) continue;
    for (let x = 0; x < w; x += 1) {
      const t = data[(y * w + x) * 4];
      if (t > 2 && t < 250) points.push({ u: (x + 0.5) / w, v: (y + 0.5) / h, t: t / 255 });
    }
  }
  points.sort((a, b) => a.t - b.t);
  return points;
}

export function createAtmosphere(canvas: HTMLCanvasElement, drawSrc: string, opts: { compact: boolean }): Atmosphere {
  const ctx = canvas.getContext("2d");
  let width = 0;
  let height = 0;
  let scale = 1;
  let points: { u: number; v: number; t: number }[] = [];
  let cursor = 0;
  let lastBloom = 0;
  let disposed = false;
  strokePoints(drawSrc).then(
    (p) => {
      if (!disposed) points = p;
    },
    () => {},
  );

  // Seeded so every visit composes the same quiet field.
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const count = opts.compact ? 22 : 40;
  const motes: Mote[] = Array.from({ length: count }, () => {
    const depth = rand();
    return {
      x: 0.5 + (rand() - 0.5) * 0.92,
      y: rand(),
      depth,
      speed: 0.006 + depth * 0.016,
      sway: 0.004 + rand() * 0.01,
      phase: rand() * Math.PI * 2,
      size: 0.45 + depth * 1.25,
      alpha: 0.18 + depth * 0.5,
      warm: rand() > 0.45,
    };
  });
  const sparks: Spark[] = [];

  return {
    resize(w, h, dpr) {
      scale = Math.min(dpr, 1.5);
      width = w;
      height = h;
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
    },
    frame(f) {
      if (!ctx || !width) return;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = "lighter";
      const life = f.wake * f.fade;

      // Motes: three depths drifting upward, parallaxing faintly with the pointer.
      for (const m of motes) {
        m.y -= m.speed * f.dt;
        if (m.y < -0.04) {
          m.y = 1.04;
          m.x = 0.5 + (rand() - 0.5) * 0.92;
        }
        const px = (m.x + Math.sin(f.time * 0.45 + m.phase) * m.sway) * width + f.pointer.x * m.depth * 10;
        const py = m.y * height + f.pointer.y * m.depth * 6;
        // Densest around the crest, thinning toward the frame.
        const dx = (px - width / 2) / (width * 0.5);
        const dy = (py - height / 2) / (height * 0.55);
        const focus = Math.max(0, 1 - (dx * dx + dy * dy) * 0.7);
        const twinkle = 0.65 + 0.35 * Math.sin(f.time * (1.1 + m.depth) + m.phase * 3);
        const a = m.alpha * twinkle * focus * life;
        if (a < 0.01) continue;
        const r = m.size;
        if (m.depth > 0.72) {
          const g = ctx.createRadialGradient(px, py, 0, px, py, r * 3.2);
          g.addColorStop(0, m.warm ? `rgba(237,183,82,${(a * 0.55).toFixed(3)})` : `rgba(255,246,214,${(a * 0.5).toFixed(3)})`);
          g.addColorStop(1, "rgba(237,183,82,0)");
          ctx.fillStyle = g;
          ctx.fillRect(px - r * 3.2, py - r * 3.2, r * 6.4, r * 6.4);
        }
        ctx.fillStyle = m.warm ? `rgba(237,183,82,${a.toFixed(3)})` : `rgba(255,246,214,${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, r * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }

      // Sparks thrown off the medallions' drawing tip.
      if (points.length && f.bloom > lastBloom && f.fade > 0.5) {
        let spawned = 0;
        while (cursor < points.length && points[cursor].t <= f.bloom) {
          const p = points[cursor];
          cursor += 1;
          if (spawned < 5 && rand() < 0.09) {
            spawned += 1;
            sparks.push({
              x: f.crest.x + p.u * f.crest.w,
              y: f.crest.y + p.v * f.crest.h,
              vx: (rand() - 0.5) * 10,
              vy: -8 - rand() * 16,
              age: 0,
              life: 0.55 + rand() * 0.7,
              size: 0.5 + rand() * 0.8,
            });
          }
        }
      }
      lastBloom = f.bloom;
      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const s = sparks[i];
        s.age += f.dt;
        if (s.age >= s.life) {
          sparks.splice(i, 1);
          continue;
        }
        s.x += s.vx * f.dt;
        s.y += s.vy * f.dt;
        s.vy *= 0.985;
        const k = 1 - s.age / s.life;
        const a = k * k * 0.9 * f.fade;
        ctx.fillStyle = `rgba(255,240,205,${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
    },
    dispose() {
      disposed = true;
      sparks.length = 0;
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      canvas.width = 1;
      canvas.height = 1;
    },
  };
}
