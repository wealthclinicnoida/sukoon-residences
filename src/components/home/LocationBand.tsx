import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { SplitTextReveal } from "@/components/motion/SplitTextReveal";
import { Reveal } from "@/components/shell/Reveal";
import { textLink } from "@/components/ui/cta";
import { locationNote } from "@/data/location";
import { project } from "@/data/project";
import { CorridorMapPreview } from "./CorridorMapPreview";
import { Eyebrow } from "./Eyebrow";

/**
 * Band 8 (#location): setting and connectivity as a navy drafting atlas. A schematic map
 * with the site on the Narendra Nagar ridge (contour bands around it), north of and above
 * Tapovan, Rishikesh and the shimmering bend of the Ganga, drawn on entry and linked both
 * ways to the drive-time table. Not to scale; every distance and time is an indicative
 * estimate pending plot coordinates.
 */
export function LocationBand() {
  return (
    <section id="location" data-tone="navy" aria-labelledby="location-title" className="bg-navy-deep text-alabaster">
      <CorridorMapPreview
        tone="dark"
        intro={
          <>
            <Reveal>
              <Eyebrow index="08" className="text-stone-muted">
                Location
              </Eyebrow>
            </Reveal>
            <SplitTextReveal as="h2" id="location-title" text="Above the valley. Close to the river." delay={80} className="mt-10 font-display text-[clamp(2.6rem,4.6vw,5rem)] leading-[0.98] font-light tracking-display" />
            <Reveal delay={160}>
              <p className="mt-10 max-w-md text-[15px] leading-relaxed text-alabaster/80">
                {project.locality} sits on the ridge above {project.city}, in the Shivalik foothills of {project.district}. On a clear day the outlook runs down over the valley to the Ganga and the town below.
              </p>
            </Reveal>
          </>
        }
        outro={
          <>
            <p className="mt-6 text-xs text-stone-muted">{locationNote.note}</p>
            <Reveal delay={220} className="mt-10">
              <Link href="/location" className={textLink}>
                The setting in detail <ArrowRight className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
              </Link>
            </Reveal>
          </>
        }
      />
    </section>
  );
}
