import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Reclaim } from "@/components/brand/Wordmark";
import { Magnetic } from "@/components/motion/Magnetic";
import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { Reveal } from "@/components/shell/Reveal";
import { cta, textLink } from "@/components/ui/cta";
import { getOption, getTheme, layerLabels, standardConfig, themes, timesOfDay, type LayerKey, type Theme, type ThemeId } from "@/data/customizer";
import { project } from "@/data/project";
import { cx } from "@/lib/cx";
import { kelvinToHex } from "@/lib/color";
import { encodeDesign } from "@/lib/design-code";
import { studioHref } from "@/lib/routes";
import { BeforeAfter } from "./BeforeAfter";
import { Eyebrow } from "./Eyebrow";

const themeHref = (id: ThemeId) => studioHref({ room: "living-pavilion", design: encodeDesign({ ...standardConfig, ...getTheme(id).layers, theme: id }) });

const before = getTheme("japandi-teak");
const after = getTheme("wabi-sabi-travertine");

/** One finish on the board: a tile of its swatch with a small alabaster tag. */
function Chip({ layer, theme, className, style }: { layer: Exclude<LayerKey, "rug">; theme: Theme; className?: string; style?: CSSProperties }) {
  const option = getOption(layer, theme.layers[layer] as never);
  return (
    <div className={cx("sample-chip relative overflow-hidden transition-transform duration-700 ease-architectural", className)} style={{ backgroundColor: option.swatch, ...style }}>
      <span className="absolute bottom-1.5 left-1.5 max-w-[calc(100%-0.75rem)] bg-alabaster/90 px-1.5 py-1 text-ink">
        <span className="spec block text-[8px] uppercase tracking-[0.18em] text-taupe-text">{layerLabels[layer]}</span>
        <span className="block truncate text-[10.5px] leading-tight">{option.label}</span>
      </span>
    </div>
  );
}

/**
 * One signature theme as a physical sample board: wall, ceiling, seating, flooring and
 * table finishes as swatch tiles, the light it is shown in (time of day and colour
 * temperature, with a kelvin dot), and a link into the Decor Studio with it applied.
 */
function SampleBoard({ theme, index }: { theme: Theme; index: number }) {
  const time = timesOfDay.find((t) => t.id === theme.layers.timeOfDay)?.label ?? theme.layers.timeOfDay;
  const kelvin = theme.layers.kelvin;
  const glow = kelvinToHex(kelvin);
  return (
    <li>
      <Link
        href={themeHref(theme.id)}
        data-cursor="enter"
        className="group flex h-full flex-col border border-hairline bg-alabaster p-5 transition-[transform,box-shadow] duration-700 ease-architectural hover:-translate-y-1.5 hover:shadow-[0_34px_60px_-42px_rgba(22,21,19,0.55)] md:p-6"
      >
        <span className="flex items-baseline justify-between gap-4">
          <span className="spec text-[10px] uppercase tracking-[0.2em] text-taupe-text">Board {String(index + 1).padStart(2, "0")}</span>
          <span className="spec flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-ink-muted">
            <span aria-hidden="true" className="size-2 rounded-full shadow-[0_0_0_3px_rgba(168,139,93,0.15)]" style={{ backgroundColor: glow }} />
            {time} · {kelvin}K
          </span>
        </span>
        <span className="mt-5 block font-display text-[1.9rem] leading-[1.05] font-light">{theme.name}</span>
        <span className="mt-1 block text-xs text-ink-muted">{theme.mood}</span>

        <span className="mt-6 grid grid-cols-6 grid-rows-[4.75rem_4.75rem_4rem_3.25rem] gap-1.5" aria-hidden="true">
          <Chip layer="wall" theme={theme} className="col-span-4 row-span-2 group-hover:-translate-y-0.5" />
          <Chip layer="ceiling" theme={theme} className="col-span-2 group-hover:-translate-y-1" />
          <Chip layer="seating" theme={theme} className="col-span-2 group-hover:translate-x-0.5" />
          <Chip layer="flooring" theme={theme} className="col-span-6 group-hover:translate-y-0.5" />
          <Chip layer="table" theme={theme} className="col-span-3 group-hover:-translate-x-0.5" />
          <span className="sample-chip relative col-span-3 overflow-hidden" style={{ backgroundImage: `radial-gradient(120% 140% at 85% 20%, ${glow} 0%, #E8E2D6 55%, #CFC6B6 100%)` }}>
            <span className="absolute bottom-1.5 left-1.5 bg-alabaster/90 px-1.5 py-1 text-ink">
              <span className="spec block text-[8px] uppercase tracking-[0.18em] text-taupe-text">Light</span>
              <span className="block text-[10.5px] leading-tight">{time} · {kelvin}K</span>
            </span>
          </span>
        </span>
        <span className="sr-only">
          {(["wall", "ceiling", "seating", "flooring", "table"] as const).map((l) => `${layerLabels[l]}: ${getOption(l, theme.layers[l] as never).label}`).join(", ")}. {time}, {kelvin} kelvin.
        </span>

        <span aria-hidden="true" className="block h-6 shrink-0" />
        <span className="mt-auto flex items-center justify-between gap-4 border-t border-hairline pt-4">
          <span className="spec text-[10px] uppercase tracking-[0.18em]">Open in the Studio</span>
          <ArrowRight className="size-3.5 transition-transform duration-500 group-hover:translate-x-1" strokeWidth={1.25} aria-hidden="true" />
        </span>
      </Link>
    </li>
  );
}

