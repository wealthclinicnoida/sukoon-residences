import { SplitTextReveal } from "@/components/motion/SplitTextReveal";
import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { Reveal } from "@/components/shell/Reveal";
import { project } from "@/data/project";
import { getAsset, LICENCE_URL, type AssetSlotId } from "@/lib/assets";
import { kelvinToHex } from "@/lib/color";
import { Eyebrow } from "./Eyebrow";
import { LiveWeatherLine } from "./LiveWeatherStrip";
import { ValleyLightStage, type ValleyHour } from "./ValleyLightStage";
import { ViewAperture } from "./ViewAperture";
import { WeatherAtmosphere } from "./WeatherAtmosphere";

/**
 * The four hours of the view. Kelvin figures are indicative colour temperatures of natural
 * light at those times (a mood cue), not measurements taken on the site.
 */
const HOURS: {
  slot: AssetSlotId;
  time: string;
  label: string;
  body: string;
  kelvin: number;
}[] = [
  {
    slot: "view-dawn-mist",
    time: "05:45",
    label: "Dawn Mist",
    body: "Cloud fills the valley floor and the far ridges float above it.",
    kelvin: 4800,
  },
  {
    slot: "view-clear-ridge",
    time: "11:00",
    label: "Clear Ridge",
    body: "The haze lifts and the snow line sharpens along the horizon.",
    kelvin: 6000,
  },
  {
    slot: "view-golden-valley",
    time: "17:30",
    label: "Golden Valley",
    body: "Low sun rakes the slopes and the river below catches the light.",
    kelvin: 3200,
  },
  {
    slot: "view-blue-hour",
    time: "20:30",
    label: "Blue Hour",
    body: "The valley settles into blue as the first lamps come on.",
    kelvin: 9500,
  },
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
      ? {
          author: credit.author,
          source: credit.source,
          license: credit.license,
          url: credit.url,
          licenceUrl: LICENCE_URL[credit.license],
        }
      : {
          author: "Sukoon Residences",
          source: "Project",
          license: "All rights reserved",
          url: "/",
          licenceUrl: "/",
        },
  };
});

const PLACEHOLDER =
  "Representative Himalayan photographs, not a live webcam; plot-verified views will replace them. The live weather is a town-level reading for Narendra Nagar (Open-Meteo); the plot's own micro-climate may differ.";

/**
 * Band 01: the view. A scroll-opened aperture: a thin slit that widens to true full bleed
 * as a giant translucent word recedes behind it and a survey ruler slides along its foot.
 * It flows straight into "24-Hour Valley Light", the same outlook at four hours on one
 * full-bleed stage, scrubbed along a daylight track.
 */
export function TheView() {
  return (
    <section
      id="the-view"
      data-tone="navy"
      aria-labelledby="view-title"
      className="relative bg-navy-deep text-alabaster"
    >
      <ViewAperture
        word="The View"
        corners={[
          "The View · North",
          "Representative",
          "Valley · River · Ridge",
          project.locality,
        ]}
        title={
          <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-6 px-5 pt-24 md:px-10 md:pt-28">
            <p className="spec text-[10px] uppercase tracking-[0.28em] text-stone-muted md:text-[11px]">
              {project.locationLine}
            </p>
            <p className="spec hidden text-[10px] uppercase tracking-[0.28em] text-stone-muted md:block">
              Scroll · the view opens
            </p>
          </div>
        }
        caption={
          <div className="mx-auto flex max-w-[1600px] flex-col gap-6 px-5 pb-14 md:flex-row md:items-end md:justify-between md:px-10 md:pb-20">
            <div>
              <Eyebrow index="01" className="text-alabaster/80">
                The View
              </Eyebrow>
              <h2
                id="view-title"
                className="mt-6 max-w-[16ch] font-display text-[clamp(2.6rem,6vw,6.25rem)] leading-[0.95] font-light tracking-display"
              >
                Valley, river and ridge, from every home.
              </h2>
            </div>
            <div className="flex flex-col gap-4">
              <LiveWeatherLine />
              <p className="max-w-sm text-[15px] leading-relaxed text-alabaster/85">
                {project.viewPromise}
              </p>
            </div>
          </div>
        }
        atmosphere={<WeatherAtmosphere variant="aperture" />}
      >
        <ArchitecturalPlate slot="view-golden-valley" fill sizes="100vw" />
      </ViewAperture>

      <ValleyLightStage
        hours={hours}
        note={PLACEHOLDER}
        plates={HOURS.map((h) => (
          <ArchitecturalPlate key={h.slot} slot={h.slot} fill sizes="100vw" />
        ))}
        intro={
          <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
            <div>
              <Reveal>
                <p className="spec text-[11px] uppercase tracking-[0.24em] text-alabaster/75">
                  05:45 → 20:30 · Drag the light
                </p>
              </Reveal>
              <SplitTextReveal
                as="h3"
                text={["24-Hour Valley Light"]}
                className="mt-4 font-display text-[clamp(2rem,4vw,3.75rem)] font-light tracking-display"
              />
            </div>
            <Reveal delay={80}>
              <p className="max-w-xs text-[15px] leading-relaxed text-alabaster/85 md:text-right">
                One outlook, four hours. Move along the day and watch the valley
                change its mind.
              </p>
            </Reveal>
          </div>
        }
      />
    </section>
  );
}
