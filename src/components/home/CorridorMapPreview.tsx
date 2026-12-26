"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { useEntrance } from "@/components/motion/use-entrance";
import { gangaPath, locationNodes, ridgeLines, siteNode, type LocationNode, type NodeCategory } from "@/data/location";
import { chipLight } from "@/components/ui/chips";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { easeArchitectural } from "@/lib/tokens";
import { cx } from "@/lib/cx";
import { formatDuration } from "@/lib/format";

const byDrive = [...locationNodes].sort((a, b) => a.driveMinutes - b.driveMinutes);
const nearest = byDrive.slice(0, 7);
const path = (pts: ReadonlyArray<{ x: number; y: number }>) => pts.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(" ");
const S = siteNode.map;
const FAN = { left: { x: S.x - 150, y: S.y + 330 }, right: { x: S.x + 230, y: S.y + 300 } };

type Category = Exclude<NodeCategory, "site">;

const CATEGORY: Record<Category, string> = {
  sacred: "Ghats",
  wellness: "Wellness",
  transit: "Transit",
  city: "City",
  care: "Care",
};

const CATEGORY_ORDER = Object.keys(CATEGORY) as Category[];
const countIn = (c: Category) => locationNodes.filter((n) => n.category === c).length;

const estimate = (n: LocationNode) => `≈ ${n.distanceKm} km · ≈ ${formatDuration(n.driveMinutes)}`;

