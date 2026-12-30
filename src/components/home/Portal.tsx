import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Magnetic } from "@/components/motion/Magnetic";
import { RollingStat } from "@/components/motion/RollingStat";
import { Reveal } from "@/components/shell/Reveal";
import { cta, textLink } from "@/components/ui/cta";
import { building, MEZZANINE_HEIGHT_M } from "@/data/residences";
import { exteriorHotspots, exteriorMoods, tourScenes, type HotspotAction } from "@/data/tours";
import { exploreHref } from "@/lib/routes";
import { groundAt } from "@/lib/site-terrain";
import { Eyebrow } from "./Eyebrow";
import type { MassingData, PortalHotspot } from "./PortalMassing";
import { PortalTeaser, type PortalLegendItem, type PortalStripItem } from "./PortalTeaser";

function actionHref(action: HotspotAction) {
  switch (action.kind) {
    case "scene":
      return exploreHref({ view: "scene", scene: action.scene });
    case "level":
      return exploreHref({ view: "level", level: action.level });
    case "cutaway":
      return exploreHref({ view: "cutaway", level: action.level });
    case "info":
      return exploreHref();
  }
}

const massing: MassingData = {
  width: building.plate.width,
  depth: building.plate.depth,
  levels: building.levels.map((l) => ({ id: l.id, use: l.use, elevation: l.elevationM, height: l.floorToFloorM })),
  mezzanine: MEZZANINE_HEIGHT_M,
};

/** The level a hotspot stands on (from its height), and whether it is up on the F5 mezzanine. */
function levelAt(y: number) {
  const level = building.levels.find((l) => y >= l.elevationM && y < l.elevationM + l.floorToFloorM) ?? building.levels[building.levels.length - 1];
  return { level: level.id, mezzanine: level.use === "sky-villa" && y >= level.elevationM + MEZZANINE_HEIGHT_M };
}

const hotspots: PortalHotspot[] = exteriorHotspots.map((h) => ({ id: h.id, index: h.index, label: h.label, position: h.position, href: actionHref(h.action), ...levelAt(h.position[1]) }));
const legend: PortalLegendItem[] = exteriorHotspots.map((h) => ({ id: h.id, index: h.index, label: h.label, caption: h.caption, href: actionHref(h.action), level: levelAt(h.position[1]).level }));

/** B2 · B1 · F1–F4 · F5: the stack by use, bottom to top. */
const USE_DETAIL = {
  basement: "Parking, EV bays and plant",
  wellness: "Arrival, Wellness & Spa Club, hydrotherapy terrace",
  residential: "Residences with deep valley decks",
  "sky-villa": "Sky Villas with mezzanine lofts",
} as const;
const strip: PortalStripItem[] = (Object.keys(USE_DETAIL) as (keyof typeof USE_DETAIL)[]).flatMap((use) => {
  const ids = building.levels.filter((l) => l.use === use).map((l) => l.id);
  if (!ids.length) return [];
  const label = ids.length > 1 ? `${ids[0]}–${ids[ids.length - 1]}` : ids[0];
  return [{ key: ids.join("-"), label, levels: ids, detail: USE_DETAIL[use] }];
});

/** Deep links into the tour: a floor plate, the show-residence cutaway and a 360° room. */
const pills = [
  { label: "F3 · Floor plate", href: exploreHref({ view: "level", level: "F3" }) },
  { label: "Sky Villa · Cutaway", href: exploreHref({ view: "cutaway", level: "sky-villa-lower" }) },
  { label: "Ridge Deck · 360°", href: exploreHref({ view: "scene", scene: "ridge-deck" }) },
];

const facts = [
  { value: String(tourScenes.length).padStart(2, "0"), label: "Rooms in 360°" },
  { value: String(exteriorMoods.length).padStart(2, "0"), label: "Lighting moods" },
  { value: String(building.levels.length).padStart(2, "0"), label: "Levels to isolate" },
];

/* ------------------------------------------------------------------ */
/* Section poster: the no-WebGL fallback                               */
/* ------------------------------------------------------------------ */

