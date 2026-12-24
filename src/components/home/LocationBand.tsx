import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Reveal } from "@/components/shell/Reveal";
import { textLink } from "@/components/ui/cta";
import { gangaPath, locationNodes, locationNote, ridgeLines, siteNode, type NodeCategory } from "@/data/location";
import { project } from "@/data/project";
import { formatDuration } from "@/lib/format";
import { Eyebrow } from "./Eyebrow";

const nearest = [...locationNodes].sort((a, b) => a.driveMinutes - b.driveMinutes).slice(0, 7);
const path = (pts: ReadonlyArray<{ x: number; y: number }>) => pts.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(" ");

const CATEGORY: Record<Exclude<NodeCategory, "site">, string> = {
  sacred: "Ghats",
  wellness: "Wellness",
  transit: "Transit",
  city: "City",
  care: "Care",
};

/**
 * Band 8: setting and connectivity. A schematic map with the site on the Narendra Nagar
 * ridge, north of and above Tapovan, Rishikesh and the bend of the Ganga. Not to scale;
 * every distance and time is an indicative estimate pending plot coordinates.
 */
export function LocationBand() {
  return (
    <section aria-labelledby="location-title" className="bg-alabaster text-ink">
      <div className="mx-auto grid max-w-[1600px] gap-16 px-5 py-28 md:px-10 md:py-40 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-5">
          <Reveal>
            <Eyebrow index="07" className="text-taupe-text">
              Location
            </Eyebrow>
          </Reveal>
          <Reveal delay={80}>
            <h2 id="location-title" className="mt-10 font-display text-headline font-light tracking-display">
              Above the valley. Close to the river.
            </h2>
          </Reveal>
          <Reveal delay={160}>
            <p className="mt-10 max-w-md text-[15px] leading-relaxed text-ink-muted">
              {project.locality} sits on the ridge above {project.city}, in the Shivalik foothills of {project.district}. On a clear day the outlook runs down over the valley to the Ganga and the town below.
            </p>
            <table className="mt-10 w-full border-t border-ink/80 text-left">
              <caption className="sr-only">Indicative drive times from Sukoon Residences, pending plot coordinates</caption>
              <thead className="sr-only">
                <tr>
                  <th scope="col">Destination</th>
                  <th scope="col">Type</th>
                  <th scope="col">Distance</th>
                  <th scope="col">Drive</th>
                </tr>
              </thead>
              <tbody>
                {nearest.map((n) => (
                  <tr key={n.id} className="border-b border-hairline">
                    <th scope="row" className="py-4 pr-4 text-sm font-normal">
                      {n.name}
                    </th>
                    <td className="spec hidden py-4 pr-4 text-[10px] uppercase tracking-[0.16em] text-taupe-text sm:table-cell">{n.category === "site" ? "" : CATEGORY[n.category]}</td>
                    <td className="spec py-4 pr-4 text-right text-xs text-ink-muted">≈ {n.distanceKm} km</td>
                    <td className="spec py-4 text-right text-sm">≈ {formatDuration(n.driveMinutes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-6 text-xs text-taupe-text">{locationNote.note}</p>
          </Reveal>
          <Reveal delay={220} className="mt-10">
            <Link href="/location" className={textLink}>
              The setting in detail <ArrowRight className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
            </Link>
          </Reveal>
        </div>

        <Reveal delay={120} as="figure" className="lg:col-span-7 lg:col-start-6">
          <div className="relative aspect-[10/7] border border-hairline bg-travertine/50">
            <svg viewBox="0 0 1000 700" className="absolute inset-0 h-full w-full" role="img" aria-label="Schematic map: Sukoon Residences on the Narendra Nagar ridge, north of and above Tapovan, Rishikesh and the bend of the Ganga, with Dehradun and Haridwar beyond. Not to scale.">
              {Array.from({ length: 9 }, (_, i) => (
                <line key={`g${i}`} x1={(i + 1) * 100} y1={0} x2={(i + 1) * 100} y2={700} stroke="#161513" strokeOpacity={0.05} />
              ))}
              {Array.from({ length: 6 }, (_, i) => (
                <line key={`h${i}`} x1={0} y1={(i + 1) * 100} x2={1000} y2={(i + 1) * 100} stroke="#161513" strokeOpacity={0.05} />
              ))}
              {ridgeLines.map((r, i) => (
                <path key={i} d={path(r)} fill="none" stroke="#807A64" strokeOpacity={0.45} strokeDasharray="2 6" />
              ))}
              <path d={path(gangaPath)} fill="none" stroke="#2F3E35" strokeOpacity={0.18} strokeWidth={18} strokeLinejoin="round" strokeLinecap="round" />
              <path d={path(gangaPath)} fill="none" stroke="#2F3E35" strokeOpacity={0.7} strokeWidth={1.5} strokeLinejoin="round" />
              <text x={880} y={118} fill="#2F3E35" fontSize={13} fontStyle="italic" fontFamily="var(--font-cormorant), Georgia, serif" transform="rotate(-24 880 118)">
                Ganga
              </text>

              {/* Radar rings around the site: round marks are reserved for radar and beacons. */}
              {[40, 90, 150].map((r) => (
                <circle key={r} cx={siteNode.map.x} cy={siteNode.map.y} r={r} fill="none" stroke="#A88B5D" strokeOpacity={0.45} />
              ))}

              {locationNodes.map((n) => (
                <g key={n.id}>
                  <rect x={n.map.x - 3.5} y={n.map.y - 3.5} width={7} height={7} fill="#F4F1EA" stroke="#161513" strokeWidth={1} />
                  <text x={n.map.x + 10} y={n.map.y + 4} fill="#3D3A33" fontSize={12} fontFamily="ui-monospace, monospace">
                    {n.name}
                  </text>
                </g>
              ))}
              <text x={150} y={92} fill="#807A64" fontSize={12} fontStyle="italic" fontFamily="var(--font-cormorant), Georgia, serif">
                Narendra Nagar ridge
              </text>
              {/* The view: a fan from the ridge down over the valley and the river */}
              <path d={`M${siteNode.map.x} ${siteNode.map.y} L${siteNode.map.x - 150} ${siteNode.map.y + 330} L${siteNode.map.x + 230} ${siteNode.map.y + 300} Z`} fill="#A88B5D" fillOpacity={0.07} stroke="#A88B5D" strokeOpacity={0.3} strokeDasharray="3 5" />
              <circle cx={siteNode.map.x} cy={siteNode.map.y} r={6} fill="#A88B5D" />
              <text x={siteNode.map.x + 14} y={siteNode.map.y - 10} fill="#161513" fontSize={13} letterSpacing={3} fontFamily="var(--font-montserrat), sans-serif">
                SUKOON
              </text>
              <text x={siteNode.map.x + 14} y={siteNode.map.y + 8} fill="#3D3A33" fontSize={11} fontFamily="ui-monospace, monospace">
                Narendra Nagar
              </text>
            </svg>
          </div>
          <figcaption className="spec mt-4 flex justify-between gap-6 text-[11px] text-taupe-text">
            <span>Schematic · Indicative estimates pending plot coordinates</span>
            <span>Not to scale</span>
          </figcaption>
        </Reveal>
      </div>
    </section>
  );
}