/** A gentle arc from the site to a node, bowed to one side. */
function connector(n: LocationNode) {
  const dx = n.map.x - S.x;
  const dy = n.map.y - S.y;
  const cx = S.x + dx / 2 - dy * 0.18;
  const cy = S.y + dy / 2 + dx * 0.18;
  return `M${S.x} ${S.y} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${n.map.x} ${n.map.y}`;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Map labels are 12-unit mono set at x + 10, baseline y + 4; 7.2 units a character is a safe upper bound. */
const labelBox = (n: LocationNode): Box => ({ x: n.map.x + 10, y: n.map.y - 6, w: n.name.length * 7.2, h: 14 });
const markerBox = (n: LocationNode): Box => ({ x: n.map.x - 5, y: n.map.y - 5, w: 10, h: 10 });
const OBSTACLES = locationNodes.flatMap((n) => [labelBox(n), markerBox(n)]);
const GAP = 3;
const clear = (b: Box) =>
  b.x >= 8 && b.y >= 6 && b.x + b.w <= 992 && b.y + b.h <= 694 &&
  OBSTACLES.every((o) => b.x + b.w + GAP <= o.x || o.x + o.w + GAP <= b.x || b.y + b.h + GAP <= o.y || o.y + o.h + GAP <= b.y);

/**
 * Callout box beside a node. Tries below-right, then inline after the node's own label,
 * then the other corners, and takes the first spot that keeps every label and marker on
 * the map readable (the Rishikesh cluster is dense). Positions are static, so computed once.
 */
function callout(n: LocationNode) {
  const text = estimate(n);
  const w = Math.round(text.length * 6.9 + 18);
  const h = 24;
  const { x, y } = n.map;
  const afterLabel = labelBox(n).x + labelBox(n).w + 8;
  const candidates: Box[] = [
    { x: x + 14, y: y + 12, w, h },
    { x: afterLabel, y: y - h / 2, w, h },
    { x: x + 14, y: y - 14 - h, w, h },
    { x: x - 14 - w, y: y + 12, w, h },
    { x: x - 14 - w, y: y - 14 - h, w, h },
  ];
  const spot = candidates.find(clear) ?? candidates[0];
  return { text, ...spot };
}

const CALLOUTS = new Map(locationNodes.map((n) => [n.id, callout(n)]));

interface CorridorMapPreviewProps {
  /** Server-rendered eyebrow, title and copy above the table. */
  intro: ReactNode;
  /** Server-rendered note and link below it. */
  outro: ReactNode;
  /**
   * "preview" (home band): the seven nearest destinations.
   * "full" (/location): every destination, with category chips that filter the ledger and the map.
   */
  variant?: "preview" | "full";
}

/**
 * The corridor explorer: band 8 on the home page ("preview") and the /location map
 * ("full", every destination plus category chips that filter the ledger and dim the
 * other map nodes). The schematic map draws itself on entry (the Ganga, the
 * dashed ridge lines and the view fan from the site), radar rings pulse around the site
 * (paused off screen), and the drive-time table and the map nodes are linked both ways:
 * hover, focus or choose a row or a node and a bronze connector draws from the site to
 * it with an inline "≈ km · ≈ duration" callout. Not to scale; every figure is an
 * indicative estimate pending plot coordinates.
 */
export function CorridorMapPreview({ intro, outro, variant = "preview" }: CorridorMapPreviewProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  useEntrance(mapRef);
  const reduced = usePrefersReducedMotion();
  const [hover, setHover] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const [category, setCategory] = useState<Category | null>(null);
  const full = variant === "full";
  const shown = (n: LocationNode) => !category || n.category === category;
  const rows = full ? byDrive.filter(shown) : nearest;
  const activeId = hover ?? pinned;
  const active = locationNodes.find((n) => n.id === activeId && shown(n)) ?? null;

  // Radar rings are CSS animations: hold them while the map is off screen.
  useEffect(() => {
    const el = mapRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) delete el.dataset.offscreen;
      else el.dataset.offscreen = "";
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const hoverOn = (id: string) => (e: PointerEvent) => {
    if (e.pointerType === "mouse") setHover(id);
  };
  const hoverOff = (e: PointerEvent) => {
    if (e.pointerType === "mouse") setHover(null);
  };
  const toggle = (id: string) => setPinned((p) => (p === id ? null : id));
  const onNodeKey = (id: string) => (e: KeyboardEvent<SVGGElement>) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    toggle(id);
  };

  const box = active ? (CALLOUTS.get(active.id) ?? null) : null;
  const chooseCategory = (c: Category | null) => {
    setCategory(c);
    setHover(null);
    setPinned((p) => (p && c && locationNodes.find((n) => n.id === p)?.category !== c ? null : p));
  };

  return (
    <div className="mx-auto grid max-w-[1600px] gap-16 px-5 py-28 md:px-10 md:py-40 lg:grid-cols-12 lg:gap-10">
      <div className="lg:col-span-5">
        {intro}
        {full && (
          <div role="group" aria-label="Destination type" className="-mx-1 mt-10 flex gap-1.5 overflow-x-auto px-1 pb-1">
            <button type="button" className={chipLight} aria-pressed={category === null} onClick={() => chooseCategory(null)}>
              All <span className="opacity-60">{locationNodes.length}</span>
            </button>
            {CATEGORY_ORDER.map((c) => (
              <button key={c} type="button" className={chipLight} aria-pressed={category === c} onClick={() => chooseCategory(c)}>
                {CATEGORY[c]} <span className="opacity-60">{countIn(c)}</span>
              </button>
            ))}
          </div>
        )}
        <table className={cx("w-full border-t border-ink/80 text-left", full ? "mt-6" : "mt-10")} onPointerLeave={hoverOff}>
          <caption className="sr-only">
            Indicative drive times from Sukoon Residences, pending plot coordinates{category ? `, ${CATEGORY[category]} only` : ""}. Choose a destination to trace it on the map.
          </caption>
          <thead className="sr-only">
            <tr>
              <th scope="col">Destination</th>
              <th scope="col">Type</th>
              <th scope="col">Distance</th>
              <th scope="col">Drive</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((n) => {
              const on = activeId === n.id;
              return (
                <tr key={n.id} onPointerEnter={hoverOn(n.id)} className={cx("relative border-b border-hairline transition-colors duration-500", on && "bg-travertine/70")}>
                  <th scope="row" className="relative py-0 pr-4 text-sm font-normal">
                    <span aria-hidden="true" className={cx("absolute inset-y-0 left-0 w-[2px] origin-top bg-bronze transition-transform duration-500", on ? "scale-y-100" : "scale-y-0")} />
                    <button type="button" aria-pressed={pinned === n.id} onClick={() => toggle(n.id)} onFocus={() => setHover(n.id)} onBlur={() => setHover(null)} className={cx("w-full py-4 text-left transition-[padding] duration-500", on ? "pl-3" : "pl-0")}>
                      {n.name}
                    </button>
                  </th>
                  <td className="spec hidden py-4 pr-4 text-[10px] uppercase tracking-[0.16em] text-taupe-text sm:table-cell">{n.category === "site" ? "" : CATEGORY[n.category]}</td>
                  <td className="spec py-4 pr-4 text-right text-xs text-ink-muted">≈ {n.distanceKm} km</td>
                  <td className="spec py-4 pr-2 text-right text-sm">≈ {formatDuration(n.driveMinutes)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {outro}
      </div>

      <figure className="lg:col-span-7 lg:col-start-6">
        <div ref={mapRef} className="corridor-map relative aspect-[10/7] border border-hairline bg-travertine/50">
          <svg viewBox="0 0 1000 700" className="absolute inset-0 h-full w-full" role="group" aria-label="Schematic map: Sukoon Residences on the Narendra Nagar ridge, north of and above Tapovan, Rishikesh and the bend of the Ganga, with Dehradun and Haridwar beyond. Not to scale.">
            <defs>
              {ridgeLines.map((r, i) => (
                <mask key={i} id={`ridge-draw-${i}`} maskUnits="userSpaceOnUse" x={0} y={0} width={1000} height={700}>
                  <path d={path(r)} pathLength={1} className="map-draw" fill="none" stroke="#fff" strokeWidth={6} style={{ "--draw-delay": `${300 + i * 250}ms` } as CSSProperties} />
                </mask>
              ))}
            </defs>

            {Array.from({ length: 9 }, (_, i) => (
              <line key={`g${i}`} x1={(i + 1) * 100} y1={0} x2={(i + 1) * 100} y2={700} stroke="#161513" strokeOpacity={0.05} />
            ))}
            {Array.from({ length: 6 }, (_, i) => (
              <line key={`h${i}`} x1={0} y1={(i + 1) * 100} x2={1000} y2={(i + 1) * 100} stroke="#161513" strokeOpacity={0.05} />
            ))}
            {ridgeLines.map((r, i) => (
              <path key={i} d={path(r)} fill="none" stroke="#807A64" strokeOpacity={0.45} strokeDasharray="2 6" mask={`url(#ridge-draw-${i})`} />
            ))}
            <path d={path(gangaPath)} pathLength={1} className="map-draw" fill="none" stroke="#2F3E35" strokeOpacity={0.18} strokeWidth={18} strokeLinejoin="round" strokeLinecap="round" />
            <path d={path(gangaPath)} pathLength={1} className="map-draw" fill="none" stroke="#2F3E35" strokeOpacity={0.7} strokeWidth={1.5} strokeLinejoin="round" style={{ "--draw-delay": "150ms" } as CSSProperties} />
            <text x={880} y={118} className="map-fade" fill="#2F3E35" fontSize={13} fontStyle="italic" fontFamily="var(--font-cormorant), Georgia, serif" transform="rotate(-24 880 118)" style={{ "--draw-delay": "1400ms" } as CSSProperties}>
              Ganga
            </text>

            {/* Radar rings around the site: round marks are reserved for radar and beacons. */}
            {[40, 90, 150].map((r) => (
              <circle key={r} cx={S.x} cy={S.y} r={r} fill="none" stroke="#A88B5D" strokeOpacity={0.22} />
            ))}
            <g aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <circle key={i} className="radar-pulse" cx={S.x} cy={S.y} r={150} fill="none" stroke="#A88B5D" strokeOpacity={0.6} />
              ))}
            </g>

            {/* The view: a fan from the ridge down over the valley and the river */}
            <path d={`M${S.x} ${S.y} L${FAN.left.x} ${FAN.left.y} L${FAN.right.x} ${FAN.right.y} Z`} className="map-fade" fill="#A88B5D" fillOpacity={0.07} style={{ "--draw-delay": "1100ms" } as CSSProperties} />
            {[FAN.left, { x: (FAN.left.x + FAN.right.x) / 2, y: (FAN.left.y + FAN.right.y) / 2 }, FAN.right].map((p, i) => (
              <path key={i} d={`M${S.x} ${S.y} L${p.x} ${p.y}`} pathLength={1} className="map-draw" fill="none" stroke="#A88B5D" strokeOpacity={i === 1 ? 0.2 : 0.4} style={{ "--draw-delay": `${700 + i * 120}ms` } as CSSProperties} />
            ))}

            {/* Connector and estimate for the chosen destination */}
            <AnimatePresence>
              {active && (
                <motion.path
                  key={active.id}
                  d={connector(active)}
                  fill="none"
                  stroke="#A88B5D"
                  strokeWidth={1.5}
                  initial={reduced ? false : { pathLength: 0, opacity: 1 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ pathLength: { duration: 0.9, ease: easeArchitectural }, opacity: { duration: 0.3 } }}
                />
              )}
            </AnimatePresence>

            {locationNodes.map((n) => {
              const on = activeId === n.id;
              if (!shown(n)) {
                // Filtered out on /location: kept as a faint reference point, not interactive.
                return (
                  <g key={n.id} aria-hidden="true" className="transition-opacity duration-500" opacity={0.28}>
                    <rect x={n.map.x - 3.5} y={n.map.y - 3.5} width={7} height={7} fill="#F4F1EA" stroke="#161513" strokeWidth={1} />
                    <text x={n.map.x + 10} y={n.map.y + 4} fill="#3D3A33" fontSize={12} fontFamily="ui-monospace, monospace">
                      {n.name}
                    </text>
                  </g>
                );
              }
              return (
                <g
                  key={n.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={pinned === n.id}
                  aria-label={`${n.name}: ${estimate(n)}`}
                  className="map-node"
                  onPointerEnter={hoverOn(n.id)}
                  onPointerLeave={hoverOff}
                  onFocus={() => setHover(n.id)}
                  onBlur={() => setHover(null)}
                  onClick={() => toggle(n.id)}
                  onKeyDown={onNodeKey(n.id)}
                >
                  <rect x={n.map.x - 14} y={n.map.y - 14} width={28} height={28} fill="transparent" />
                  <rect className="map-node-focus" x={n.map.x - 9} y={n.map.y - 9} width={18} height={18} fill="none" stroke="var(--focus-ring)" strokeWidth={1.5} />
                  <rect x={n.map.x - 3.5} y={n.map.y - 3.5} width={7} height={7} fill={on ? "#A88B5D" : "#F4F1EA"} stroke={on ? "#A88B5D" : "#161513"} strokeWidth={1} />
                  <text x={n.map.x + 10} y={n.map.y + 4} fill={on ? "#161513" : "#3D3A33"} fontSize={12} fontWeight={on ? 600 : 400} fontFamily="ui-monospace, monospace">
                    {n.name}
                  </text>
                </g>
              );
            })}

            {box && (
              <g aria-hidden="true" pointerEvents="none">
                <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="#F4F1EA" stroke="#A88B5D" strokeWidth={1} />
                <text x={box.x + 9} y={box.y + 16} fill="#161513" fontSize={11} fontFamily="ui-monospace, monospace">
                  {box.text}
                </text>
              </g>
            )}

            <text x={150} y={92} className="map-fade" fill="#807A64" fontSize={12} fontStyle="italic" fontFamily="var(--font-cormorant), Georgia, serif" style={{ "--draw-delay": "900ms" } as CSSProperties}>
              Narendra Nagar ridge
            </text>
            <circle cx={S.x} cy={S.y} r={6} fill="#A88B5D" />
            <text x={S.x + 14} y={S.y - 10} fill="#161513" fontSize={13} letterSpacing={3} fontFamily="var(--font-montserrat), sans-serif">
              SUKOON
            </text>
            <text x={S.x + 14} y={S.y + 8} fill="#3D3A33" fontSize={11} fontFamily="ui-monospace, monospace">
              Narendra Nagar
            </text>
          </svg>
        </div>
        <figcaption className="spec mt-4 flex justify-between gap-6 text-[11px] text-taupe-text">
          <span>Schematic · Indicative estimates pending plot coordinates</span>
          <span>Not to scale · choose a destination</span>
        </figcaption>
      </figure>
    </div>
  );
}
