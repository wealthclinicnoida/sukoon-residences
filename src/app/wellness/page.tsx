import { ArrowRight, ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Eyebrow } from "@/components/home/Eyebrow";
import { CurtainImage } from "@/components/motion/CurtainImage";
import { DrawLine } from "@/components/motion/DrawLine";
import { Magnetic } from "@/components/motion/Magnetic";
import { SplitTextReveal } from "@/components/motion/SplitTextReveal";
import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { Reveal } from "@/components/shell/Reveal";
import { cta } from "@/components/ui/cta";
import { ClubSection } from "@/components/wellness/ClubSection";
import { RhythmTimeline, type RhythmPillar } from "@/components/wellness/RhythmTimeline";
import { project } from "@/data/project";
import { getLevel } from "@/data/residences";
import { dailyRhythm, principles, wellnessNote, wellnessPillars, type WellnessPillar } from "@/data/wellness";
import { exploreHref, inquireHref } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Wellness",
  description: "The daylit B1 Wellness & Spa Club at Sukoon Residences, Narendra Nagar: a hydrotherapy terrace cantilevered toward the valley, yoga, breathwork, Ayurveda, forest dining and an orchard trail on the terraced grounds.",
  // Noindex until the client's amenity schedule replaces the indicative specs (ASSET_REPLACEMENT_GUIDE.md).
  robots: { index: false, follow: true },
};

const where = (level: WellnessPillar["level"]) => (level === "grounds" ? "Grounds" : `${level} · Wellness Club`);
const idx = (i: number) => String(i + 1).padStart(2, "0");
const b1 = getLevel("B1");
const terrace = wellnessPillars.find((p) => p.id === "hydrotherapy")!;
const WORDS = ["None", "One", "Two", "Three", "Four", "Five", "Six"];
const word = (n: number) => WORDS[n] ?? String(n);
const groundsCount = wellnessPillars.filter((p) => p.level === "grounds").length;
const inClub = word(wellnessPillars.length - groundsCount);
const inGrounds = word(groundsCount).toLowerCase();

const rhythmPillars: RhythmPillar[] = wellnessPillars.map((p) => ({
  id: p.id,
  name: p.name,
  where: where(p.level),
  spec: p.spec,
  thumb: <ArchitecturalPlate slot={p.plate} fill decorative sizes="56px" />,
}));

/**
 * /wellness: pine and alabaster. "The joy of doing nothing and feeling everything",
 * anchored on the daylit B1 Wellness & Spa Club, its hydrotherapy terrace cantilevered
 * toward the valley and the terraced grounds below; then the six pillars, the Daily
 * Rhythm as an interactive timeline, and the four principles. Fully prerendered.
 */
