import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Eyebrow } from "@/components/home/Eyebrow";
import { SplitTextReveal } from "@/components/motion/SplitTextReveal";
import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { CompareTray } from "@/components/residences/CompareTray";
import { DraftingBay } from "@/components/residences/DraftingBay";
import { FilterBar } from "@/components/residences/FilterBar";
import { ResidencesAddress } from "@/components/residences/ResidencesAddress";
import { TypologyShowcase } from "@/components/residences/TypologyShowcase";
import { UnitLedger } from "@/components/residences/UnitLedger";
import { Reveal } from "@/components/shell/Reveal";
import type { TypologyId } from "@/data/ids";
import { project } from "@/data/project";
import { availabilityOf, building, inventoryNote, inventorySummary, typologies, typologyLevelSpan, units } from "@/data/residences";

export const metadata: Metadata = {
  title: "Residences",
  description: "Forest Suites, Riverfront Sanctuaries and Ridge Residences on F1–F4, and the Sky Villa Penthouses on F5, at Sukoon, Narendra Nagar, Rishikesh: plans, areas and indicative availability.",
  // Noindex until the client's plans, price sheet and RERA number replace the demo inventory (ASSET_REPLACEMENT_GUIDE.md).
  robots: { index: false, follow: true },
};

const plates = Object.fromEntries(
  typologies.map((t) => [t.id, <ArchitecturalPlate key={t.id} slot={t.previewPlate} fill sizes="(min-width: 1280px) 22vw, (min-width: 768px) 45vw, 100vw" />]),
) as Record<TypologyId, ReactNode>;

const stock = availabilityOf(units);

/**
 * /residences: the four typologies, the navy drafting bay (key plan + dimensioned plans
 * with room hand-offs), the residence ledger and the side-by-side comparison.
 *
 * Everything here is prerendered in its default state. Only ResidencesAddress reads the
 * address (useSearchParams), inside its own <Suspense>, and applies ?type / ?level /
 * ?status / ?unit on the client; changes are written back with history.replaceState.
 */
export default function ResidencesPage() {
  const stats = [
    { value: String(inventorySummary.homes), label: "Homes", detail: `${inventorySummary.residences} residences · ${inventorySummary.penthouses} penthouses` },
    { value: String(typologies.length), label: "Typologies", detail: "2 BHK to Sky Villa" },
    { value: "F1–F5", label: "Residential floors", detail: `${building.configuration} · B1, B2 non-residential` },
    { value: String(stock.available), label: "Available", detail: "Indicative demo inventory" },
  ];

  return (
    <>
      <Suspense fallback={null}>
        <ResidencesAddress />
      </Suspense>

      <section aria-labelledby="residences-title" className="bg-alabaster text-ink">
        <div className="mx-auto grid max-w-[1600px] gap-14 px-5 pt-36 pb-20 md:px-10 md:pt-44 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-7">
            <Reveal>
              <Eyebrow index="01" className="text-taupe-text">
                Residences
              </Eyebrow>
            </Reveal>
            <SplitTextReveal as="h1" id="residences-title" text={["Four ways to live", "above the valley."]} delay={80} className="mt-10 font-display text-display font-light tracking-display" />
            <Reveal delay={200}>
              <p className="mt-10 max-w-xl text-[15px] leading-relaxed text-ink-muted">
                {inventorySummary.homes} homes in {project.locality}: Forest Suites, Riverfront Sanctuaries and Ridge Residences on {typologyLevelSpan("riverfront-sanctuary")}, and {inventorySummary.penthouses} Sky Villa penthouses on {typologyLevelSpan("sky-villa")}, each with a mezzanine loft. Every home opens to the valley, the forest or the ridge through a deep deck.
              </p>
            </Reveal>
          </div>
          <Reveal delay={260} className="lg:col-span-4 lg:col-start-9 lg:self-end">
            <dl className="grid grid-cols-2 border-t border-ink/80">
              {stats.map((s) => (
                <div key={s.label} className="border-b border-hairline py-5 odd:pr-4 even:border-l even:pl-5">
                  <dt className="spec text-[10px] uppercase tracking-[0.2em] text-taupe-text">{s.label}</dt>
                  <dd className="mt-3 font-display text-[2.6rem] leading-none font-light">{s.value}</dd>
                  <dd className="spec mt-2 text-[10.5px] text-taupe-text">{s.detail}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>
      </section>

      <section id="typologies" aria-labelledby="typologies-title" className="bg-alabaster text-ink">
        <div className="mx-auto max-w-[1600px] px-5 pb-24 md:px-10 md:pb-32">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
            <div>
              <Eyebrow index="02" className="text-taupe-text">
                Typologies
              </Eyebrow>
              <h2 id="typologies-title" className="mt-6 font-display text-[clamp(1.9rem,3vw,2.75rem)] leading-tight font-light">
                Choose by size, floor or availability.
              </h2>
            </div>
          </div>
          <FilterBar />
          <TypologyShowcase plates={plates} />
        </div>
      </section>

      <DraftingBay />
      <UnitLedger />

      <section aria-label="Notes" className="bg-alabaster text-ink">
        <div className="mx-auto max-w-[1600px] px-5 pb-24 md:px-10">
          <div className="grid gap-6 border-t border-hairline pt-8 text-xs leading-relaxed text-taupe-text md:grid-cols-2">
            <p>{inventoryNote.note} Prices are indicative and the client&rsquo;s official price sheet governs. Photography is representative, not the project.</p>
            <p>
              {project.rera.label}. {project.disclaimer}
            </p>
          </div>
        </div>
      </section>

      <CompareTray />
    </>
  );
}
