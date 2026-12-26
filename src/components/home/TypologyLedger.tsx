import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { SplitTextReveal } from "@/components/motion/SplitTextReveal";
import { Reveal } from "@/components/shell/Reveal";
import { availabilityOf, inventoryNote, typologies, typologyLevelSpan, typologyPriceRange, typologyUnits } from "@/data/residences";
import { formatCrore } from "@/lib/format";
import { exploreHref, residencesHref, studioHref } from "@/lib/routes";
import { Eyebrow } from "./Eyebrow";
import { TypologyLedgerClient, type LedgerRow } from "./TypologyLedgerClient";

const rows: LedgerRow[] = typologies.map((t) => {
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

/** Band 5 (#residences): the residence ledger (F1–F5). Rows and plates render on the server; the sliding highlight, preview wipe and unit swap are client. */
export function TypologyLedger() {
  return (
    <section id="residences" aria-labelledby="ledger-title" className="bg-alabaster text-ink">
      <div className="mx-auto max-w-[1600px] px-5 py-28 md:px-10 md:py-40">
        <div className="flex flex-col gap-10 md:flex-row md:items-end md:justify-between">
          <div>
            <Reveal>
              <Eyebrow index="05" className="text-taupe-text">
                Residences
              </Eyebrow>
            </Reveal>
            <SplitTextReveal as="h2" id="ledger-title" text={["Four ways to live above the valley."]} delay={80} className="mt-10 max-w-2xl font-display text-headline font-light tracking-display" />
          </div>
          <Reveal delay={160}>
            <p className="max-w-sm text-[15px] leading-relaxed text-ink-muted">2, 3 and 4 BHK residences on F1–F4, and the Sky Villa Penthouses on F5. Every plan opens onto a deep deck over the valley, the forest or the ridge.</p>
          </Reveal>
        </div>

        <Reveal delay={120} className="mt-16 md:mt-24">
          <TypologyLedgerClient
            rows={rows}
            plates={typologies.map((t) => (
              <ArchitecturalPlate key={t.id} slot={t.previewPlate} fill sizes="(min-width: 1024px) 34vw, 0px" />
            ))}
          />
        </Reveal>
        <p className="mt-8 text-xs text-taupe-text">{inventoryNote.note} Prices are indicative starting points before floor and view premiums.</p>
      </div>
    </section>
  );
}
