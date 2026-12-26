import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CurtainImage } from "@/components/motion/CurtainImage";
import { DrawLine } from "@/components/motion/DrawLine";
import { RollingStat } from "@/components/motion/RollingStat";
import { SplitTextReveal } from "@/components/motion/SplitTextReveal";
import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { Reveal } from "@/components/shell/Reveal";
import { textLink } from "@/components/ui/cta";
import { project } from "@/data/project";
import { getAsset } from "@/lib/assets";
import { cx } from "@/lib/cx";
import { Eyebrow } from "./Eyebrow";

const isFigure = (v: string) => /\d/.test(v);

/**
 * Band 2: the manifesto on alabaster. The line rises word by word, the photograph opens
 * with a curtain wipe and drifts, and the indicative 2B + 5F ledger draws its own
 * hairlines while the figures count up. Links down to the 360° section model.
 */
export function Manifesto() {
  return (
    <section id="manifesto" aria-labelledby="manifesto-title" className="bg-alabaster text-ink">
      <div className="mx-auto max-w-[1600px] px-5 py-28 md:px-10 md:py-40">
        <div className="grid gap-16 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-6 lg:pt-8">
            <Reveal>
              <Eyebrow index="02" className="text-taupe-text">
                Manifesto
              </Eyebrow>
            </Reveal>
            <SplitTextReveal as="h2" id="manifesto-title" text={project.lines.manifesto} delay={120} stagger={70} className="mt-10 font-display text-headline font-light tracking-display" />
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

          <figure className="lg:col-span-5 lg:col-start-8">
            <CurtainImage className="aspect-[4/5]" parallax={7} delay={100}>
              <ArchitecturalPlate slot="manifesto" fill decorative sizes="(min-width: 1024px) 40vw, 100vw" />
            </CurtainImage>
            <figcaption className="spec mt-4 flex justify-between gap-6 text-[11px] text-taupe-text">
              <span>Representative image</span>
              <span className="text-right">{getAsset("manifesto").alt}</span>
            </figcaption>
          </figure>
        </div>

        <div className="mt-24 md:mt-32">
          <Reveal className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="spec flex items-center gap-3 text-[11px] uppercase tracking-[0.22em] text-taupe-text">
              <span>Ledger</span>
              <span aria-hidden="true" className="h-px w-8 bg-current opacity-40" />
              <span>
                {project.configuration.value} · {project.configuration.detail} · Indicative
              </span>
            </p>
            <a href="#portal" className={textLink}>
              Inspect the 2B + 5F section <ArrowRight className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
            </a>
          </Reveal>

          <div className="relative">
            <DrawLine className="text-hairline" />
            {/* Cell rules, drawn in sequence: row rules on phones, column rules from md. */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-px bottom-0 grid grid-cols-2 grid-rows-2 text-hairline md:grid-cols-4 md:grid-rows-1">
              {project.siteFigures.map((f, i) => (
                <div key={f.id} className="relative">
                  <DrawLine className="absolute inset-x-0 bottom-0 md:hidden" delay={200 + i * 120} />
                  {i > 0 && <DrawLine axis="y" className="absolute top-0 left-0 max-md:hidden" delay={200 + i * 140} />}
                </div>
              ))}
            </div>
            <dl className="grid grid-cols-2 pt-px md:grid-cols-4">
              {project.siteFigures.map((f) => (
                <div key={f.id} className="py-8 pr-6 md:pl-6 md:first:pl-0">
                  <dt className="spec text-[11px] uppercase tracking-[0.2em] text-taupe-text">{f.label}</dt>
                  <dd className="mt-4 flex items-baseline gap-2">
                    <span className={cx("font-display font-light", isFigure(f.value) ? "text-5xl md:text-6xl" : "text-[clamp(1.75rem,3.2vw,3.75rem)] leading-[1.15]")}>
                      <RollingStat value={f.value} />
                    </span>
                    <span className="spec text-xs text-ink-muted">{f.unit}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <p className="mt-6 text-xs text-taupe-text">{project.siteFiguresNote.note}</p>
        </div>
      </div>
    </section>
  );
}
