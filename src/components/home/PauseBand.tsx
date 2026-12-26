import type { CSSProperties } from "react";
import { InView } from "@/components/motion/InView";
import { Magnetic } from "@/components/motion/Magnetic";
import { ParallaxPlate } from "@/components/motion/ParallaxPlate";
import { SplitTextReveal } from "@/components/motion/SplitTextReveal";
import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { project } from "@/data/project";
import { cx } from "@/lib/cx";
import { Eyebrow } from "./Eyebrow";
import { ListenToValley } from "./ListenToValley";

/** One tall hairline bracket of the pause device (a motion device, never a spelling). */
function Bracket({ side }: { side: "l" | "r" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 200"
      preserveAspectRatio="none"
      className={cx("pause-open h-[clamp(9rem,24vw,19rem)] w-[clamp(0.75rem,1.8vw,1.5rem)] shrink-0 overflow-visible text-bronze", side === "l" ? "pause-open-l" : "pause-open-r")}
    >
      <path d={side === "l" ? "M23 1 Q1 100 23 199" : "M1 1 Q23 100 1 199"} fill="none" stroke="currentColor" strokeWidth={1} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/**
 * Band 4 (#pause): a full-bleed still that settles its zoom (1.18 → 1.04) and drifts as
 * the band passes, while the pause brackets open outward from the centre and the deck's
 * third line rises word by word between them. "Listen to the valley" switches the ambient
 * soundscape (muted by default, shared with the header toggle).
 */
export function PauseBand() {
  return (
    <section id="pause" data-tone="navy" aria-label="A pause" className="relative isolate flex min-h-[86svh] items-center overflow-hidden">
      <div className="absolute inset-0 -z-10">
        <ParallaxPlate scale={[1.18, 1.04]} drift={[-4, 4]}>
          <ArchitecturalPlate slot="pause-courtyard" fill sizes="100vw" />
        </ParallaxPlate>
        <div aria-hidden="true" className="absolute inset-0 bg-navy-deep/45" />
        <div aria-hidden="true" className="absolute inset-0 bg-radial from-navy-deep/0 via-navy-deep/20 to-navy-deep/70" />
      </div>

      <InView className="pause-stage mx-auto w-full max-w-[1600px] px-5 py-32 md:px-10" style={{ "--pause-travel": "min(34vw, 26rem)" } as CSSProperties}>
        <div className="mx-auto flex max-w-6xl items-center justify-center gap-4 sm:gap-8 md:gap-14">
          <Bracket side="l" />
          <div className="min-w-0 max-w-4xl text-center">
            <Eyebrow index="04" className="rise-in justify-center text-alabaster/85">
              Pause
            </Eyebrow>
            <SplitTextReveal as="p" text={[project.lines.pause]} delay={420} stagger={55} className="mt-8 font-display text-headline font-light italic tracking-display text-alabaster" />
            <div className="rise-in mt-12" style={{ "--rise-delay": "1100ms" } as CSSProperties}>
              <Magnetic>
                <ListenToValley />
              </Magnetic>
            </div>
          </div>
          <Bracket side="r" />
        </div>
      </InView>
    </section>
  );
}
