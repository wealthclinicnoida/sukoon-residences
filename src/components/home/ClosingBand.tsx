import Link from "next/link";
import type { CSSProperties } from "react";
import { Reclaim } from "@/components/brand/Wordmark";
import { DriftingMist } from "@/components/motion/DriftingMist";
import { InView } from "@/components/motion/InView";
import { Magnetic } from "@/components/motion/Magnetic";
import { ParallaxPlate } from "@/components/motion/ParallaxPlate";
import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { Reveal } from "@/components/shell/Reveal";
import { cta } from "@/components/ui/cta";
import { project } from "@/data/project";
import { inquireHref } from "@/lib/routes";

/**
 * Band 9 (#visit): the twilight finale, a full viewport tall. The photograph drifts and
 * settles its zoom (1.14 → 1.0) as the band arrives, faint starlight twinkles over it and
 * mist banks drift along the valley; RECLA(I)M rises out of its mask, then "Your Life",
 * and three ways in follow with a quiet magnetic pull. No crest here: the gold crest
 * appears once, in the site footer.
 */
export function ClosingBand() {
  return (
    <section id="visit" data-tone="navy" aria-label="Request a private viewing" className="relative isolate flex min-h-svh items-center overflow-hidden">
      <div className="absolute inset-0 -z-10">
        <ParallaxPlate scale={[1.14, 1]} drift={[-6, 3]} settleAt={0.55}>
          <ArchitecturalPlate slot="closing" fill sizes="100vw" />
        </ParallaxPlate>
        <div aria-hidden="true" className="absolute inset-0 bg-navy-deep/55" />
        <div aria-hidden="true" className="absolute inset-0 bg-linear-to-b from-navy-deep via-navy-deep/25 to-navy-deep" />
        <DriftingMist className="absolute inset-0 h-full w-full" banks={9} opacity={0.11} stars={110} band={[0.58, 1]} seed={19} />
        {/* Settles the mist into the footer's navy so the band ends without a seam. */}
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-48 bg-linear-to-b from-navy-deep/0 to-navy-deep" />
      </div>
      <div className="mx-auto flex w-full max-w-[1600px] flex-col items-center px-5 py-32 text-center md:px-10 md:py-40">
        <Reveal>
          <p className="spec text-[11px] uppercase tracking-[0.28em] text-alabaster/75">{project.locationLine}</p>
        </Reveal>
        <InView className="split mt-12" style={{ "--split-delay": "160ms", "--split-stagger": "260ms" } as CSSProperties}>
          <Reclaim reveal lead={project.lines.tourInvite.lead} sub={project.lines.tourInvite.sub} className="text-[clamp(2.9rem,8vw,8rem)] text-alabaster" />
        </InView>
        <Reveal delay={200}>
          <p className="mx-auto mt-12 max-w-lg text-[15px] leading-relaxed text-alabaster/80">
            Visit the experience centre, walk the show villa with a concierge on a live video call, or receive the indicative price sheet.
          </p>
        </Reveal>
        <Reveal delay={280} className="mt-14 flex flex-wrap justify-center gap-3">
          <Magnetic>
            <Link href={inquireHref({ intent: "on-site" })} className={cta.light} data-cursor="enter">
              Book an on-site visit
            </Link>
          </Magnetic>
          <Magnetic>
            <Link href={inquireHref({ intent: "virtual" })} className={cta.ghostLight}>
              Virtual walkthrough
            </Link>
          </Magnetic>
          <Magnetic>
            <Link href={inquireHref({ intent: "price-sheet" })} className={cta.ghostLight}>
              Request the price sheet
            </Link>
          </Magnetic>
        </Reveal>
        <p className="spec mt-16 flex items-center gap-3 text-[11px] uppercase tracking-[0.18em] text-stone-muted">
          <span aria-hidden="true" className="h-px w-8 bg-bronze/60" />
          {project.rera.label}
          <span aria-hidden="true" className="h-px w-8 bg-bronze/60" />
        </p>
      </div>
    </section>
  );
}
