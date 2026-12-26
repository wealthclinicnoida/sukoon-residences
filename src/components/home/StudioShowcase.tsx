import Link from "next/link";
import { Reclaim } from "@/components/brand/Wordmark";
import { Magnetic } from "@/components/motion/Magnetic";
import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { Reveal } from "@/components/shell/Reveal";
import { cta, textLink } from "@/components/ui/cta";
import { getTheme, standardConfig, themes, type ThemeId } from "@/data/customizer";
import { project } from "@/data/project";
import { encodeDesign } from "@/lib/design-code";
import { studioHref } from "@/lib/routes";
import { Eyebrow } from "./Eyebrow";
import { StudioShowcaseStage, type ShowcaseTheme } from "./StudioShowcaseStage";

const themeHref = (id: ThemeId) => studioHref({ room: "living-pavilion", design: encodeDesign({ ...standardConfig, ...getTheme(id).layers, theme: id }) });

const before = getTheme("japandi-teak");
const after = getTheme("wabi-sabi-travertine");

const showcaseThemes: ShowcaseTheme[] = themes.map((t) => ({ id: t.id, name: t.name, mood: t.mood, swatches: t.swatches, href: themeHref(t.id) }));

/**
 * Band 6 (#studio): the Decor Studio teaser on travertine. One camera, two moods, a
 * spring-smoothed divide that sweeps once on first view; the four signature themes
 * preview their mood grade over it on hover or focus.
 */
export function StudioShowcase() {
  return (
    <section id="studio" aria-label="Decor Studio" className="bg-travertine text-ink">
      <StudioShowcaseStage
        intro={
          <>
            <Reveal>
              <Eyebrow index="06" className="text-taupe-text">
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
          </>
        }
        actions={
          <Reveal delay={280} className="mt-12 flex flex-wrap items-center gap-6">
            <Magnetic>
              <Link href={studioHref({ room: "living-pavilion" })} className={cta.dark} data-cursor="enter">
                Open the Decor Studio
              </Link>
            </Magnetic>
            <Link href="/residences" className={textLink}>
              See the residences
            </Link>
          </Reveal>
        }
        themes={showcaseThemes}
        before={<ArchitecturalPlate slot="studio-before" fill sizes="(min-width: 1024px) 64vw, 100vw" />}
        after={<ArchitecturalPlate slot="studio-after" fill sizes="(min-width: 1024px) 64vw, 100vw" />}
        beforeLabel={`${before.name} Mood`}
        afterLabel={`${after.name} Mood`}
      />
    </section>
  );
}
