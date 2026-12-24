import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Reveal } from "@/components/shell/Reveal";
import { cta, textLink } from "@/components/ui/cta";
import { building } from "@/data/residences";
import { exteriorHotspots, exteriorMoods, tourScenes, type HotspotAction } from "@/data/tours";
import { exploreHref } from "@/lib/routes";
import { Eyebrow } from "./Eyebrow";
import type { MassingData, PortalHotspot } from "./PortalMassing";
import { PortalTeaser } from "./PortalTeaser";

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
};

const hotspots: PortalHotspot[] = exteriorHotspots.map((h) => ({ id: h.id, index: h.index, label: h.label, position: h.position, href: actionHref(h.action) }));
const legend = exteriorHotspots.map((h) => ({ ...h, href: actionHref(h.action) }));

const facts = [
  { value: String(tourScenes.length).padStart(2, "0"), label: "Rooms in 360°" },
  { value: String(exteriorMoods.length).padStart(2, "0"), label: "Lighting moods" },
  { value: String(building.levels.length).padStart(2, "0"), label: "Levels to isolate" },
];

/** Front elevation drawn from the same level data as the 3D model: the no-WebGL fallback. */
function ElevationPoster() {
  const W = 1000;
  const H = 690;
  const scale = 11;
  const ground = 560;
  const cx = W / 2;
  const plate = building.plate.width * scale;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className="block h-full w-full" role="img" aria-label="Elevation of the Sukoon building: arrival courtyard, wellness level, five residential levels and the two-level sky villa">
      <rect width={W} height={H} fill="#0D1B33" />
      {Array.from({ length: 21 }, (_, i) => (
        <line key={`v${i}`} x1={i * 50} y1={0} x2={i * 50} y2={H} stroke="#A88B5D" strokeOpacity={0.08} />
      ))}
      {Array.from({ length: 14 }, (_, i) => (
        <line key={`h${i}`} x1={0} y1={i * 50} x2={W} y2={i * 50} stroke="#A88B5D" strokeOpacity={0.08} />
      ))}
      <line x1={0} y1={ground} x2={W} y2={ground} stroke="#B3AE9F" strokeOpacity={0.5} />
      {building.levels.map((l) => {
        const w = l.use === "courtyard" ? plate * 1.18 : l.use === "wellness" ? plate * 0.92 : l.use === "sky-villa" ? plate * 0.78 : plate;
        const y = ground - (l.elevationM + l.floorToFloorM) * scale;
        const h = l.floorToFloorM * scale;
        return (
          <g key={l.id}>
            <rect x={cx - w / 2} y={y} width={w} height={h} fill={l.use === "courtyard" ? "#2B3A52" : "#16253F"} stroke="#E8E2D6" strokeOpacity={0.55} />
            {l.use !== "courtyard" && <rect x={cx - w / 2 + 10} y={y + 6} width={w - 20} height={h - 9} fill="#F4C98A" fillOpacity={0.1} />}
            <text x={cx + plate * 0.62} y={y + h / 2 + 4} fill="#B3AE9F" fontSize={11} fontFamily="ui-monospace, monospace" letterSpacing={1.5}>
              {l.id} · {l.label.toUpperCase()}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Band 3: the 360° portal teaser on navy. */
export function Portal() {
  return (
    <section data-tone="navy" aria-labelledby="portal-title" className="relative overflow-hidden">
      <div className="mx-auto grid max-w-[1600px] gap-16 px-5 py-28 md:px-10 md:py-40 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-4">
          <Reveal>
            <Eyebrow index="02" className="text-stone-muted">
              360° Tour
            </Eyebrow>
          </Reveal>
          <Reveal delay={80}>
            <h2 id="portal-title" className="mt-10 font-display text-headline font-light tracking-display">
              Step inside the show villa.
            </h2>
          </Reveal>
          <Reveal delay={160}>
            <p className="mt-8 max-w-md text-[15px] leading-relaxed text-alabaster/80">
              Orbit the building at dawn or by lamplight, lift a single floor out of the stack, then walk the Sky Villa room by room in full 360°.
            </p>
          </Reveal>
          <Reveal delay={220}>
            <dl className="mt-12 grid grid-cols-3 border-t border-hairline-dark">
              {facts.map((f) => (
                <div key={f.label} className="flex flex-col-reverse border-l border-hairline-dark py-6 pl-4 first:border-l-0 first:pl-0">
                  <dt className="spec mt-2 text-[10px] uppercase tracking-[0.18em] text-stone-muted">{f.label}</dt>
                  <dd className="font-display text-4xl font-light">{f.value}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
          <Reveal delay={280} className="mt-12 flex flex-wrap items-center gap-6">
            <Link href={exploreHref()} className={cta.light} data-cursor="360">
              Enter 360° Tour
            </Link>
            <Link href={exploreHref({ view: "scene", scene: "living-pavilion" })} className={textLink}>
              Begin in the Living Pavilion <ArrowRight className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
            </Link>
          </Reveal>
        </div>

        <Reveal delay={120} className="lg:col-span-8">
          <PortalTeaser massing={massing} hotspots={hotspots} poster={<ElevationPoster />} />
          <ol className="mt-6 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3" aria-label="Tour hotspots">
            {legend.map((h) => (
              <li key={h.id} className="border-b border-hairline-dark">
                <Link href={h.href} className="group flex items-baseline gap-4 py-3.5" data-cursor="360">
                  <span className="spec text-[11px] text-bronze">{String(h.index).padStart(2, "0")}</span>
                  <span className="min-w-0">
                    <span className="block text-sm transition-colors group-hover:text-bronze">{h.label}</span>
                    <span className="mt-0.5 block truncate text-xs text-stone-muted">{h.caption}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </Reveal>
      </div>
    </section>
  );
}
