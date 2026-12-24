import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { Reveal } from "@/components/shell/Reveal";
import { cta } from "@/components/ui/cta";
import { getLevel } from "@/data/residences";
import { dailyRhythm, wellnessNote, wellnessPillars } from "@/data/wellness";
import { Eyebrow } from "./Eyebrow";

const where = (level: (typeof wellnessPillars)[number]["level"]) => (level === "grounds" ? "Grounds" : getLevel(level).label);

/** Band 7: wellness on a pine ground (the wellness cue colour), six pillars and the daily rhythm. */
export function WellnessBand() {
  return (
    <section aria-labelledby="wellness-title" className="bg-pine text-alabaster [--focus-ring:var(--color-bronze)]">
      <div className="mx-auto max-w-[1600px] px-5 py-28 md:px-10 md:py-40">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <Reveal>
              <Eyebrow index="05" className="text-stone-muted">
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
            <p className="max-w-md text-[15px] leading-relaxed text-alabaster/80">Water, breath, food and movement, arranged as a daily rhythm rather than a list of amenities, with resident practitioners on the wellness deck.</p>
          </Reveal>
        </div>

        <ul className="mt-20 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
          {wellnessPillars.map((p, i) => (
            <Reveal as="li" key={p.id} delay={(i % 3) * 90}>
              <ArchitecturalPlate slot={p.plate} decorative sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw" />
              <div className="mt-6 flex items-baseline justify-between gap-4 border-b border-alabaster/15 pb-4">
                <h3 className="font-display text-2xl font-light">{p.name}</h3>
                <span className="spec shrink-0 text-[10px] uppercase tracking-[0.18em] text-stone-muted">{where(p.level)}</span>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-alabaster/80">{p.summary}</p>
              <p className="spec mt-3 text-[11px] text-stone-muted">{p.spec}</p>
            </Reveal>
          ))}
        </ul>

        <Reveal className="mt-24 border-t border-alabaster/15 pt-10">
          <h3 className="spec text-[11px] uppercase tracking-[0.24em] text-stone-muted">A day at Sukoon</h3>
          <ol className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
            {dailyRhythm.map((m) => (
              <li key={m.time}>
                <span className="spec flex items-center gap-3 text-sm">
                  <span aria-hidden="true" className="h-px w-4 bg-bronze" />
                  {m.time}
                </span>
                <span className="mt-2 block font-display text-xl font-light">{m.title}</span>
                <span className="mt-2 block text-xs leading-relaxed text-alabaster/70">{m.detail}</span>
              </li>
            ))}
          </ol>
        </Reveal>

        <div className="mt-16 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <Link href="/wellness" className={cta.ghostLight}>
            The wellness programme <ArrowRight className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
          </Link>
          <p className="max-w-md text-xs text-stone-muted">{wellnessNote.note}</p>
        </div>
      </div>
    </section>
  );
}
