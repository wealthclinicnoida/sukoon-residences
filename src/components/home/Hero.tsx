import Link from "next/link";
import type { CSSProperties } from "react";
import { Magnetic } from "@/components/motion/Magnetic";
import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { cta } from "@/components/ui/cta";
import { project } from "@/data/project";
import {
  defaultExteriorMood,
  exteriorMoods,
  type ExteriorMoodId,
  type LightingMood,
} from "@/data/tours";
import { kelvinToHex } from "@/lib/color";
import { scatter } from "@/lib/plates";
import { exploreHref, inquireHref } from "@/lib/routes";
import { HeroStage, type HeroMood } from "./HeroStage";

/**
 * How each mood re-grades the 2D plate: a light soft-light tint (never a heavy wash), a
 * navy shade that only night really uses, the sun bloom and the mist. The 3D tour uses
 * the full lighting rig in data/tours.ts.
 */
const GRADE: Record<
  ExteriorMoodId,
  { tint: number; shade: number; sun: number; mist: number }
> = {
  "dawn-mist": { tint: 0.42, shade: 0, sun: 0.38, mist: 0.55 },
  "high-sun": { tint: 0.16, shade: 0, sun: 0.18, mist: 0.12 },
  "golden-hour": { tint: 0.62, shade: 0.08, sun: 0.7, mist: 0.24 },
  twilight: { tint: 0.5, shade: 0.58, sun: 0, mist: 0.18 },
};

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

function toHeroMood(m: LightingMood): HeroMood {
  const g = GRADE[m.id];
  return {
    id: m.id,
    label: m.label,
    caption: m.caption,
    zenith: m.sky.zenith,
    horizon: m.sky.horizon,
    tint: g.tint,
    shade: g.shade,
    // The plate looks north-west: morning sun sits right of frame, evening sun left.
    sun: {
      color: m.sun.color,
      x: clamp(1 - (m.sun.azimuth - 60) / 270, 0.1, 0.9),
      y: clamp(0.5 - m.sun.elevation / 140, 0.08, 0.7),
      strength: m.sun.elevation > 0 ? g.sun : 0,
    },
    mist: g.mist,
    kelvinHex: kelvinToHex(m.kelvin),
    stars: m.sun.elevation < 0,
  };
}

const moods = exteriorMoods.map(toHeroMood);
const stars = scatter(7, 70, { x: 0, y: 0, w: 100, h: 42 });
const heroLines = project.lines.hero.split(/(?<=\.)\s+/);
const rise = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;
/** The dock's left edge: where, and what. */
const dockLine = [
  project.locality,
  project.city,
  project.configuration.value,
  "Panoramic Valley View",
].join(" · ");

/**
 * Band 00: full-bleed hero. The photograph comes from the asset registry (a representative
 * placeholder until the client's own render or drone still replaces the `hero` slot in
 * src/lib/assets.ts). A slow Ken Burns drift, pointer parallax, a whisper of mist and a
 * light per-mood grade sit over it, with a bottom-only scrim for the headline. The lines
 * rise out of their masks, and a hairline dock along the foot carries the location and
 * the four-mood switcher. Scrolling away lifts the headline off faster than the plate.
 */
export function Hero() {
  return (
    <HeroStage
      moods={moods}
      defaultMood={defaultExteriorMood}
      stars={stars}
      dockLine={dockLine}
      plate={<ArchitecturalPlate slot="hero" fill priority sizes="100vw" />}
      heading={
        <>
          <p
            className="intro-rise spec flex items-center gap-3 text-[10px] uppercase tracking-[0.26em] text-alabaster/85 md:hidden"
            style={rise(0)}
          >
            <span aria-hidden="true" className="size-1.5 bg-bronze" />
            {project.locationLine}
          </p>
          <h1
            id="hero-title"
            className="mt-5 max-w-[13ch] font-display text-[clamp(3.4rem,9.4vw,10.5rem)] leading-[0.9] font-light tracking-[-0.025em] text-alabaster md:mt-0"
          >
            {heroLines.map((line, i) => (
              <span key={line} className="intro-mask">
                <span className="intro-line" style={rise(140 + i * 160)}>
                  {line}
                </span>
              </span>
            ))}
          </h1>
        </>
      }
      body={
        <div className="mt-9 flex flex-col gap-8 md:mt-11 md:flex-row md:items-end md:justify-between md:gap-12">
          <p
            className="intro-rise max-w-md text-[15px] leading-relaxed text-alabaster/85"
            style={rise(520)}
          >
            Residences stepped into the {project.locality} ridge above{" "}
            {project.city}, every home opening onto valley, river and the
            Himalayan ridge. Walk the show villa in 360°, then finish it your
            way in the Decor Studio.
          </p>
          <div
            className="intro-rise flex flex-wrap items-center gap-3"
            style={rise(640)}
          >
            <Magnetic>
              <Link
                href={exploreHref()}
                className={cta.light}
                data-cursor="360"
              >
                Enter 360° Tour
              </Link>
            </Magnetic>
            <Magnetic>
              <Link
                href={inquireHref({ intent: "on-site" })}
                className={cta.ghostLight}
                data-cursor="enter"
              >
                Private Viewing
              </Link>
            </Magnetic>
          </div>
        </div>
      }
    />
  );
}
