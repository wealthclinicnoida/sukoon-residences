import Link from "next/link";
import type { CSSProperties } from "react";
import { Magnetic } from "@/components/motion/Magnetic";
import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { cta } from "@/components/ui/cta";
import { project } from "@/data/project";
import { defaultExteriorMood, exteriorMoods, type ExteriorMoodId, type LightingMood } from "@/data/tours";
import { kelvinToHex } from "@/lib/color";
import { scatter } from "@/lib/plates";
import { exploreHref, inquireHref } from "@/lib/routes";
import { HeroStage, type HeroMood } from "./HeroStage";

/** How strongly each mood re-grades the 2D plate. The 3D tour uses the full lighting rig in data/tours.ts. */
const GRADE: Record<ExteriorMoodId, { grade: number; sun: number; mist: number }> = {
  "dawn-mist": { grade: 0.18, sun: 0.5, mist: 0.75 },
  "high-sun": { grade: 0.3, sun: 0.3, mist: 0.25 },
  "golden-hour": { grade: 0.55, sun: 0.85, mist: 0.4 },
  twilight: { grade: 0.94, sun: 0, mist: 0.3 },
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function toHeroMood(m: LightingMood): HeroMood {
  const g = GRADE[m.id];
  return {
    id: m.id,
    label: m.label,
    caption: m.caption,
    zenith: m.sky.zenith,
    horizon: m.sky.horizon,
    grade: g.grade,
    // The plate looks north-west: morning sun sits right of frame, evening sun left.
    sun: { color: m.sun.color, x: clamp(1 - (m.sun.azimuth - 60) / 270, 0.1, 0.9), y: clamp(0.5 - m.sun.elevation / 140, 0.08, 0.7), strength: m.sun.elevation > 0 ? g.sun : 0 },
    mist: g.mist,
    kelvinHex: kelvinToHex(m.kelvin),
    stars: m.sun.elevation < 0,
  };
}

const moods = exteriorMoods.map(toHeroMood);
const stars = scatter(7, 70, { x: 0, y: 0, w: 100, h: 42 });
const heroLines = project.lines.hero.split(/(?<=\.)\s+/);
const rise = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

/**
 * Band 1: full-bleed hero. The photograph comes from the asset registry (a representative
 * placeholder until the client's own render or drone still replaces the `hero` slot in
 * src/lib/assets.ts); a slow Ken Burns drift, pointer parallax, drifting mist and the
 * four-mood grade (auto-cycling until the visitor takes over) sit over it, with scrims
 * keeping the headline legible in every mood. Scrolling away lifts the headline off
 * faster than the copy and lets the plate drift behind.
 */
export function Hero() {
  return (
    <HeroStage
      moods={moods}
      defaultMood={defaultExteriorMood}
      stars={stars}
      plate={<ArchitecturalPlate slot="hero" fill priority sizes="100vw" />}
      heading={
        <>
          <p
            className="intro-rise spec inline-flex items-center gap-3 border border-alabaster/30 bg-navy-deep/35 px-3 py-2 text-[10px] uppercase tracking-[0.24em] text-alabaster/90 backdrop-blur-sm"
            style={rise(0)}
          >
            <span aria-hidden="true" className="size-1.5 bg-bronze" />
            {project.locationLine}
          </p>
          <h1 id="hero-title" className="mt-6 max-w-[14ch] font-display text-display font-light tracking-display text-alabaster">
            {heroLines.map((line, i) => (
              <span key={line} className="intro-rise block" style={rise(120 + i * 140)}>
                {line}
              </span>
            ))}
          </h1>
        </>
      }
      body={
        <>
          <p className="intro-rise mt-8 max-w-md text-[15px] leading-relaxed text-alabaster/85" style={rise(420)}>
            Residences stepped into the {project.locality} ridge above {project.city}, every home opening onto valley, river and the Himalayan ridge. Walk the show villa in 360°, then finish it your way in the Decor Studio.
          </p>
          <div className="intro-rise mt-10 flex flex-wrap items-center gap-3" style={rise(540)}>
            <Magnetic>
              <Link href={exploreHref()} className={cta.light} data-cursor="360">
                Enter 360° Tour
              </Link>
            </Magnetic>
            <Magnetic>
              <Link href={inquireHref({ intent: "on-site" })} className={cta.ghostLight} data-cursor="enter">
                Request a Private Viewing
              </Link>
            </Magnetic>
          </div>
        </>
      }
      aside={
        <a href="#the-view" className="absolute bottom-10 left-1/2 z-10 hidden -translate-x-1/2 flex-col items-center gap-3 text-alabaster/75 transition-colors hover:text-alabaster lg:flex" aria-label="Scroll to the view">
          <span className="spec text-[10px] uppercase tracking-[0.28em]">Scroll</span>
          <span aria-hidden="true" className="relative h-12 w-px overflow-hidden bg-alabaster/20">
            <span className="scroll-cue absolute inset-0 bg-alabaster" />
          </span>
        </a>
      }
    />
  );
}
