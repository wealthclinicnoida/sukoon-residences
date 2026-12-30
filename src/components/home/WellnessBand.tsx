import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Magnetic } from "@/components/motion/Magnetic";
import { SplitTextReveal } from "@/components/motion/SplitTextReveal";
import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { Reveal } from "@/components/shell/Reveal";
import { cta } from "@/components/ui/cta";
import { getLevel } from "@/data/residences";
import { dailyRhythm, wellnessNote, wellnessPillars, type WellnessPillar } from "@/data/wellness";
import { Eyebrow } from "./Eyebrow";
import { WellnessSpread, type SpreadPillar } from "./WellnessSpread";

/** B1 is the daylit Wellness & Spa Club; the grounds pillars sit outside the building. */
const where = (level: WellnessPillar["level"]) => (level === "grounds" ? "Grounds" : level === "B1" ? "B1 · Daylit Wellness Club" : `${level} · ${getLevel(level).label}`);

const SIZES = ["100vw", "(min-width: 1024px) 34vw, (min-width: 640px) 46vw, 100vw", "(min-width: 1024px) 26vw, (min-width: 640px) 46vw, 100vw", "(min-width: 1024px) 26vw, (min-width: 640px) 46vw, 100vw", "(min-width: 1024px) 42vw, (min-width: 640px) 46vw, 100vw", "(min-width: 1024px) 34vw, (min-width: 640px) 46vw, 100vw"];

const pillars: SpreadPillar[] = wellnessPillars.map((p, i) => ({
  id: p.id,
  name: p.name,
  summary: p.summary,
  spec: p.spec,
  where: where(p.level),
  plate: <ArchitecturalPlate slot={p.plate} fill decorative sizes={SIZES[i] ?? SIZES[1]} objectPosition={i === 0 ? "50% 32%" : undefined} />,
}));

/**
 * Band 7 (#wellness): a lookbook on pine. The Hydrotherapy Infinity Terrace opens edge to
 * edge; the other five pillars follow as an airy asymmetric spread drifting at different
 * speeds; the Daily Rhythm is a sun-path arc that lights the pillars each moment uses.
 */
export function WellnessBand() {
  return (
    <section id="wellness" data-tone="navy" aria-labelledby="wellness-title" className="bg-pine text-alabaster" style={{ "--surface": "var(--color-pine)" } as CSSProperties}>
      <div className="pt-28 pb-28 md:pt-36 md:pb-36">
        <div className="mx-auto grid max-w-[1600px] gap-10 px-5 md:px-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <Reveal>
              <Eyebrow index="07" className="text-stone-muted">
                Wellness
              </Eyebrow>
            </Reveal>
            <SplitTextReveal as="h2" id="wellness-title" text={["A whole level given to stillness."]} delay={80} className="mt-10 max-w-3xl font-display text-[clamp(2.75rem,5.4vw,5.75rem)] leading-[0.98] font-light tracking-display" />
          </div>
          <Reveal delay={160} className="lg:col-span-4 lg:col-start-9">
            <p className="max-w-md text-[15px] leading-relaxed text-alabaster/80">
              The daylit lower level (B1) holds the Wellness &amp; Spa Club: water, breath, food and movement arranged as a daily rhythm rather than a list of amenities, with resident practitioners and a hydrotherapy terrace cantilevered toward the valley.
            </p>
          </Reveal>
        </div>

        <WellnessSpread pillars={pillars} rhythm={dailyRhythm} />

        <div className="mx-auto mt-20 flex max-w-[1600px] flex-col gap-6 px-5 md:flex-row md:items-center md:justify-between md:px-10">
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
