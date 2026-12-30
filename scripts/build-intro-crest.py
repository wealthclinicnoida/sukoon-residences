"""
Build the preloader's crest assets from the gold crest master (Pillow only, no numpy).

    python scripts/build-intro-crest.py

Reads   public/assets/logo-placeholder-gold.png      (1200 x 1069 RGBA, the deck's gold crest)
Writes  public/assets/intro/crest-gold.webp          the crest for the preloader, resampled (Lanczos)
                                                     to 1024 x 1024 so WebGL can upload it as is and
                                                     build mipmaps (the page stretches it back to the
                                                     crest's 1200:1069 box): alpha lossless, colour
                                                     WebP q92, transparent areas flattened to the
                                                     gold so the encoder spends nothing on them
        public/assets/intro/crest-draw.webp          draw-time map for the reveal shader (L, 512 x 512,
                                                     lossless): when each pixel of the two lotus
                                                     medallions lights, as geodesic distance along the
                                                     strokes from the vertical spine, mirrored so both
                                                     wings draw in step, equalised so the bloom spends
                                                     its time evenly, and carried past the stroke edge
                                                     so texture filtering never reads a gap
        src/components/shell/preloader-geometry.ts   measured geometry (bands, glyph spans, spine)

The emboss light needs no file: the shader reads height from a blurred mip of the crest's alpha.

Re-run whenever the crest artwork changes (for example when the client's final vector arrives):
the shader reads everything about the artwork from these three outputs.
"""

from __future__ import annotations

import heapq
import json
import math
import os
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "public/assets/logo-placeholder-gold.png"
OUT_DIR = ROOT / "public/assets/intro"
GEOMETRY_TS = ROOT / "src/components/shell/preloader-geometry.ts"

INK = 24  # alpha above which a pixel joins the stroke graph
DILATE = 14  # px the draw time is carried past the stroke edge
JUMP = 1.1  # a stroke not joined to the spine starts after |dx| * JUMP
CREST_TEX = 1024  # shipped texture sizes (powers of two, for WebGL1 mipmaps)
DRAW_TEX = 512


def row_bands(alpha: Image.Image, threshold: int = 128) -> list[tuple[int, int]]:
    w, h = alpha.size
    px = alpha.load()
    bands, start = [], None
    for y in range(h):
        inked = any(px[x, y] > threshold for x in range(0, w, 2))
        if inked and start is None:
            start = y
        if not inked and start is not None:
            bands.append((start, y - 1))
            start = None
    if start is not None:
        bands.append((start, h - 1))
    return bands


def glyph_boxes(alpha: Image.Image, y0: int, y1: int) -> list[tuple[int, int, int, int]]:
    w, _ = alpha.size
    px = alpha.load()
    cols = [any(px[x, y] > 40 for y in range(y0, y1 + 1)) for x in range(w)]
    spans, start = [], None
    for x, inked in enumerate(cols):
        if inked and start is None:
            start = x
        if not inked and start is not None:
            spans.append((start, x - 1))
            start = None
    if start is not None:
        spans.append((start, w - 1))
    boxes = []
    for x0, x1 in spans:
        ys = [y for y in range(y0, y1 + 1) if any(px[x, y] > 40 for x in range(x0, x1 + 1))]
        boxes.append((x0, x1, min(ys), max(ys)))
    return boxes


def mirror_axis(alpha: Image.Image, y0: int, y1: int) -> float:
    """The x the band is most symmetric about (searched in half-pixel steps)."""
    w, _ = alpha.size
    px = alpha.load()
    ink = [(x, y) for y in range(y0, y1 + 1, 3) for x in range(w) if px[x, y] > 128]
    best, axis = -1.0, (w - 1) / 2
    for twice in range(int(w - 1) - 12, int(w - 1) + 13):
        hits = 0
        for x, y in ink:
            mx = twice - x
            if 0 <= mx < w and px[mx, y] > 128:
                hits += 1
        if hits > best:
            best, axis = hits, twice / 2
    return axis


