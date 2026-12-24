import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Reclaim } from "@/components/brand/Wordmark";
import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { Reveal } from "@/components/shell/Reveal";
import { cta, textLink } from "@/components/ui/cta";
import { getTheme, standardConfig, themes, type ThemeId } from "@/data/customizer";
import { project } from "@/data/project";
import { encodeDesign } from "@/lib/design-code";
import { studioHref } from "@/lib/routes";
import { BeforeAfter } from "./BeforeAfter";
import { Eyebrow } from "./Eyebrow";

const themeHref = (id: ThemeId) => studioHref({ room: "living-pavilion", design: encodeDesign({ ...standardConfig, ...getTheme(id).layers, theme: id }) });

const before = getTheme("japandi-teak");
const after = getTheme("wabi-sabi-travertine");

/** Band 6: the Decor Studio teaser on travertine: one camera, two moods, a draggable divide. */
export function StudioShowcase() {
  return (
    <section aria-label="Decor Studio" className="bg-travertine text-ink">
      <div className="mx-auto grid max-w-[1600px] gap-16 px-5 py-28 md:px-10 md:py-40 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-4 lg:pt-6">
          <Reveal>
            <Eyebrow index="05" className="text-taupe-text">
              Decor Studio
            </Eyebrow>
          </Reveal>
          <Reveal delay={80} className="mt-10">
            <Reclaim lead={project.lines.studioInvite.lead} sub={project.lines.studioInvite.sub} className="text-[clamp(2.4rem,4.4vw,4rem)] text-ink" />
          </Reveal>
          <Reveal delay={160}>
            <p className="mt-10 max-w-md text-[15px] leading-relaxed text-ink-muted">
              Change the floor, walls, ceiling and furniture of the show residence in real time, watch the light move from morning to lamplight, and keep an indicative upgrade estimate as you go.
            </p>
          </Reveal>
          <Reveal delay={220}>
            <ul className="mt-10 border-t border-hairline" aria-label="Signature themes">
              {themes.map((t) => (
                <li key={t.id} className="border-b border-hairline">
                  <Link href={themeHref(t.id)} className="group flex items-center gap-4 py-4">
                    <span aria-hidden="true" className="flex shrink-0">
                      {t.swatches.map((c) => (
                        <span key={c} className="size-4 border border-ink/10" style={{ backgroundColor: c }} />
                      ))}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{t.name}</span>
                      <span className="block text-xs text-ink-muted">{t.mood}</span>
                    </span>
                    <ArrowRight className="size-3.5 -translate-x-1 opacity-0 transition-all duration-500 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:opacity-100" strokeWidth={1.25} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={280} className="mt-12 flex flex-wrap items-center gap-6">
            <Link href={studioHref({ room: "living-pavilion" })} className={cta.dark} data-cursor="enter">
              Open the Decor Studio
            </Link>
            <Link href="/residences" className={textLink}>
              See the residences
            </Link>
          </Reveal>
        </div>

        <Reveal delay={120} as="figure" className="lg:col-span-8">
          <BeforeAfter
            before={<ArchitecturalPlate slot="studio-before" fill sizes="(min-width: 1024px) 64vw, 100vw" />}
            after={<ArchitecturalPlate slot="studio-after" fill sizes="(min-width: 1024px) 64vw, 100vw" />}
            beforeLabel={`${before.name} Mood`}
            afterLabel={`${after.name} Mood`}
          />
          <figcaption className="spec mt-4 flex flex-wrap justify-between gap-4 text-[11px] text-taupe-text">
            <span>Representative interior · same camera, two graded moods</span>
            <span>Drag or use the arrow keys to compare</span>
          </figcaption>
        </Reveal>
      </div>
    </section>
  );
}
