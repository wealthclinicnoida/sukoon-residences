import { ArrowRight, ArrowUpRight, Info } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CorridorMapPreview } from "@/components/home/CorridorMapPreview";
import { Eyebrow } from "@/components/home/Eyebrow";
import { ValleySection } from "@/components/location/ValleySection";
import { CurtainImage } from "@/components/motion/CurtainImage";
import { Magnetic } from "@/components/motion/Magnetic";
import { SplitTextReveal } from "@/components/motion/SplitTextReveal";
import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { Reveal } from "@/components/shell/Reveal";
import { cta, textLink } from "@/components/ui/cta";
import { locationNodes, locationNote, siteNode } from "@/data/location";
import { project } from "@/data/project";
import { formatDuration } from "@/lib/format";
import { exploreHref, inquireHref } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Location",
  description: "Sukoon Residences on the Narendra Nagar ridge above Rishikesh, in the Shivalik foothills of Tehri Garhwal: the valley, river and ridge outlook, and indicative drive times to the ghats, Tapovan, AIIMS and Jolly Grant.",
  // Noindex until plot coordinates and real distances replace the estimates (ASSET_REPLACEMENT_GUIDE.md).
  robots: { index: false, follow: true },
};

/** Range of indicative drive times to the ghats, Kunjapuri and Tapovan, for the lead. */
const nearby = locationNodes.filter((n) => n.category === "sacred" || n.category === "wellness").map((n) => n.driveMinutes);
const nearbyRange = `≈ ${formatDuration(Math.min(...nearby))} – ${formatDuration(Math.max(...nearby))}`;
const aspect = project.siteFigures.find((f) => f.id === "aspect");

/**
 * /location: the Narendra Nagar setting. A full-width interactive schematic map (the
 * home band's corridor explorer in its "full" variant: every destination, category
 * chips, the bronze connector and a synced ledger of indicative drive times), then the
 * setting itself: district, foothills, the town-average elevation (labelled as such)
 * and a schematic section of the valley, river and ridge outlook. No weather figures
 * and no plot coordinates are given: neither is confirmed.
 */