const SEC = { W: 1000, H: 690, scale: 7, ox: 600, oy: 430 };
const sx = (z: number) => SEC.ox + z * SEC.scale;
const sy = (y: number) => SEC.oy - y * SEC.scale;
const levelById = Object.fromEntries(building.levels.map((l) => [l.id, l]));
const HZ = building.plate.depth / 2;

/** The slope along the building's centre line, from the valley (left, north) to the uphill crest. */
const groundPath = (() => {
  const pts: string[] = [];
  for (let z = -90; z <= 60; z += 1.5) pts.push(`${sx(z).toFixed(1)},${Math.min(SEC.H + 10, sy(groundAt(0, z))).toFixed(1)}`);
  return `M${pts.join(" L")} L${sx(60)},${SEC.H + 10} L${sx(-90)},${SEC.H + 10} Z`;
})();

/** Distant ridges across the valley, as faint silhouettes. */
const farRidges = [0, 1, 2].map((k) => {
  const base = 290 + k * 34;
  const pts: string[] = [];
  for (let x = 0; x <= 520; x += 20) pts.push(`${x},${(base - Math.abs(Math.sin(x * 0.011 + k * 1.7)) * (60 - k * 14) - Math.sin(x * 0.031 + k) * 8).toFixed(1)}`);
  return `M0,${SEC.H} L${pts.join(" L")} L520,${SEC.H} Z`;
});

function Slab({ z0, z1, y, t = 0.34 }: { z0: number; z1: number; y: number; t?: number }) {
  return <rect x={sx(z0)} y={sy(y)} width={(z1 - z0) * SEC.scale} height={t * SEC.scale} fill="#E8E2D6" fillOpacity={0.85} />;
}

function Glass({ z0, z1, y0, y1 }: { z0: number; z1: number; y0: number; y1: number }) {
  return <rect x={sx(z0)} y={sy(y1)} width={(z1 - z0) * SEC.scale} height={(y1 - y0) * SEC.scale} fill="#F4C98A" fillOpacity={0.16} stroke="#E8E2D6" strokeOpacity={0.4} strokeWidth={0.75} />;
}

/**
 * Indicative north–south section through the 2B + 5F hillside building, drawn from the
 * same level data as the 3D model and the shared schematic terrain.
 */
