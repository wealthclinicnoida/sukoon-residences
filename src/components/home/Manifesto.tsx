import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { Reveal } from "@/components/shell/Reveal";
import { textLink } from "@/components/ui/cta";
import { project } from "@/data/project";
import { getAsset } from "@/lib/assets";
import { Eyebrow } from "./Eyebrow";

const lines = project.lines.manifesto.split(/(?<=\.)\s+/);

/** Band 2: the manifesto on alabaster, with the indicative 2B + 5F ledger. */
export function Manifesto() {
  return (
    <section id="manifesto" aria-labelledby="manifesto-title" className="scroll-mt-20 bg-alabaster text-ink">
      <div className="mx-auto max-w-[1600px] px-5 py-28 md:px-10 md:py-40">
        <div className="grid gap-16 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-6 lg:pt-8">
            <Reveal>
              <Eyebrow index="02" className="text-taupe-text">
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
                {project.plainName} is a small community of homes stepped into the {project.locality} ridge above {project.city}, looking out across the valley and the river to the Himalayan ridge.
              </p>
              <p>
                Rooms are drawn around light, air and stillness. Lime, stone and timber are left to age; every home opens onto a deep valley deck, and the daylit lower level is given to the Wellness &amp; Spa Club, its hydrotherapy terrace cantilevered out toward the view.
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
              <span>Representative image</span>
              <span className="text-right">{getAsset("manifesto").alt}</span>
            </figcaption>
          </Reveal>
        </div>

        <Reveal className="mt-24 md:mt-32">
          <p className="spec mb-6 flex items-center gap-3 text-[11px] uppercase tracking-[0.22em] text-taupe-text">
            <span>Ledger</span>
            <span aria-hidden="true" className="h-px w-8 bg-current opacity-40" />
            <span>
              {project.configuration.value} · {project.configuration.detail} · Indicative
            </span>
          </p>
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
