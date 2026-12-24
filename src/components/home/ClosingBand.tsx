import Image from "next/image";
import Link from "next/link";
import { Reclaim } from "@/components/brand/Wordmark";
import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { Reveal } from "@/components/shell/Reveal";
import { cta } from "@/components/ui/cta";
import { project } from "@/data/project";
import { logo } from "@/lib/assets";
import { inquireHref } from "@/lib/routes";

/** Band 9: the close. Gold crest on navy (the only place gold appears), the deck line, three ways in. */
export function ClosingBand() {
  return (
    <section data-tone="navy" aria-label="Request a private viewing" className="relative isolate overflow-hidden">
      <div className="absolute inset-0 -z-10">
        <ArchitecturalPlate slot="closing" fill sizes="100vw" />
        <div aria-hidden="true" className="absolute inset-0 bg-navy-deep/70" />
        <div aria-hidden="true" className="absolute inset-0 bg-linear-to-b from-navy-deep via-navy-deep/40 to-navy-deep" />
      </div>
      <div className="mx-auto flex max-w-[1600px] flex-col items-center px-5 py-32 text-center md:px-10 md:py-44">
        <Reveal>
          <Image src={logo.gold.src} width={logo.gold.width} height={logo.gold.height} alt={logo.gold.alt} sizes="208px" className="mx-auto h-auto w-40 md:w-52" />
        </Reveal>
        <Reveal delay={120} className="mt-16">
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