function ElevationPoster() {
  const b2 = levelById.B2;
  const b1 = levelById.B1;
  const f5 = levelById.F5;
  const residences = building.levels.filter((l) => l.use === "residential");
  const labelX = sx(HZ) + 34;
  return (
    <svg
      viewBox={`0 0 ${SEC.W} ${SEC.H}`}
      preserveAspectRatio="xMidYMid slice"
      className="block h-full w-full"
      role="img"
      aria-label="Indicative section of the Sukoon building stepped into the Narendra Nagar ridge: two basements (B2 parking and plant, B1 wellness club with a cantilevered hydrotherapy terrace over the valley), four residence floors with deep valley decks, and the Sky Villa floor with its mezzanine lofts"
    >
      <rect width={SEC.W} height={SEC.H} fill="#0D1B33" />
      {Array.from({ length: 21 }, (_, i) => (
        <line key={`v${i}`} x1={i * 50} y1={0} x2={i * 50} y2={SEC.H} stroke="#A88B5D" strokeOpacity={0.07} />
      ))}
      {Array.from({ length: 14 }, (_, i) => (
        <line key={`h${i}`} x1={0} y1={i * 50} x2={SEC.W} y2={i * 50} stroke="#A88B5D" strokeOpacity={0.07} />
      ))}
      {farRidges.map((d, i) => (
        <path key={i} d={d} fill="#E8E2D6" fillOpacity={0.035 + i * 0.02} />
      ))}

      {/* Ground: the ridge, cut through on the building's centre line */}
      <path d={groundPath} fill="#071224" stroke="#B3AE9F" strokeOpacity={0.55} />

      {/* B2: plinth sunk into the slope */}
      <rect x={sx(-HZ)} y={sy(b2.elevationM + b2.floorToFloorM)} width={2 * HZ * SEC.scale} height={(b2.floorToFloorM + 3) * SEC.scale} fill="#2B3A52" stroke="#E8E2D6" strokeOpacity={0.5} />
      {/* B1: spa and lobby behind glass, the hydrotherapy terrace cantilevered over the drop */}
      <rect x={sx(-HZ + 1.2)} y={sy(b1.elevationM + b1.floorToFloorM)} width={(2 * HZ - 1.2) * SEC.scale} height={b1.floorToFloorM * SEC.scale} fill="#16253F" />
      <rect x={sx(0.8)} y={sy(b1.elevationM + b1.floorToFloorM - 0.34)} width={(HZ - 0.8) * SEC.scale} height={(b1.floorToFloorM - 0.34) * SEC.scale} fill="#2B3A52" />
      <Glass z0={-HZ + 1.2} z1={-HZ + 10.6} y0={b1.elevationM} y1={b1.elevationM + b1.floorToFloorM - 0.38} />
      <Slab z0={-HZ - 8.6} z1={-HZ + 1.2} y={b1.elevationM} t={0.75} />
      <rect x={sx(-HZ - 8.45)} y={sy(b1.elevationM + 0.05)} width={5 * SEC.scale} height={0.45 * SEC.scale} fill="#5E8A94" fillOpacity={0.9} />

      {/* F1–F4: long slabs, deep decks toward the valley */}
      {residences.map((l) => {
        const deep = l.id === "F2" || l.id === "F4";
        return (
          <g key={l.id}>
            <Slab z0={deep ? -16.6 : -15.2} z1={HZ} y={l.elevationM} />
            <Glass z0={-11} z1={11.4} y0={l.elevationM} y1={l.elevationM + l.floorToFloorM - 0.38} />
            <line x1={sx(deep ? -16.6 : -15.2)} y1={sy(l.elevationM + 1.1)} x2={sx(-11)} y2={sy(l.elevationM + 1.1)} stroke="#E8E2D6" strokeOpacity={0.35} />
          </g>
        );
      })}

      {/* F5: Sky Villa main level, mezzanine loft inside the tall roof volume, deep roof */}
      <Slab z0={-HZ - 2.4} z1={HZ} y={f5.elevationM} />
      <Glass z0={-10} z1={-2.8} y0={f5.elevationM} y1={f5.elevationM + 6} />
      <Glass z0={-2.8} z1={1} y0={f5.elevationM} y1={f5.elevationM + 3.2} />
      <Slab z0={-4.2} z1={1} y={f5.elevationM + MEZZANINE_HEIGHT_M} t={0.3} />
      <Glass z0={-2.8} z1={1} y0={f5.elevationM + MEZZANINE_HEIGHT_M} y1={f5.elevationM + 6.6} />
      <Slab z0={-16.2} z1={1.6} y={f5.elevationM + MEZZANINE_HEIGHT_M + 3.62} t={0.42} />
      <line x1={sx(-HZ - 2.4)} y1={sy(f5.elevationM + 1.1)} x2={sx(-10)} y2={sy(f5.elevationM + 1.1)} stroke="#E8E2D6" strokeOpacity={0.35} />

      {/* Labels */}
      {building.levels.map((l) => (
        <g key={l.id}>
          <line x1={sx(HZ) + 6} y1={sy(l.elevationM)} x2={labelX - 6} y2={sy(l.elevationM)} stroke="#A88B5D" strokeOpacity={0.5} />
          <text x={labelX} y={sy(l.elevationM + l.floorToFloorM / 2) + 4} fill="#B3AE9F" fontSize={11} fontFamily="ui-monospace, monospace" letterSpacing={1.5}>
            {l.id} · {l.use === "basement" ? "PARKING · EV · PLANT" : l.use === "wellness" ? "WELLNESS & SPA CLUB" : l.use === "sky-villa" ? "SKY VILLAS + MEZZANINE" : "RESIDENCES"}
          </text>
        </g>
      ))}
      <text x={40} y={60} fill="#B3AE9F" fontSize={11} fontFamily="ui-monospace, monospace" letterSpacing={2}>
        ← NORTH · VALLEY · RIVER · RIDGE
      </text>
      <text x={40} y={SEC.H - 36} fill="#B3AE9F" fillOpacity={0.8} fontSize={10} fontFamily="ui-monospace, monospace" letterSpacing={2}>
        INDICATIVE SECTION · {building.configuration} · PENDING ARCHITECT&apos;S DRAWINGS
      </text>
    </svg>
  );
}

