import Link from "next/link";
import { Reclaim } from "@/components/brand/Wordmark";
import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { Reveal } from "@/components/shell/Reveal";
import { cta } from "@/components/ui/cta";
import { project } from "@/data/project";
import { inquireHref } from "@/lib/routes";

/**
 * Band 9: the close. A twilight photograph under a navy scrim, the deck line and three
 * ways in. No crest here: the gold crest appears once, in the site footer.
 */
export function ClosingBand() {
  return (
    <section data-tone="navy" aria-label="Request a private viewing" className="relative isolate overflow-hidden">
      <div className="absolute inset-0 -z-10">
        <div className="parallax-plate absolute inset-0">
          <ArchitecturalPlate slot="closing" fill sizes="100vw" />
        </div>
        <div aria-hidden="true" className="absolute inset-0 bg-navy-deep/60" />
        <div aria-hidden="true" className="absolute inset-0 bg-linear-to-b from-navy-deep via-navy-deep/30 to-navy-deep" />
      </div>
      <div className="mx-auto flex max-w-[1600px] flex-col items-center px-5 py-32 text-center md:px-10 md:py-44">
        <Reveal>
          <p className="spec text-[11px] uppercase tracking-[0.28em] text-alabaster/75">{project.locationLine}</p>
        </Reveal>
        <Reveal delay={120} className="mt-12">
          <Reclaim lead={project.lines.tourInvite.lead} sub={project.lines.tourInvite.sub} className="text-[clamp(2.6rem,6vw,5.5rem)] text-alabaster" />
        </Reveal>
        <Reveal delay={200}>
          <p className="mx-auto mt-12 max-w-lg text-[15px] leading-relaxed text-alabaster/80">
            Visit the experience centre, walk the show villa with a concierge on a live video call, or receive the indicative price sheet.
          </p>
        </Reveal>
        <Reveal delay={280} className="mt-12 flex flex-wrap justify-center gap-3">
          <Link href={inquireHref({ intent: "on-site" })} className={cta.light} data-cursor="enter">
            Book an on-site visit
          </Link>
          <Link href={inquireHref({ intent: "virtual" })} className={cta.ghostLight}>
            Virtual walkthrough
          </Link>
          <Link href={inquireHref({ intent: "price-sheet" })} className={cta.ghostLight}>
            Request the price sheet
          </Link>
        </Reveal>
        <p className="spec mt-16 text-[11px] uppercase tracking-[0.18em] text-stone-muted">{project.rera.label}</p>
      </div>
    </section>
  );
}
