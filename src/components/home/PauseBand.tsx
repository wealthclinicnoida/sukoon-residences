import { PauseBrackets } from "@/components/brand/PauseBrackets";
import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { Reveal } from "@/components/shell/Reveal";
import { project } from "@/data/project";

/**
 * Band 4: the pause. A full-bleed still that drifts slower than the page (CSS
 * scroll-driven animation, no JS), and the deck's third line set between the
 * opening brackets of the pause device.
 */
export function PauseBand() {
  return (
    <section data-tone="navy" aria-label="A pause" className="relative isolate flex min-h-[78svh] items-center overflow-hidden">
      <div className="absolute inset-0 -z-10">
        <div className="parallax-plate absolute inset-0">
          <ArchitecturalPlate slot="pause-courtyard" fill sizes="100vw" />
        </div>
        <div aria-hidden="true" className="absolute inset-0 bg-navy-deep/45" />
        <div aria-hidden="true" className="absolute inset-0 bg-radial from-navy-deep/0 via-navy-deep/20 to-navy-deep/70" />
      </div>
      <Reveal className="mx-auto w-full max-w-[1600px] px-5 py-32 text-center md:px-10">
        <PauseBrackets className="text-bronze" gap="0">
          <span className="spec text-[11px] uppercase tracking-[0.3em] text-alabaster/85">Pause</span>
        </PauseBrackets>
        <p className="mx-auto mt-10 max-w-4xl font-display text-headline font-light italic tracking-display text-alabaster">{project.lines.pause}</p>
      </Reveal>
    </section>
  );
}