/**
 * Band 6 (#studio), the atelier on travertine: one camera, two moods, compared full width
 * with a spring-smoothed divide that sweeps once on first view; then the four signature
 * themes as tactile material sample boards, each opening the Decor Studio with that
 * design applied.
 */
export function StudioShowcase() {
  return (
    <section id="studio" aria-label="Decor Studio" className="bg-travertine text-ink">
      <div className="mx-auto max-w-[1600px] px-5 py-28 md:px-10 md:py-36">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <Reveal>
              <Eyebrow index="06" className="text-taupe-text">
                Decor Studio
              </Eyebrow>
            </Reveal>
            <Reveal delay={80} className="mt-10">
              <Reclaim lead={project.lines.studioInvite.lead} sub={project.lines.studioInvite.sub} className="text-[clamp(2.6rem,5.4vw,5.5rem)] text-ink" />
            </Reveal>
          </div>
          <div className="lg:col-span-4 lg:col-start-9">
            <Reveal delay={160}>
              <p className="max-w-md text-[15px] leading-relaxed text-ink-muted">
                Change the floor, walls, ceiling and furniture of the show residence in real time, watch the light move from morning to lamplight, and keep an indicative upgrade estimate as you go.
              </p>
            </Reveal>
            <Reveal delay={220} className="mt-8 flex flex-wrap items-center gap-6">
              <Magnetic>
                <Link href={studioHref({ room: "living-pavilion" })} className={cta.dark} data-cursor="enter">
                  Open the Decor Studio
                </Link>
              </Magnetic>
              <Link href="/residences" className={textLink}>
                See the residences
              </Link>
            </Reveal>
          </div>
        </div>

        <Reveal delay={120} className="mt-14 md:mt-20">
          <figure>
            <BeforeAfter
              before={<ArchitecturalPlate slot="studio-before" fill sizes="(min-width: 1600px) 1520px, 100vw" />}
              after={<ArchitecturalPlate slot="studio-after" fill sizes="(min-width: 1600px) 1520px, 100vw" />}
              beforeLabel={`${before.name} Mood`}
              afterLabel={`${after.name} Mood`}
            />
            <figcaption className="spec mt-4 flex flex-wrap justify-between gap-4 text-[11px] text-taupe-text">
              <span>Representative interior · same camera, two graded moods</span>
              <span>Drag or use the arrow keys to compare</span>
            </figcaption>
          </figure>
        </Reveal>

        <div className="mt-24 md:mt-32">
          <div className="flex flex-col gap-4 border-t border-ink/70 pt-6 md:flex-row md:items-baseline md:justify-between">
            <h3 className="font-display text-[clamp(1.9rem,3vw,2.75rem)] leading-tight font-light">Four signature themes</h3>
            <p className="spec text-[10px] uppercase tracking-[0.2em] text-taupe-text">Material sample boards · open any one in the Studio</p>
          </div>
          <Reveal delay={80} className="mt-10">
            <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4" aria-label="Signature themes">
              {themes.map((t, i) => (
                <SampleBoard key={t.id} theme={t} index={i} />
              ))}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
