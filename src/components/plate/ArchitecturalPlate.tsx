import Image from "next/image";
import { useId } from "react";
import { getAsset, type AssetSlotId, type PlateSpec } from "@/lib/assets";
import { mixHex } from "@/lib/color";
import { cx } from "@/lib/cx";
import { conifers, r1, ridge, scatter, trunks } from "@/lib/plates";

/**
 * Every image slot on the site renders through this component.
 *
 * - When `src` is set for the slot in src/lib/assets.ts, it renders that file with next/image.
 * - Otherwise it draws a deterministic procedural plate (inline SVG): crisp at any size,
 *   zero network requests, never broken. See ASSET_REPLACEMENT_GUIDE.md.
 */
interface PlateProps {
  slot: AssetSlotId;
  className?: string;
  /** Fill the positioned parent instead of sizing by the slot's aspect ratio. */
  fill?: boolean;
  sizes?: string;
  priority?: boolean;
  /** Decorative plates are hidden from assistive technology. */
  decorative?: boolean;
  /** CSS object-position for the photograph (default centre). */
  objectPosition?: string;
}

const W = 1600;

export function ArchitecturalPlate({ slot, className, fill, sizes = "100vw", priority, decorative, objectPosition }: PlateProps) {
  const asset = getAsset(slot);
  // Unique per instance: routes hidden by <Activity> stay in the DOM, so gradient ids must never collide.
  const id = `pl${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const box = cx(fill ? "absolute inset-0" : "relative w-full", "overflow-hidden", className);
  const style = fill ? undefined : { aspectRatio: asset.aspect };

  if (asset.src) {
    return (
      <div className={box} style={style}>
        <Image src={asset.src} alt={decorative ? "" : asset.alt} fill sizes={sizes} priority={priority} className="object-cover" style={objectPosition ? { objectPosition } : undefined} />
      </div>
    );
  }

  const H = Math.round(W / asset.aspect);
  const a11y = decorative ? { "aria-hidden": true as const } : { role: "img", "aria-label": asset.alt };
  return (
    <div className={box} style={style} data-plate={slot}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className="block h-full w-full" {...a11y}>
        <PlateArt spec={asset.plate} w={W} h={H} id={id} />
      </svg>
    </div>
  );
}

interface ArtProps {
  spec: PlateSpec;
  w: number;
  h: number;
  id: string;
}

function PlateArt(props: ArtProps) {
  switch (props.spec.kind) {
    case "ridge":
      return <RidgeArt {...props} />;
    case "water":
      return <WaterArt {...props} />;
    case "interior":
      return <InteriorArt {...props} />;
    case "forest":
      return <ForestArt {...props} />;
    case "courtyard":
      return <CourtyardArt {...props} />;
  }
}

const url = (id: string, key: string) => `url(#${id}${key})`;

/** Sky gradient, light bloom and a reusable mist gradient. */
function Atmosphere({ spec, w, h, id }: ArtProps) {
  const p = spec.palette;
  const light = spec.light ?? { x: 0.5, y: 0.3 };
  const mistColour = mixHex(p[0], "#FFFFFF", 0.45);
  return (
    <>
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p[0]} />
          <stop offset="1" stopColor={mixHex(p[0], "#FFFFFF", 0.4)} />
        </linearGradient>
        <radialGradient id={`${id}g`} gradientUnits="userSpaceOnUse" cx={r1(light.x * w)} cy={r1(light.y * h)} r={r1(w * 0.45)}>
          <stop offset="0" stopColor="#FFF8EC" stopOpacity="0.7" />
          <stop offset="0.35" stopColor="#FFF4E0" stopOpacity="0.22" />
          <stop offset="1" stopColor="#FFF4E0" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}m`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={mistColour} stopOpacity="0" />
          <stop offset="0.55" stopColor={mistColour} stopOpacity="0.85" />
          <stop offset="1" stopColor={mistColour} stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width={w} height={h} fill={url(id, "s")} />
      <rect width={w} height={h} fill={url(id, "g")} />
    </>
  );
}

function RidgeArt(props: ArtProps) {
  const { spec, w, h, id } = props;
  const p = spec.palette;
  const mist = spec.mist ?? 0.4;
  const layers = [0, 1, 2, 3].map((i) => ({
    base: 0.5 + i * 0.14,
    r: ridge(spec.seed * 7 + i * 131, { width: w, height: h, base: 0.5 + i * 0.14, amp: 0.3 - i * 0.05, sharpness: 0.7 - i * 0.12 }),
  }));
  const trees = conifers(spec.seed + 9, layers[3].r, { from: 0, to: w, count: Math.round(w / 26), minH: h * 0.04, maxH: h * 0.11 });
  return (
    <>
      <Atmosphere {...props} />
      {layers.map((l, i) => (
        <g key={i}>
          <path d={l.r.path} fill={p[i + 1]} />
          {i < 3 && <rect y={r1(h * (l.base - 0.1))} width={w} height={r1(h * 0.26)} fill={url(id, "m")} opacity={r1(mist * (1 - i * 0.22) * 10) / 10} />}
        </g>
      ))}
      <path d={trees} fill={mixHex(p[4], "#000000", 0.25)} />
    </>
  );
}

function WaterArt(props: ArtProps) {
  const { spec, w, h, id } = props;
  const p = spec.palette;
  const hz = r1(h * 0.56);
  const lx = (spec.light ?? { x: 0.5, y: 0.3 }).x * w;
  const far = ridge(spec.seed * 7 + 3, { width: w, height: hz, base: 1, amp: 0.34, sharpness: 0.6 });
  const near = ridge(spec.seed * 7 + 11, { width: w, height: hz, base: 1, amp: 0.16, sharpness: 0.4 });
  const glints = scatter(spec.seed + 2, 46, { x: lx - w * 0.14, y: hz + 6, w: w * 0.28, h: h - hz - 6 });
  return (
    <>
      <Atmosphere {...props} />
      <defs>
        <linearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={mixHex(p[1], p[0], 0.4)} />
          <stop offset="1" stopColor={p[3]} />
        </linearGradient>
        <linearGradient id={`${id}p`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF8EC" stopOpacity="0.55" />
          <stop offset="1" stopColor="#FFF8EC" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={far.path} fill={p[1]} />
      <path d={near.path} fill={p[2]} />
      <rect y={hz} width={w} height={r1(h - hz)} fill={url(id, "w")} />
      <g transform={`translate(0 ${r1(2 * hz)}) scale(1 -1)`} opacity="0.26">
        <path d={far.path} fill={p[1]} />
        <path d={near.path} fill={p[2]} />
      </g>
      <polygon points={`${r1(lx - w * 0.015)},${hz} ${r1(lx + w * 0.015)},${hz} ${r1(lx + w * 0.17)},${h} ${r1(lx - w * 0.17)},${h}`} fill={url(id, "p")} />
      {glints.map((g, i) => (
        <rect key={i} x={g.x} y={g.y} width={r1(g.s * 26)} height="1.2" fill="#FFF8EC" opacity="0.4" />
      ))}
      <rect y={hz} width={w} height="1" fill="#FFFFFF" opacity="0.35" />
    </>
  );
}

function InteriorArt(props: ArtProps) {
  const { spec, w, h, id } = props;
  const p = spec.palette;
  const light = spec.light ?? { x: 0.3, y: 0.3 };
  const bx0 = w * 0.2;
  const bx1 = w * 0.8;
  const by0 = h * 0.14;
  const by1 = h * 0.62;
  const vx = w * 0.5;
  const vy = h * 0.44;
  const wx0 = w * 0.3;
  const wx1 = w * 0.7;
  const wy0 = h * 0.2;
  const wy1 = h * 0.58;
  const outside = ridge(spec.seed * 7 + 5, { width: wx1 - wx0, height: wy1 - wy0, base: 0.95, amp: 0.42, sharpness: 0.6 });
  const outsideNear = ridge(spec.seed * 7 + 19, { width: wx1 - wx0, height: wy1 - wy0, base: 1, amp: 0.2, sharpness: 0.3 });

  const slabs = spec.floor === "slabs";
  const joints: string[] = [];
  const n = slabs ? 6 : 22;
  for (let i = 0; i <= n; i++) {
    const xb = bx0 + ((bx1 - bx0) * i) / n;
    const xf = vx + ((xb - vx) * (h - vy)) / (by1 - vy);
    joints.push(`M${r1(xb)},${r1(by1)}L${r1(xf)},${r1(h)}`);
  }
  if (slabs) {
    const k = (by1 - vy) * 4;
    for (const z of [3, 2.2, 1.6]) {
      const y = vy + k / z;
      const t = (y - by1) / (h - by1);
      joints.push(`M${r1(bx0 * (1 - t))},${r1(y)}L${r1(bx1 + (w - bx1) * t)},${r1(y)}`);
    }
  }
  const dx = (0.5 - light.x) * w * 0.5;

  return (
    <>
      <defs>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p[2]} />
          <stop offset="1" stopColor={p[3]} />
        </linearGradient>
        <linearGradient id={`${id}o`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={mixHex(p[0], "#BFD0DC", 0.5)} />
          <stop offset="1" stopColor={mixHex(p[0], "#FFFFFF", 0.6)} />
        </linearGradient>
        <linearGradient id={`${id}l`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFF8EC" stopOpacity="0.32" />
          <stop offset="1" stopColor="#FFF8EC" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`${id}p`} gradientUnits="userSpaceOnUse" cx={r1(vx)} cy={r1(h * 0.31)} r={r1(w * 0.05)}>
          <stop offset="0" stopColor="#FFE3B8" stopOpacity="0.9" />
          <stop offset="1" stopColor="#FFE3B8" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Room shell */}
      <rect width={w} height={h} fill={p[0]} />
      <polygon points={`0,0 ${w},0 ${r1(bx1)},${r1(by0)} ${r1(bx0)},${r1(by0)}`} fill={mixHex(p[0], p[1], 0.35)} />
      <polygon points={`0,0 ${r1(bx0)},${r1(by0)} ${r1(bx0)},${r1(by1)} 0,${h}`} fill={mixHex(p[0], p[2], 0.22)} />
      <polygon points={`${w},0 ${r1(bx1)},${r1(by0)} ${r1(bx1)},${r1(by1)} ${w},${h}`} fill={mixHex(p[0], p[2], 0.34)} />
      <polygon points={`${r1(bx0)},${r1(by1)} ${r1(bx1)},${r1(by1)} ${w},${h} 0,${h}`} fill={url(id, "f")} />
      <path d={joints.join("")} stroke={p[4]} strokeOpacity={slabs ? 0.26 : 0.16} strokeWidth={slabs ? 1.4 : 1} fill="none" />
      {/* Window to the ridge */}
      <g transform={`translate(${r1(wx0)} ${r1(wy0)})`}>
        <rect width={r1(wx1 - wx0)} height={r1(wy1 - wy0)} fill={url(id, "o")} />
        <path d={outside.path} fill={mixHex(p[1], "#9AA6B2", 0.45)} opacity="0.75" />
        <path d={outsideNear.path} fill={mixHex(p[2], "#5E6B6A", 0.4)} opacity="0.85" />
      </g>
      <path
        d={`M${r1(wx0)},${r1(wy0)}H${r1(wx1)}V${r1(wy1)}H${r1(wx0)}Z M${r1(vx)},${r1(wy0)}V${r1(wy1)} M${r1((wx0 + vx) / 2)},${r1(wy0)}V${r1(wy1)} M${r1((wx1 + vx) / 2)},${r1(wy0)}V${r1(wy1)}`}
        stroke={p[4]}
        strokeOpacity="0.55"
        strokeWidth="2"
        fill="none"
      />
      {/* Daylight falling across the floor */}
      <polygon points={`${r1(wx0)},${r1(by1)} ${r1(wx1)},${r1(by1)} ${r1(wx1 + dx + w * 0.08)},${r1(h * 0.97)} ${r1(wx0 + dx - w * 0.02)},${r1(h * 0.97)}`} fill={url(id, "l")} />
      {/* Rug, sofa, table */}
      <polygon points={`${r1(w * 0.27)},${r1(h * 0.67)} ${r1(w * 0.73)},${r1(h * 0.67)} ${r1(w * 0.8)},${r1(h * 0.88)} ${r1(w * 0.2)},${r1(h * 0.88)}`} fill={mixHex(p[1], p[0], 0.3)} opacity="0.92" />
      <rect x={r1(w * 0.31)} y={r1(h * 0.55)} width={r1(w * 0.38)} height={r1(h * 0.055)} fill={p[3]} />
      <rect x={r1(w * 0.3)} y={r1(h * 0.6)} width={r1(w * 0.4)} height={r1(h * 0.058)} fill={mixHex(p[3], p[0], 0.2)} />
      <rect x={r1(w * 0.3)} y={r1(h * 0.655)} width={r1(w * 0.4)} height="3" fill={p[4]} opacity="0.5" />
      <rect x={r1(w * 0.42)} y={r1(h * 0.735)} width={r1(w * 0.16)} height={r1(h * 0.016)} fill={p[4]} />
      <rect x={r1(w * 0.45)} y={r1(h * 0.751)} width={r1(w * 0.1)} height={r1(h * 0.04)} fill={mixHex(p[4], "#000000", 0.15)} />
      {/* Pendant */}
      <rect x={r1(vx - 0.5)} y={r1(by0 * 0.6)} width="1" height={r1(h * 0.3 - by0 * 0.6)} fill={p[4]} opacity="0.6" />
      <circle cx={r1(vx)} cy={r1(h * 0.31)} r={r1(w * 0.05)} fill={url(id, "p")} />
      <rect x={r1(vx - w * 0.012)} y={r1(h * 0.3)} width={r1(w * 0.024)} height={r1(h * 0.016)} fill="#FFE8C2" />
    </>
  );
}

function ForestArt(props: ArtProps) {
  const { spec, w, h, id } = props;
  const p = spec.palette;
  const mist = spec.mist ?? 0.35;
  const lx = (spec.light ?? { x: 0.5, y: 0.2 }).x * w;
  const ground = ridge(spec.seed * 7 + 1, { width: w, height: h, base: 1, amp: 0.16, sharpness: 0.2 });
  return (
    <>
      <Atmosphere {...props} />
      <path d={trunks(spec.seed + 1, { width: w, top: 0, bottom: h * 0.82, count: 70, minW: 3, maxW: 8 })} fill={p[1]} opacity="0.55" />
      <rect y={r1(h * 0.35)} width={w} height={r1(h * 0.5)} fill={url(id, "m")} opacity={mist} />
      <path d={trunks(spec.seed + 2, { width: w, top: 0, bottom: h * 0.9, count: 30, minW: 9, maxW: 20 })} fill={p[2]} />
      <rect y={r1(h * 0.5)} width={w} height={r1(h * 0.45)} fill={url(id, "m")} opacity={r1(mist * 0.7 * 10) / 10} />
      <path d={ground.path} fill={p[3]} />
      <path d={trunks(spec.seed + 3, { width: w, top: 0, bottom: h, count: 8, minW: 28, maxW: 64 })} fill={p[4]} />
      {[-0.12, 0, 0.14].map((o, i) => (
        <polygon key={i} points={`${r1(lx + o * w)},0 ${r1(lx + o * w + w * 0.03)},0 ${r1(lx + o * w * 2.4 + w * 0.12)},${h} ${r1(lx + o * w * 2.4 + w * 0.04)},${h}`} fill="#FFF8EC" opacity="0.07" />
      ))}
    </>
  );
}

function CourtyardArt(props: ArtProps) {
  const { spec, w, h, id } = props;
  const p = spec.palette;
  const lx = (spec.light ?? { x: 0.5, y: 0.2 }).x * w;
  return (
    <>
      <Atmosphere {...props} />
      <defs>
        <linearGradient id={`${id}r`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={mixHex(p[0], "#FFFFFF", 0.2)} />
          <stop offset="1" stopColor={p[3]} />
        </linearGradient>
      </defs>
      {/* Back wall with a deep opening */}
      <rect y={r1(h * 0.26)} width={w} height={r1(h * 0.5)} fill={p[1]} />
      <rect x={r1(w * 0.42)} y={r1(h * 0.36)} width={r1(w * 0.16)} height={r1(h * 0.4)} fill={mixHex(p[3], p[4], 0.4)} />
      {/* Side walls */}
      <polygon points={`0,0 ${r1(w * 0.18)},${r1(h * 0.2)} ${r1(w * 0.18)},${r1(h * 0.76)} 0,${h}`} fill={p[2]} />
      <polygon points={`${w},0 ${r1(w * 0.82)},${r1(h * 0.2)} ${r1(w * 0.82)},${r1(h * 0.76)} ${w},${h}`} fill={mixHex(p[2], p[3], 0.35)} />
      {/* Stone ground and the reflection pool */}
      <polygon points={`${r1(w * 0.18)},${r1(h * 0.76)} ${r1(w * 0.82)},${r1(h * 0.76)} ${w},${h} 0,${h}`} fill={mixHex(p[1], p[2], 0.4)} />
      <polygon points={`${r1(w * 0.31)},${r1(h * 0.8)} ${r1(w * 0.69)},${r1(h * 0.8)} ${r1(w * 0.77)},${r1(h * 0.96)} ${r1(w * 0.23)},${r1(h * 0.96)}`} fill={url(id, "r")} />
      <rect x={r1(w * 0.44)} y={r1(h * 0.8)} width={r1(w * 0.12)} height={r1(h * 0.12)} fill={p[4]} opacity="0.18" />
      {/* Cedar canopy */}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect key={i} y={r1(h * (0.03 + i * 0.034))} width={w} height={r1(h * 0.012)} fill={p[4]} opacity="0.85" />
      ))}
      <polygon points={`${r1(lx - w * 0.06)},0 ${r1(lx + w * 0.02)},0 ${r1(lx + w * 0.22)},${h} ${r1(lx + w * 0.06)},${h}`} fill="#FFF8EC" opacity="0.1" />
    </>
  );
}