export default function WellnessPage() {
  const clubFacts: [string, string][] = [
    ["Level", `${b1.id} · ${b1.label}`],
    ["Holds", b1.summary],
    ["Terrace", `Hydrotherapy infinity terrace · ${terrace.spec}`],
    ["Grounds", "Terraced slope: forest dining pavilion and orchard trail"],
  ];

  return (
    <>
      <section aria-labelledby="wellness-title" className="bg-pine text-alabaster [--focus-ring:var(--color-bronze)]">
        <div className="mx-auto grid max-w-[1600px] gap-14 px-5 pt-36 pb-24 md:px-10 md:pt-44 md:pb-32 lg:grid-cols-12 lg:gap-10">
          <div className="flex flex-col lg:col-span-6">
            <Reveal>
              <Eyebrow index="01" className="text-stone-muted">
                Wellness
              </Eyebrow>
            </Reveal>
            <SplitTextReveal as="h1" id="wellness-title" text={["The joy of doing nothing", "and feeling everything."]} delay={80} className="mt-10 font-display text-[clamp(2.75rem,6.4vw,6.5rem)] leading-[0.95] font-light tracking-display" />
            <Reveal delay={220}>
              <p className="mt-10 max-w-lg text-[15px] leading-relaxed text-alabaster/80">
                Sukoon gives a whole level to stillness. Below the residences, the daylit Wellness &amp; Spa Club opens toward the valley, its hydrotherapy terrace cantilevered out over terraced grounds where an orchard trail and a forest dining pavilion carry the day outdoors.
              </p>
            </Reveal>
            <Reveal delay={300} className="mt-auto pt-14">
              <dl className="grid grid-cols-3 border-t border-alabaster/20">
                {[
                  ["Club", "B1 · daylit"],
                  ["Pillars", String(wellnessPillars.length)],
                  ["Rhythm", `${dailyRhythm[0].time} – ${dailyRhythm[dailyRhythm.length - 1].time}`],
                ].map(([k, v]) => (
                  <div key={k} className="border-r border-alabaster/20 py-4 pr-4 last:border-r-0 [&:not(:first-child)]:pl-4">
                    <dt className="spec text-[10px] uppercase tracking-[0.2em] text-stone-muted">{k}</dt>
                    <dd className="spec mt-2 text-sm">{v}</dd>
                  </div>
                ))}
              </dl>
            </Reveal>
          </div>
          <div className="lg:col-span-5 lg:col-start-8">
            <CurtainImage className="aspect-[4/5]" parallax={6}>
              <ArchitecturalPlate slot="pillar-hydrotherapy" fill priority sizes="(min-width: 1024px) 40vw, 100vw" />
            </CurtainImage>
            <p className="spec mt-4 text-[11px] text-stone-muted">Hydrotherapy infinity terrace · representative photography</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="club-title" className="bg-travertine text-ink">
        <div className="mx-auto grid max-w-[1600px] gap-14 px-5 py-24 md:px-10 md:py-32 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-4">
            <Reveal>
              <Eyebrow index="02" className="text-taupe-text">
                The Club at B1
              </Eyebrow>
            </Reveal>
            <SplitTextReveal as="h2" id="club-title" text="Set into the slope, open to the valley." delay={80} className="mt-8 font-display text-[clamp(2rem,3.6vw,3.5rem)] leading-[1.02] font-light tracking-display" />
            <Reveal delay={160}>
              <p className="mt-8 text-[15px] leading-relaxed text-ink-muted">
                The building steps down the hillside, so its lower level is buried on the uphill side and open on the valley side. That face of B1 takes the daylight and the view; the hydrotherapy terrace reaches out from it, with the warm pool&rsquo;s edge held over the terraced grounds.
              </p>
            </Reveal>
            <Reveal delay={220}>
              <dl className="mt-10 border-t border-ink/80">
                {clubFacts.map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[6.5rem_1fr] gap-4 border-b border-hairline py-3.5">
                    <dt className="spec text-[10px] uppercase tracking-[0.2em] text-taupe-text">{k}</dt>
                    <dd className="text-[13.5px] leading-relaxed">{v}</dd>
                  </div>
                ))}
              </dl>
            </Reveal>
          </div>
          <Reveal delay={120} className="lg:col-span-7 lg:col-start-6 lg:pt-6">
            <ClubSection />
          </Reveal>
        </div>
      </section>

      <section aria-labelledby="pillars-title" className="bg-alabaster text-ink">
        <div className="mx-auto max-w-[1600px] px-5 py-24 md:px-10 md:py-32">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <Reveal>
                <Eyebrow index="03" className="text-taupe-text">
                  Six Pillars
                </Eyebrow>
              </Reveal>
              <SplitTextReveal as="h2" id="pillars-title" text="Water, breath, food, movement." delay={80} className="mt-8 font-display text-headline font-light tracking-display" />
            </div>
            <Reveal delay={160} className="lg:col-span-4 lg:col-start-9">
              <p className="text-[15px] leading-relaxed text-ink-muted">
                {inClub} in the Club at B1 and {inGrounds} in the grounds, with resident practitioners and a programme that follows the day rather than a timetable.
              </p>
            </Reveal>
          </div>
          <ul className="mt-16 grid gap-x-8 gap-y-16 sm:grid-cols-2 lg:grid-cols-3">
            {wellnessPillars.map((p, i) => (
              <li key={p.id} id={`pillar-${p.id}`}>
                <article aria-labelledby={`pillar-title-${p.id}`}>
                  <CurtainImage className="aspect-[4/5]" delay={(i % 3) * 120}>
                    <ArchitecturalPlate slot={p.plate} fill sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw" />
                  </CurtainImage>
                  <div className="mt-5 flex items-baseline justify-between gap-4 border-b border-hairline pb-3">
                    <span className="spec text-[10px] uppercase tracking-[0.2em] text-taupe-text">{idx(i)}</span>
                    <span className="spec text-[10px] uppercase tracking-[0.2em]">{where(p.level)}</span>
                  </div>
                  <h3 id={`pillar-title-${p.id}`} className="mt-5 font-display text-[1.9rem] leading-tight font-light">
                    {p.name}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-ink-muted">{p.summary}</p>
                  <p className="spec mt-5 text-xs text-ink">{p.spec}</p>
                </article>
              </li>
            ))}
          </ul>
          <p className="mt-14 max-w-2xl text-xs text-taupe-text">{wellnessNote.note} Photography is representative, not the project.</p>
        </div>
      </section>

      <section aria-labelledby="rhythm-title" className="bg-pine text-alabaster [--focus-ring:var(--color-bronze)]">
        <div className="mx-auto max-w-[1600px] px-5 py-24 md:px-10 md:py-32">
          <div className="mb-16 grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-6">
              <Reveal>
                <Eyebrow index="04" className="text-stone-muted">
                  Daily Rhythm
                </Eyebrow>
              </Reveal>
              <SplitTextReveal as="h2" id="rhythm-title" text="A day that keeps its own time." delay={80} className="mt-8 font-display text-headline font-light tracking-display" />
            </div>
            <Reveal delay={160} className="lg:col-span-5 lg:col-start-8">
              <p className="text-[15px] leading-relaxed text-alabaster/75">Choose a moment to see how the day moves through the Club and the grounds, from breath at first light to candlelit rest.</p>
            </Reveal>
          </div>
          <RhythmTimeline stops={dailyRhythm} pillars={rhythmPillars} />
        </div>
      </section>

      <section aria-labelledby="principles-title" className="bg-alabaster text-ink">
        <div className="mx-auto max-w-[1600px] px-5 py-24 md:px-10 md:py-32">
          <Reveal>
            <Eyebrow index="05" className="text-taupe-text">
              Principles
            </Eyebrow>
          </Reveal>
          <SplitTextReveal as="h2" id="principles-title" text="Built the way it asks you to live." delay={80} className="mt-8 max-w-3xl font-display text-headline font-light tracking-display" />
          <DrawLine className="mt-14 h-px w-full text-ink/80" />
          <ol className="grid sm:grid-cols-2 lg:grid-cols-4">
            {principles.map((p, i) => (
              <Reveal as="li" key={p.id} delay={i * 90} className="border-b border-hairline py-8 sm:pr-8 lg:border-b-0 lg:border-r lg:pl-8 lg:first:pl-0 lg:last:border-r-0">
                <span className="spec text-[10px] uppercase tracking-[0.2em] text-taupe-text">{idx(i)}</span>
                <h3 className="mt-6 font-display text-[1.75rem] leading-tight font-light">{p.title}</h3>
                <p className="mt-4 text-sm leading-relaxed text-ink-muted">{p.body}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="wellness-visit-title" className="bg-travertine text-ink">
        <div className="mx-auto grid max-w-[1600px] gap-10 px-5 py-24 md:px-10 md:py-28 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <h2 id="wellness-visit-title" className="font-display text-[clamp(2rem,3.6vw,3.5rem)] leading-[1.02] font-light tracking-display">
              Come and feel it from the terrace.
            </h2>
            <p className="mt-6 max-w-lg text-[15px] leading-relaxed text-ink-muted">See the Club level in the 3D model, or come to {project.locality} and feel the valley from the terrace.</p>
          </div>
          <div className="flex flex-wrap gap-3 lg:col-span-5 lg:justify-end">
            <Magnetic>
              <Link href={inquireHref({ intent: "on-site" })} className={cta.dark} data-cursor="enter">
                Arrange an on-site visit <ArrowRight className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
              </Link>
            </Magnetic>
            <Link href={exploreHref({ view: "level", level: "B1" })} className={cta.ghostDark}>
              B1 in 3D <ArrowUpRight className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
            </Link>
          </div>
          <p className="max-w-3xl text-xs leading-relaxed text-taupe-text lg:col-span-12">
            {wellnessNote.note} Photography is representative placeholder imagery, not the project. The section drawing is schematic.
          </p>
        </div>
      </section>
    </>
  );
}