def draw_time(alpha: Image.Image, y0: int, y1: int, axis: float) -> dict[tuple[int, int], float]:
    """Geodesic distance along the strokes from the spine, left half, then mirrored."""
    w, _ = alpha.size
    px = alpha.load()
    xmax = int(math.floor(axis))
    ink = {(x, y) for y in range(y0, y1 + 1) for x in range(0, xmax + 1) if px[x, y] > INK}

    # Components (8-connected) so strokes that never touch the spine still get an entry point.
    comp: dict[tuple[int, int], int] = {}
    entries: list[tuple[int, int]] = []
    for p in ink:
        if p in comp:
            continue
        cid = len(entries)
        stack, best = [p], p
        comp[p] = cid
        while stack:
            x, y = stack.pop()
            if x > best[0]:
                best = (x, y)
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    q = (x + dx, y + dy)
                    if q in ink and q not in comp:
                        comp[q] = cid
                        stack.append(q)
        entries.append(best)  # the pixel closest to the spine

    dist: dict[tuple[int, int], float] = {}
    heap: list[tuple[float, int, int]] = []
    for p in ink:
        if p[0] >= xmax - 1:
            heap.append((0.0, p[0], p[1]))
    for e in entries:
        heap.append(((axis - e[0]) * JUMP, e[0], e[1]))
    heapq.heapify(heap)
    steps = [(dx, dy, math.hypot(dx, dy)) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy]
    while heap:
        d, x, y = heapq.heappop(heap)
        if (x, y) in dist:
            continue
        dist[(x, y)] = d
        for dx, dy, c in steps:
            q = (x + dx, y + dy)
            if q in ink and q not in dist:
                heapq.heappush(heap, (d + c, q[0], q[1]))

    # Mirror to the right half so both wings draw exactly in step.
    out = dict(dist)
    for y in range(y0, y1 + 1):
        for x in range(xmax + 1, w):
            if px[x, y] <= INK:
                continue
            mx = int(round(2 * axis - x))
            v = dist.get((mx, y))
            if v is None:  # nearest mirrored neighbour
                for r in range(1, 4):
                    cands = [dist[(mx + i, y + j)] for i in range(-r, r + 1) for j in range(-r, r + 1) if (mx + i, y + j) in dist]
                    if cands:
                        v = min(cands)
                        break
            out[(x, y)] = v if v is not None else 0.0

    # Normalise, then blend with the cumulative ink share so the bloom spends its time evenly.
    top = max(out.values()) or 1.0
    ordered = sorted(out.values())
    n = len(ordered)
    import bisect

    for p, v in out.items():
        share = bisect.bisect_right(ordered, v) / n
        out[p] = 0.5 * (v / top) + 0.5 * share
    return out


def dilate(times: dict[tuple[int, int], float], w: int, h: int, radius: int) -> dict[tuple[int, int], float]:
    frontier = list(times.items())
    out = dict(times)
    for _ in range(radius):
        nxt = []
        for (x, y), v in frontier:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                q = (x + dx, y + dy)
                if 0 <= q[0] < w and 0 <= q[1] < h and q not in out:
                    out[q] = v
                    nxt.append((q, v))
        frontier = nxt
    return out


def main() -> None:
    crest = Image.open(SRC).convert("RGBA")
    w, h = crest.size
    alpha = crest.getchannel("A")
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    bands = row_bands(alpha)
    if len(bands) != 4:
        raise SystemExit(f"expected 4 ink bands (upper, SUKOON, RES(I)DENCES, lower), found {bands}")
    upper, suk, res, lower = bands
    axis = mirror_axis(alpha, *upper)

    times: dict[tuple[int, int], float] = {}
    for band in (upper, lower):
        times.update(draw_time(alpha, band[0], band[1], axis))
    times = dilate(times, w, h, DILATE)

    r = Image.new("L", (w, h), 255)
    rp = r.load()
    for (x, y), v in times.items():
        rp[x, y] = 1 + int(round(v * 252))
    for y in range(suk[0] - DILATE, res[1] + DILATE + 1):  # type rows: unused by the bloom
        for x in range(w):
            rp[x, y] = 0
    # Power-of-two sizes: the browser uploads them straight to the GPU, no resampling canvas.
    draw = r.filter(ImageFilter.GaussianBlur(0.8)).resize((DRAW_TEX, DRAW_TEX), Image.BILINEAR)
    draw.save(OUT_DIR / "crest-draw.webp", lossless=True, method=6)

    flat = Image.new("RGBA", (w, h), (234, 181, 88, 255))
    flat.alpha_composite(crest)
    # Colour and alpha resampled apart: the colour is already flat gold under the transparency,
    # so nothing dark bleeds into the edges and the encoder still spends nothing there.
    size = (CREST_TEX, CREST_TEX)
    rgb = flat.convert("RGB").resize(size, Image.LANCZOS)
    pot = Image.merge("RGBA", (*rgb.split(), alpha.resize(size, Image.LANCZOS)))
    pot.save(OUT_DIR / "crest-gold.webp", quality=92, alpha_quality=100, method=6)

    sukoon = glyph_boxes(alpha, suk[0] - 2, suk[1] + 2)
    residences = glyph_boxes(alpha, res[0] - 2, res[1] + 2)
    if len(sukoon) != 6 or len(residences) != 12:
        raise SystemExit(f"glyph count changed: SUKOON {len(sukoon)}, RES(I)DENCES {len(residences)}")
    geometry = {
        "width": w,
        "height": h,
        "spine": round(axis, 1),
        "upper": upper,
        "lower": lower,
        "sukoon": {"band": suk, "glyphs": [[b[0], b[1]] for b in sukoon]},
        "residences": {"band": res, "glyphs": [[b[0], b[1]] for b in residences]},
        # Horizon thread: the channel between the two lines of the lockup.
        "thread": round((suk[1] + res[0]) / 2, 1),
    }
    GEOMETRY_TS.write_text(
        "/* Generated by scripts/build-intro-crest.py from public/assets/logo-placeholder-gold.png. Do not edit. */\n\n"
        "/** Crest geometry in source pixels: ink bands, glyph spans and the mirror spine. */\n"
        f"export const crestGeometry = {json.dumps(geometry)} as const;\n",
        encoding="utf-8",
    )
    for f in ("crest-gold.webp", "crest-draw.webp"):
        print(f, os.path.getsize(OUT_DIR / f), "bytes")
    print(json.dumps(geometry))


if __name__ == "__main__":
    main()
