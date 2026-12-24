import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { Reveal } from "@/components/shell/Reveal";
import { textLink } from "@/components/ui/cta";
import { project } from "@/data/project";
import { getAsset } from "@/lib/assets";
import { Eyebrow } from "./Eyebrow";

const lines = project.lines.manifesto.split(/(?<=\.)\s+/);

/** Band 2: the manifesto on alabaster, with the indicative site ledger. */
export function Manifesto() {
  return (
    <section id="manifesto" aria-labelledby="manifesto-title" className="scroll-mt-20 bg-alabaster text-ink">
      <div className="mx-auto max-w-[1600px] px-5 py-28 md:px-10 md:py-40">
        <div className="grid gap-16 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-6 lg:pt-8">
            <Reveal>
              <Eyebrow index="01" className="text-taupe-text">
                Manifesto
              </Eyebrow>
            </Reveal>
            <Reveal delay={80}>
              <h2 id="manifesto-title" className="mt-10 font-display text-headline font-light tracking-display">
                {lines.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
              </h2>
            </Reveal>
            <Reveal delay={160} className="mt-10 max-w-lg space-y-5 text-[15px] leading-relaxed text-ink-muted">
              <p>
                {project.plainName} is a small community of homes set into a forested foothill near {project.city}, where the Ganga leaves the mountains for the plains.
              </p>
              <p>
                Rooms are drawn around light, air and stillness. Lime, stone and timber are left to age; every room looks to a tree, the river or the ridge, and a full wellness level sits between the arrival courtyard and the residences.
              </p>
            </Reveal>
            <Reveal delay={240} className="mt-10">
              <Link href="/residences" className={textLink}>
                Explore the residences <ArrowRight className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
              </Link>
            </Reveal>
          </div>

          <Reveal as="figure" delay={120} className="lg:col-span-5 lg:col-start-8">
            <ArchitecturalPlate slot="manifesto" decorative sizes="(min-width: 1024px) 40vw, 100vw" />
            <figcaption className="spec mt-4 flex justify-between gap-6 text-[11px] text-taupe-text">
              <span>Plate 01</span>
              <span className="text-right">{getAsset("manifesto").alt}</span>
            </figcaption>
          </Reveal>
        </div>

        <Reveal className="mt-24 md:mt-32">
          <dl className="grid grid-cols-2 border-t border-hairline md:grid-cols-4">
            {project.siteFigures.map((f) => (
              <div key={f.id} className="border-b border-hairline py-8 pr-6 md:border-b-0 md:border-l md:pl-6 md:first:border-l-0 md:first:pl-0">
                <dt className="spec text-[11px] uppercase tracking-[0.2em] text-taupe-text">{f.label}</dt>
                <dd className="mt-4 flex items-baseline gap-2">
                  <span className="font-display text-5xl font-light md:text-6xl">{f.value}</span>
                  <span className="spec text-xs text-ink-muted">{f.unit}</span>
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-xs text-taupe-text">{project.siteFiguresNote.note}</p>
        </Reveal>
      </div>
    </section>
  );
}
