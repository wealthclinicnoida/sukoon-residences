import { SplitTextReveal } from "@/components/motion/SplitTextReveal";
import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { Reveal } from "@/components/shell/Reveal";
import { project } from "@/data/project";
import { getAsset, LICENCE_URL, type AssetSlotId } from "@/lib/assets";
import { kelvinToHex } from "@/lib/color";
import { Eyebrow } from "./Eyebrow";
import { ValleyLightStage, type ValleyHour } from "./ValleyLightStage";
import { ViewAperture } from "./ViewAperture";

/**
 * The four hours of the view. Kelvin figures are indicative colour temperatures of natural
 * light at those times (a mood cue), not measurements taken on the site.
 */
const HOURS: { slot: AssetSlotId; time: string; label: string; body: string; kelvin: number }[] = [
  { slot: "view-dawn-mist", time: "05:45", label: "Dawn Mist", body: "Cloud fills the valley floor and the far ridges float above it.", kelvin: 4800 },
  { slot: "view-clear-ridge", time: "11:00", label: "Clear Ridge", body: "The haze lifts and the snow line sharpens along the horizon.", kelvin: 6000 },
  { slot: "view-golden-valley", time: "17:30", label: "Golden Valley", body: "Low sun rakes the slopes and the river below catches the light.", kelvin: 3200 },
  { slot: "view-blue-hour", time: "20:30", label: "Blue Hour", body: "The valley settles into blue as the first lamps come on.", kelvin: 9500 },
];

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

const hours: ValleyHour[] = HOURS.map((h) => {
  const credit = getAsset(h.slot).credit;
  return {
    id: h.slot,
    time: h.time,
    minutes: minutes(h.time),
    label: h.label,
    body: h.body,
    kelvin: h.kelvin,
    swatch: kelvinToHex(h.kelvin),
    credit: credit
      ? { author: credit.author, source: credit.source, license: credit.license, url: credit.url, licenceUrl: LICENCE_URL[credit.license] }
      : { author: "Sukoon Residences", source: "Project", license: "All rights reserved", url: "/", licenceUrl: "/" },
  };
});

const PLACEHOLDER = "Representative Himalayan photographs; plot-verified views will replace them.";

/**
 * Band 1.5: the view. A scroll-opened aperture onto the panorama (with survey corners that
 * dissolve as it opens), then "24-Hour Valley Light": the same outlook at four hours on one
 * full-bleed stage, scrubbed along a daylight track. Sits between the hero and the manifesto.
 */
export function TheView() {
  return (
    <section id="the-view" data-tone="navy" aria-labelledby="view-title" className="relative bg-navy-deep text-alabaster">
      <ViewAperture
        corners={["The View · North", "Representative", "Valley · River · Ridge", project.locality]}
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

      <div className="pt-24 pb-20 md:pt-32 md:pb-28">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-6 px-5 md:flex-row md:items-end md:justify-between md:px-10">
          <div>
            <Reveal>
              <p className="spec text-[11px] uppercase tracking-[0.24em] text-stone-muted">05:45 → 20:30 · Drag the light</p>
            </Reveal>
            <SplitTextReveal as="h3" text={["24-Hour Valley Light"]} className="mt-5 font-display text-[clamp(2rem,3.6vw,3.25rem)] font-light tracking-display" />
          </div>
          <Reveal delay={80}>
            <p className="max-w-sm text-[15px] leading-relaxed text-alabaster/80">One outlook, four hours. Move along the day and watch the valley change its mind.</p>
          </Reveal>
        </div>
        <Reveal delay={120} className="mt-12 md:mt-16">
          <ValleyLightStage hours={hours} note={PLACEHOLDER} plates={HOURS.map((h) => <ArchitecturalPlate key={h.slot} slot={h.slot} fill sizes="100vw" />)} />
        </Reveal>
      </div>
    </section>
  );
}