/**
 * Band 3 (#portal): the 360° portal on navy. A headline row, then the live massing model
 * at full width: HDRI-lit limestone, walnut and glass on the ridge, opening the 2B + 5F
 * stack, glowing a level from the strip or the hotspot bar, orbiting on drag, day or
 * dusk. The SVG section stays as the poster and the no-WebGL fallback.
 */
export function Portal() {
  return (
    <section id="portal" data-tone="navy" aria-labelledby="portal-title" className="relative overflow-hidden">
      <div className="mx-auto max-w-[1600px] px-5 py-28 md:px-10 md:py-36">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-6">
            <Reveal>
              <Eyebrow index="03" className="text-stone-muted">
                360° Tour
              </Eyebrow>
            </Reveal>
            <Reveal delay={80}>
              <h2 id="portal-title" className="mt-10 font-display text-[clamp(2.75rem,5.6vw,6rem)] font-light leading-[0.95] tracking-display">
                Step inside <span className="italic">the show villa.</span>
              </h2>
            </Reveal>
          </div>
          <div className="lg:col-span-5 lg:col-start-8">
            <Reveal delay={160}>
              <p className="max-w-md text-[15px] leading-relaxed text-alabaster/80">
                Orbit the building on its ridge by overcast daylight or at dusk, lift a single floor out of the {building.configuration} stack, then walk the Sky Villa room by room in full 360°.
              </p>
            </Reveal>
            <Reveal delay={220} className="mt-8 flex flex-wrap items-center gap-6">
              <Magnetic>
                <Link href={exploreHref()} className={cta.light} data-cursor="360">
                  Enter 360° Tour
                </Link>
              </Magnetic>
              <Link href={exploreHref({ view: "scene", scene: "living-pavilion" })} className={textLink}>
                Begin in the Living Pavilion <ArrowRight className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
              </Link>
            </Reveal>
          </div>
        </div>

        <Reveal delay={120} className="mt-14 md:mt-20">
          <PortalTeaser massing={massing} hotspots={hotspots} legend={legend} strip={strip} poster={<ElevationPoster />} />
        </Reveal>

        <div className="mt-12 grid gap-10 md:grid-cols-12 md:items-center">
          <Reveal className="md:col-span-6">
            <dl className="grid grid-cols-3">
              {facts.map((f) => (
                <div key={f.label} className="flex flex-col-reverse border-l border-hairline-dark pl-4 first:border-l-0 first:pl-0">
                  <dt className="spec mt-2 text-[10px] uppercase tracking-[0.18em] text-stone-muted">{f.label}</dt>
                  <dd className="font-display text-5xl font-light leading-none [font-variant-numeric:lining-nums_tabular-nums]">
                    <RollingStat value={f.value} duration={1200} />
                  </dd>
                </div>
              ))}
            </dl>
          </Reveal>
          <Reveal delay={120} className="md:col-span-6">
            <ul className="flex flex-wrap gap-2 md:justify-end" aria-label="Jump straight in">
              {pills.map((p) => (
                <li key={p.label}>
                  <Magnetic>
                    <Link
                      href={p.href}
                      data-cursor="360"
                      className="spec inline-flex items-center gap-2 border border-hairline-dark px-3 py-2.5 text-[10px] uppercase tracking-[0.18em] text-alabaster/85 transition-colors duration-500 hover:border-bronze hover:text-alabaster"
                    >
                      <span aria-hidden="true" className="size-1 bg-bronze" />
                      {p.label}
                    </Link>
                  </Magnetic>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
