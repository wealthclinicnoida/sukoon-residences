"use client";

import { ArrowRight } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { Reveal } from "@/components/shell/Reveal";
import { cx } from "@/lib/cx";
import { BeforeAfter } from "./BeforeAfter";

export interface ShowcaseTheme {
  id: string;
  name: string;
  mood: string;
  swatches: readonly string[];
  href: Route;
}

interface StudioShowcaseStageProps {
  /** Server-rendered eyebrow, lockup and copy above the theme list. */
  intro: ReactNode;
  /** Server-rendered calls to action below it. */
  actions: ReactNode;
  themes: readonly ShowcaseTheme[];
  before: ReactNode;
  after: ReactNode;
  beforeLabel: string;
  afterLabel: string;
}

const grade = (s: readonly string[]) => ({ backgroundImage: `linear-gradient(115deg, ${s[0]} 0%, ${s[1]} 38%, ${s[2]} 68%, ${s[3] ?? s[0]} 100%)` }) as CSSProperties;

/**
 * Band 6's interactive half. Hovering or focusing one of the four signature themes lays
 * its mood grade over the before / after frame (a soft-light wash, opacity only) and
 * brings up its swatch legend in the corner; leaving restores the two graded photographs.
 * Each theme still links into the Decor Studio with that design applied.
 */
export function StudioShowcaseStage({ intro, actions, themes, before, after, beforeLabel, afterLabel }: StudioShowcaseStageProps) {
  const [preview, setPreview] = useState<string | null>(null);
  const on = (id: string) => (e: PointerEvent) => {
    if (e.pointerType === "mouse") setPreview(id);
  };
  const off = (e: PointerEvent) => {
    if (e.pointerType === "mouse") setPreview(null);
  };

  const overlay = (
    <>
      {themes.map((t) => (
        <div key={t.id} aria-hidden="true" className={cx("theme-preview pointer-events-none absolute inset-0 mix-blend-soft-light", preview === t.id ? "opacity-80" : "opacity-0")} style={grade(t.swatches)} />
      ))}
      <div aria-hidden="true" className="pointer-events-none absolute bottom-4 left-4 w-[min(19rem,calc(100%-2rem))]">
        {themes.map((t) => (
          <div key={t.id} className={cx("theme-preview absolute bottom-0 left-0 w-full bg-navy-deep/85 p-4 text-alabaster", preview === t.id ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0")}>
            <p className="spec text-[9px] uppercase tracking-[0.22em] text-stone-muted">Previewing mood</p>
            <p className="mt-1 font-display text-xl font-light">{t.name}</p>
            <p className="text-xs text-alabaster/70">{t.mood}</p>
            <div className="mt-3 h-1.5" style={grade(t.swatches)} />
            <ul className="mt-3 grid grid-cols-4 gap-2">
              {t.swatches.map((c) => (
                <li key={c} className="spec text-[9px] uppercase text-stone-muted">
                  <span className="mb-1 block h-5 border border-alabaster/20" style={{ backgroundColor: c }} />
                  {c}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </>
  );

  return (
    <div className="mx-auto grid max-w-[1600px] gap-16 px-5 py-28 md:px-10 md:py-40 lg:grid-cols-12 lg:gap-10">
      <div className="lg:col-span-4 lg:pt-6">
        {intro}
        <Reveal delay={220}>
          <ul className="mt-10 border-t border-hairline" aria-label="Signature themes" onPointerLeave={off}>
            {themes.map((t) => (
              <li key={t.id} className="relative border-b border-hairline">
                <span aria-hidden="true" className={cx("absolute inset-y-0 -left-3 w-[2px] origin-top bg-bronze transition-transform duration-500 ease-architectural", preview === t.id ? "scale-y-100" : "scale-y-0")} />
                <Link href={t.href} className="group flex items-center gap-4 py-4" onPointerEnter={on(t.id)} onFocus={() => setPreview(t.id)} onBlur={() => setPreview(null)}>
                  <span aria-hidden="true" className="flex shrink-0">
                    {t.swatches.map((c) => (
                      <span key={c} className="size-4 border border-ink/10" style={{ backgroundColor: c }} />
                    ))}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{t.name}</span>
                    <span className="block text-xs text-ink-muted">{t.mood}</span>
                  </span>
                  <ArrowRight className={cx("size-3.5 transition-all duration-500 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:opacity-100", preview === t.id ? "translate-x-0 opacity-100" : "-translate-x-1 opacity-0")} strokeWidth={1.25} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </Reveal>
        {actions}
      </div>

      <figure className="lg:col-span-8">
        <BeforeAfter before={before} after={after} beforeLabel={beforeLabel} afterLabel={afterLabel} overlay={overlay} />
        <figcaption className="spec mt-4 flex flex-wrap justify-between gap-4 text-[11px] text-taupe-text">
          <span>Representative interior · same camera, two graded moods</span>
          <span>Drag or use the arrow keys to compare · hover a theme to preview its mood</span>
        </figcaption>
      </figure>
    </div>
  );
}
