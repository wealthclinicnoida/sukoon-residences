import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { Reveal } from "@/components/shell/Reveal";
import { cta } from "@/components/ui/cta";
import { getLevel } from "@/data/residences";
import { dailyRhythm, wellnessNote, wellnessPillars, type WellnessPillar } from "@/data/wellness";
import { cx } from "@/lib/cx";
import { Eyebrow } from "./Eyebrow";

const where = (level: WellnessPillar["level"]) => (level === "grounds" ? "Grounds" : `${level} · ${getLevel(level).label}`);
const idx = (i: number) => String(i + 1).padStart(2, "0");

function PillarText({ pillar, index, large }: { pillar: WellnessPillar; index: number; large?: boolean }) {
  return (
    <>
      <div className="mt-6 flex items-baseline justify-between gap-4 border-b border-alabaster/15 pb-4">
        <h3 className={cx("flex items-baseline gap-4 font-display font-light", large ? "text-3xl md:text-4xl" : "text-2xl")}>
          <span className="spec text-[11px] text-stone-muted">{idx(index)}</span>
          {pillar.name}
        </h3>
        <span className="spec shrink-0 text-[10px] uppercase tracking-[0.18em] text-stone-muted">{where(pillar.level)}</span>
      </div>
      <p className={cx("mt-4 leading-relaxed text-alabaster/80", large ? "max-w-xl text-[15px]" : "text-sm")}>{pillar.summary}</p>
      <p className="spec mt-3 text-[11px] text-stone-muted">{pillar.spec}</p>
    </>
  );
}

/** A pillar photograph: 4:5, with the plate drifting slower than the page on the large ones. */
function PillarPlate({ pillar, sizes, drift }: { pillar: WellnessPillar; sizes: string; drift?: boolean }) {
  return (
    <div className="relative aspect-[4/5] overflow-hidden">
      <div className={cx("absolute inset-0", drift && "parallax-plate")}>
        <ArchitecturalPlate slot={pillar.plate} fill decorative sizes={sizes} />
      </div>
    </div>
  );
}

/**
 * Band 7: wellness on pine (the wellness cue colour), set as a magazine spread: a large
 * 4:5 lead pillar with a staggered pair beside it, then a pair and a feature mirrored
 * below, indexed 01–06; the daily rhythm runs underneath as a ribbon.
 */
export function WellnessBand() {
  const [lead, a, b, c, d, feature] = wellnessPillars;
  return (
    <section aria-labelledby="wellness-title" className="bg-pine text-alabaster [--focus-ring:var(--color-bronze)]">
      <div className="mx-auto max-w-[1600px] px-5 py-28 md:px-10 md:py-40">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <Reveal>
              <Eyebrow index="06" className="text-stone-muted">
                Wellness
              </Eyebrow>
            </Reveal>
            <Reveal delay={80}>
              <h2 id="wellness-title" className="mt-10 max-w-xl font-display text-headline font-light tracking-display">
                A whole level given to stillness.
              </h2>
            </Reveal>
          </div>
          <Reveal delay={160} className="lg:col-span-5 lg:col-start-8 lg:pt-24">
            <p className="max-w-md text-[15px] leading-relaxed text-alabaster/80">
              The daylit lower level (B1) holds the Wellness &amp; Spa Club: water, breath, food and movement arranged as a daily rhythm rather than a list of amenities, with resident practitioners and a hydrotherapy terrace cantilevered toward the valley.
            </p>
          </Reveal>
        </div>

        {/* Spread one: the lead pillar, and a staggered pair */}
        <div className="mt-20 grid gap-x-8 gap-y-14 lg:grid-cols-12">
          <Reveal as="article" className="lg:col-span-6">
            <PillarPlate pillar={lead} drift sizes="(min-width: 1024px) 46vw, 100vw" />
            <PillarText pillar={lead} index={0} large />
          </Reveal>
          <div className="grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:col-span-5 lg:col-start-8 lg:self-end">
            <Reveal as="article" delay={90}>
              <PillarPlate pillar={a} sizes="(min-width: 1024px) 19vw, (min-width: 640px) 45vw, 100vw" />
              <PillarText pillar={a} index={1} />
            </Reveal>
            <Reveal as="article" delay={180} className="sm:mt-24">
              <PillarPlate pillar={b} sizes="(min-width: 1024px) 19vw, (min-width: 640px) 45vw, 100vw" />
              <PillarText pillar={b} index={2} />
            </Reveal>
          </div>
        </div>

        {/* Spread two, mirrored: a pair, then the feature */}
        <div className="mt-24 grid gap-x-8 gap-y-14 lg:grid-cols-12">
          <div className="grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:col-span-5">
            <Reveal as="article" className="sm:mt-24">
              <PillarPlate pillar={c} sizes="(min-width: 1024px) 19vw, (min-width: 640px) 45vw, 100vw" />
              <PillarText pillar={c} index={3} />
            </Reveal>
            <Reveal as="article" delay={90}>
              <PillarPlate pillar={d} sizes="(min-width: 1024px) 19vw, (min-width: 640px) 45vw, 100vw" />
              <PillarText pillar={d} index={4} />
            </Reveal>
          </div>
          <Reveal as="article" delay={180} className="lg:col-span-6 lg:col-start-7">
            <PillarPlate pillar={feature} drift sizes="(min-width: 1024px) 46vw, 100vw" />
            <PillarText pillar={feature} index={5} large />
          </Reveal>
        </div>

        {/* The daily rhythm, as a ribbon */}
        <Reveal className="mt-28">
          <div className="flex items-baseline justify-between gap-6">
            <h3 className="spec text-[11px] uppercase tracking-[0.24em] text-stone-muted">Daily Rhythm · A day at Sukoon</h3>
            <span aria-hidden="true" className="spec hidden text-[11px] text-stone-muted sm:block">
              06:00 → 21:00
            </span>
          </div>
          <ol className="mt-6 grid snap-x snap-mandatory auto-cols-[78%] grid-flow-col overflow-x-auto border-y border-alabaster/15 sm:auto-cols-[45%] lg:auto-cols-fr lg:overflow-visible">
            {dailyRhythm.map((m) => (
              <li key={m.time} className="snap-start border-l border-alabaster/15 px-5 py-7 first:border-l-0 first:pl-0 lg:px-6">
                <span className="spec flex items-center gap-3 text-sm">
                  <span aria-hidden="true" className="h-px w-4 bg-bronze" />
                  {m.time}
                </span>
                <span className="mt-3 block font-display text-xl font-light">{m.title}</span>
                <span className="mt-2 block text-xs leading-relaxed text-alabaster/70">{m.detail}</span>
              </li>
            ))}
          </ol>
        </Reveal>

        <div className="mt-16 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <Link href="/wellness" className={cta.ghostLight}>
            The wellness programme <ArrowRight className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
          </Link>
          <p className="max-w-md text-xs text-stone-muted">{wellnessNote.note} Photography is representative, not the project.</p>
        </div>
      </div>
    </section>
  );
}