export default function LocationPage() {
  const setting: [string, string, string?][] = [
    ["District", `${project.district} · ${project.region}`],
    ["Terrain", "Shivalik foothills, on the ridge above the Ganga valley"],
    ["Elevation", `${project.elevation.value} ${project.elevation.unit}`, project.elevation.qualifier],
    ["Outlook", aspect ? `${aspect.value}: ${aspect.unit}` : "Valley · river · ridge"],
    ["Site", "Schematic position on the ridge", siteNode.note],
  ];

  return (
    <>
      <section aria-labelledby="location-title" className="bg-alabaster text-ink">
        <div className="mx-auto grid max-w-[1600px] gap-14 px-5 pt-36 pb-16 md:px-10 md:pt-44 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-7">
            <Reveal>
              <Eyebrow index="01" className="text-taupe-text">
                Location
              </Eyebrow>
            </Reveal>
            <SplitTextReveal as="h1" id="location-title" text={["On the ridge", `above ${project.city}.`]} delay={80} className="mt-10 font-display text-display font-light tracking-display" />
          </div>
          <div className="lg:col-span-4 lg:col-start-9 lg:self-end">
            <Reveal delay={180}>
              <p className="text-[15px] leading-relaxed text-ink-muted">
                {project.locality} sits in the Shivalik foothills of {project.district}, on the ridge above {project.city} and the bend of the Ganga. The ghats, the Kunjapuri sunrise ridge and the Tapovan wellness belt are each an indicative {nearbyRange} away by road.
              </p>
            </Reveal>
            <Reveal delay={240}>
              <p role="note" className="mt-8 flex gap-3 border border-bronze/60 bg-travertine/60 px-4 py-3.5 text-[13px] leading-relaxed">
                <Info className="mt-0.5 size-4 shrink-0 text-bronze-deep" strokeWidth={1.25} aria-hidden="true" />
                <span>{locationNote.note}</span>
              </p>
            </Reveal>
          </div>
        </div>
        <div className="mx-auto max-w-[1600px] px-5 md:px-10">
          <CurtainImage className="aspect-[16/9] md:aspect-[21/9]" parallax={6}>
            <ArchitecturalPlate slot="view-dawn-mist" fill priority sizes="(min-width: 1600px) 1520px, 100vw" />
          </CurtainImage>
          <p className="spec mt-4 text-[11px] text-taupe-text">Ridges in dawn mist · representative photography; plot-verified views pending the site survey</p>
        </div>
      </section>

      <section id="map" aria-labelledby="map-title" className="bg-alabaster text-ink">
        <CorridorMapPreview
          variant="full"
          intro={
            <>
              <Reveal>
                <Eyebrow index="02" className="text-taupe-text">
                  Connectivity
                </Eyebrow>
              </Reveal>
              <SplitTextReveal as="h2" id="map-title" text="Indicative drive times." delay={80} className="mt-10 font-display text-headline font-light tracking-display" />
              <Reveal delay={160}>
                <p className="mt-8 max-w-md text-[15px] leading-relaxed text-ink-muted">Choose a type, then a destination in the list or on the map: a bronze line draws from the site to it with an approximate road distance and drive time.</p>
              </Reveal>
            </>
          }
          outro={
            <p className="mt-6 border-l border-bronze pl-3 text-xs leading-relaxed text-taupe-text">
              {locationNote.note} Times assume typical road traffic and are not guaranteed.
            </p>
          }
        />
      </section>

      <section data-tone="navy" aria-labelledby="setting-title" className="bg-navy-deep text-alabaster">
        <div className="mx-auto grid max-w-[1600px] gap-14 px-5 py-24 md:px-10 md:py-32 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-5">
            <Reveal>
              <Eyebrow index="03" className="text-stone-muted">
                The Setting
              </Eyebrow>
            </Reveal>
            <SplitTextReveal as="h2" id="setting-title" text="Valley, river, ridge." delay={80} className="mt-10 font-display text-headline font-light tracking-display" />
            <Reveal delay={160}>
              <p className="mt-8 max-w-md text-[15px] leading-relaxed text-alabaster/75">
                From the ridge, the land falls away to the Ganga and {project.city}, and the outlook runs on across the valley to the ridge lines beyond. The plot&rsquo;s own elevation and exact sight lines await the site survey.
              </p>
            </Reveal>
            <Reveal delay={220}>
              <dl className="mt-10 border-t border-alabaster/30">
                {setting.map(([k, v, note]) => (
                  <div key={k} className="grid grid-cols-[6.5rem_1fr] gap-4 border-b border-hairline-dark py-4">
                    <dt className="spec text-[10px] uppercase tracking-[0.2em] text-stone-muted">{k}</dt>
                    <dd>
                      <span className="spec text-[13px]">{v}</span>
                      {note && <span className="mt-1 block text-[11.5px] leading-relaxed text-stone-muted">{note}</span>}
                    </dd>
                  </div>
                ))}
              </dl>
            </Reveal>
          </div>
          <Reveal delay={120} className="lg:col-span-6 lg:col-start-7 lg:self-center">
            <ValleySection />
          </Reveal>
        </div>
      </section>

      <section aria-labelledby="location-visit-title" className="bg-travertine text-ink">
        <div className="mx-auto grid max-w-[1600px] gap-10 px-5 py-24 md:px-10 md:py-28 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <h2 id="location-visit-title" className="font-display text-[clamp(2rem,3.6vw,3.5rem)] leading-[1.02] font-light tracking-display">
              The view is best seen in person.
            </h2>
            <p className="mt-6 max-w-lg text-[15px] leading-relaxed text-ink-muted">Arrange a visit to {project.locality} with the concierge, or a guided virtual walkthrough of the show residence.</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-8 gap-y-4 lg:col-span-5 lg:justify-end">
            <Magnetic>
              <Link href={inquireHref({ intent: "on-site" })} className={cta.dark} data-cursor="enter">
                Arrange an on-site visit <ArrowRight className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
              </Link>
            </Magnetic>
            <Link href={exploreHref()} className={textLink}>
              The building in 3D <ArrowUpRight className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
            </Link>
          </div>
          <p className="max-w-3xl text-xs leading-relaxed text-taupe-text lg:col-span-12">{project.disclaimer}</p>
        </div>
      </section>
    </>
  );
}
