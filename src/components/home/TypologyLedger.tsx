import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { SplitTextReveal } from "@/components/motion/SplitTextReveal";
import { Reveal } from "@/components/shell/Reveal";
import { availabilityOf, inventoryNote, typologies, typologyLevelSpan, typologyPriceRange, typologyUnits } from "@/data/residences";
import { formatCrore } from "@/lib/format";
import { exploreHref, residencesHref, studioHref } from "@/lib/routes";
import { Eyebrow } from "./Eyebrow";
import { ResidencesGallery, ResidencesSummary, type GalleryRow } from "./ResidencesGallery";

const rows: GalleryRow[] = typologies.map((t) => {
  const [lo] = typologyPriceRange(t.id);
  const avail = availabilityOf(typologyUnits(t.id));
  return {
    id: t.id,
    name: t.name,
    bhkLabel: t.bhkLabel,
    tagline: t.tagline,
    carpetSqft: t.carpetSqft,
    deckSqft: t.deckSqft,
    levels: typologyLevelSpan(t.id),
    priceFrom: formatCrore(lo),
    available: avail.available,
    total: avail.total,
    href: residencesHref({ filter: t.filter }),
    tourHref: exploreHref({ view: "scene", scene: t.tourEntry }),
    studioHref: studioHref({ room: t.studioRoom }),
  };
});

/**
 * Band 5 (#residences), the dark showcase: a pinned horizontal gallery of the four
 * residences (native snap scroll on smaller screens and under reduced motion), then a
 * compact hairline summary. Cards, plates and copy render on the server; the slide,
 * counter and unit switch are client.
 */
export function TypologyLedger() {
  return (
    <section id="residences" data-tone="navy" aria-labelledby="ledger-title" className="bg-navy-deep text-alabaster">
      <ResidencesGallery
        rows={rows}
        heading={
          <>
            <Eyebrow index="05" className="text-stone-muted">
              Residences
            </Eyebrow>
            <SplitTextReveal as="h2" id="ledger-title" text={["Four ways to live above the valley."]} delay={80} className="mt-8 font-display text-[clamp(2.25rem,3.8vw,4.25rem)] leading-[1] font-light tracking-display" />
          </>
        }
        plates={typologies.map((t) => (
          <ArchitecturalPlate key={t.id} slot={t.previewPlate} fill sizes="(min-width: 1024px) 76vw, 90vw" />
        ))}
      />

      <div className="mx-auto max-w-[1600px] px-5 pt-20 pb-28 md:px-10 md:pt-24 md:pb-36">
        <div className="grid gap-10 lg:grid-cols-12">
          <Reveal className="lg:col-span-4">
            <p className="max-w-sm text-[15px] leading-relaxed text-alabaster/80">2, 3 and 4 BHK residences on F1–F4, and the Sky Villa Penthouses on F5. Every plan opens onto a deep deck over the valley, the forest or the ridge.</p>
          </Reveal>
          <Reveal delay={120} className="lg:col-span-8">
            <ResidencesSummary rows={rows} />
          </Reveal>
        </div>
        <p className="mt-8 text-xs text-stone-muted lg:ml-[calc(33.333%+0.833rem)]">
          {inventoryNote.note} Prices are indicative starting points before floor and view premiums. Representative interior photography, not the project.
        </p>
      </div>
    </section>
  );
}
