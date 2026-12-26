import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Magnetic } from "@/components/motion/Magnetic";
import { SplitTextReveal } from "@/components/motion/SplitTextReveal";
import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { Reveal } from "@/components/shell/Reveal";
import { cta } from "@/components/ui/cta";
import { getLevel } from "@/data/residences";
import { dailyRhythm, wellnessNote, wellnessPillars, type WellnessPillar } from "@/data/wellness";
import { Eyebrow } from "./Eyebrow";
import { WellnessSpread, type SpreadPillar } from "./WellnessSpread";

const where = (level: WellnessPillar["level"]) => (level === "grounds" ? "Grounds" : `${level} · ${getLevel(level).label}`);

/** Lead and feature pillars run half the spread; the pairs a quarter each. */
const LARGE = "(min-width: 1024px) 46vw, 100vw";
const SMALL = "(min-width: 1024px) 19vw, (min-width: 640px) 45vw, 100vw";

const pillars: SpreadPillar[] = wellnessPillars.map((p, i) => ({
  id: p.id,
  name: p.name,
  summary: p.summary,
  spec: p.spec,
  where: where(p.level),
  plate: <ArchitecturalPlate slot={p.plate} fill decorative sizes={i === 0 || i === 5 ? LARGE : SMALL} />,
}));

/**
 * Band 7 (#wellness): wellness on pine (the wellness cue colour), set as a magazine
 * spread: a large 4:5 lead pillar with a staggered pair beside it, then a pair and a
 * feature mirrored below, indexed 01–06. The columns drift at two speeds, the pillars
 * open with curtain wipes, and the Daily Rhythm below lights the pillars each part of
 * the day uses.
 */
export function WellnessBand() {
  return (
    <section id="wellness" aria-labelledby="wellness-title" className="bg-pine text-alabaster [--focus-ring:var(--color-bronze)]">
      <div className="mx-auto max-w-[1600px] px-5 py-28 md:px-10 md:py-40">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <Reveal>
              <Eyebrow index="07" className="text-stone-muted">
                Wellness
              </Eyebrow>
            </Reveal>
            <SplitTextReveal as="h2" id="wellness-title" text={["A whole level given to stillness."]} delay={80} className="mt-10 max-w-xl font-display text-headline font-light tracking-display" />
          </div>
          <Reveal delay={160} className="lg:col-span-5 lg:col-start-8 lg:pt-24">
            <p className="max-w-md text-[15px] leading-relaxed text-alabaster/80">
              The daylit lower level (B1) holds the Wellness &amp; Spa Club: water, breath, food and movement arranged as a daily rhythm rather than a list of amenities, with resident practitioners and a hydrotherapy terrace cantilevered toward the valley.
            </p>
          </Reveal>
        </div>

        <WellnessSpread pillars={pillars} rhythm={dailyRhythm} />

        <div className="mt-16 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <Magnetic>
            <Link href="/wellness" className={cta.ghostLight}>
              The wellness programme <ArrowRight className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
            </Link>
          </Magnetic>
          <p className="max-w-md text-xs text-stone-muted">{wellnessNote.note} Photography is representative, not the project.</p>
        </div>
      </div>
    </section>
  );
}
