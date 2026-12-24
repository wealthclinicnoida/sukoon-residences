import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { Reveal } from "@/components/shell/Reveal";
import { project } from "@/data/project";
import type { AssetSlotId } from "@/lib/assets";
import { Eyebrow } from "./Eyebrow";
import { ViewAperture } from "./ViewAperture";

const HOURS: { slot: AssetSlotId; time: string; label: string; body: string }[] = [
  { slot: "view-dawn-mist", time: "05:45", label: "Dawn Mist", body: "Cloud fills the valley floor and the far ridges float above it." },
  { slot: "view-clear-ridge", time: "11:00", label: "Clear Ridge", body: "The haze lifts and the snow line sharpens along the horizon." },
  { slot: "view-golden-valley", time: "17:30", label: "Golden Valley", body: "Low sun rakes the slopes and the river below catches the light." },
  { slot: "view-blue-hour", time: "20:30", label: "Blue Hour", body: "The valley settles into blue as the first lamps come on." },
];

const PLACEHOLDER = "Representative photographs of Himalayan ranges and valleys, not taken from the site. Plot-verified views will replace them.";

/**
 * Band 1.5: the view. A scroll-opened aperture onto the panorama, then the same outlook at
 * four hours of the day. Sits between the hero and the manifesto.
 */
export function TheView() {
  return (
    <section id="the-view" data-tone="navy" aria-labelledby="view-title" className="relative bg-navy-deep text-alabaster">
      <ViewAperture
        title={
          <div className="mx-auto max-w-[1600px] px-5 pt-20 text-center md:px-10 md:pt-24">
            <p className="spec text-[11px] uppercase tracking-[0.28em] text-stone-muted">{project.locationLine}</p>
            <p aria-hidden="true" className="mt-4 font-display text-[clamp(2.25rem,5vw,4.5rem)] font-light italic tracking-display">
              The View
            </p>
          </div>
        }
        caption={
          <div className="mx-auto flex max-w-[1600px] flex-col gap-6 px-5 pb-12 md:flex-row md:items-end md:justify-between md:px-10 md:pb-16">
            <div>
              <Eyebrow index="01" className="text-alabaster/80">
                The View
              </Eyebrow>
              <h2 id="view-title" className="mt-6 max-w-[18ch] font-display text-headline font-light tracking-display">
                Valley, river and ridge, from every home.
              </h2>
            </div>
            <p className="max-w-sm text-[15px] leading-relaxed text-alabaster/85">{project.viewPromise}</p>
          </div>
        }
      >
        <ArchitecturalPlate slot="view-golden-valley" fill sizes="100vw" />
      </ViewAperture>

      <div className="mx-auto max-w-[1600px] px-5 py-24 md:px-10 md:py-32">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <Reveal>
            <h3 className="font-display text-[clamp(1.75rem,3vw,2.75rem)] font-light tracking-display">The View at Four Hours</h3>
          </Reveal>
          <Reveal delay={80}>
            <p className="max-w-sm text-xs leading-relaxed text-stone-muted">{PLACEHOLDER}</p>
          </Reveal>
        </div>
        <ol className="mt-12 grid gap-px border border-hairline-dark bg-hairline-dark sm:grid-cols-2 lg:grid-cols-4">
          {HOURS.map((h, i) => (
            <Reveal as="li" key={h.slot} delay={i * 90} className="bg-navy-deep">
              <figure>
                <div className="relative aspect-[4/5] overflow-hidden">
                  <ArchitecturalPlate slot={h.slot} fill sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw" className="transition-transform duration-[1600ms] ease-architectural hover:scale-[1.03]" />
                </div>
                <figcaption className="p-5 md:p-6">
                  <p className="spec flex items-center gap-3 text-sm text-alabaster">
                    <span aria-hidden="true" className="h-px w-4 bg-bronze" />
                    {h.time}
                  </p>
                  <p className="mt-3 font-display text-2xl font-light">{h.label}</p>
                  <p className="mt-2 text-xs leading-relaxed text-alabaster/75">{h.body}</p>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
