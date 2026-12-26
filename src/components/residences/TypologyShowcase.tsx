"use client";

import { ArrowDown, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { TypologyId } from "@/data/ids";
import { typologies, typologyLevelSpan, typologyPriceRange, typologyUnits } from "@/data/residences";
import { formatArea, formatCrore, formatMetres } from "@/lib/format";
import { exploreHref } from "@/lib/routes";
import { cx } from "@/lib/cx";
import { matchesFilters, useResidences } from "./residences-store";
import { monoLabel, useAreaUnit } from "./shared";

const action = "spec inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-ink/80 underline-offset-[6px] transition-colors hover:text-ink hover:underline";

/**
 * The four typologies as editorial cards: photograph, floors, computed areas in the
 * visitor's unit, the indicative price range across the inventory, and highlights.
 * Cards outside the typology filter step back; the counts follow the floor and status
 * filters. "Plans" sends the typology to the drafting bay, "Residences" to the ledger.
 */
export function TypologyShowcase({ plates }: { plates: Record<TypologyId, ReactNode> }) {
  const type = useResidences((s) => s.type);
  const level = useResidences((s) => s.level);
  const status = useResidences((s) => s.status);
  const focusTypology = useResidences((s) => s.focusTypology);
  const setType = useResidences((s) => s.setType);
  const area = useAreaUnit();

  return (
    <ul className="mt-14 grid gap-x-8 gap-y-16 md:grid-cols-2 xl:grid-cols-4">
      {typologies.map((t, i) => {
        const [from, to] = typologyPriceRange(t.id);
        const all = typologyUnits(t.id);
        const matching = all.filter((u) => matchesFilters(u, { level, status }));
        const available = matching.filter((u) => u.status === "available").length;
        const dim = !!type && type !== t.filter;
        const specs: [string, string][] = [
          ["Carpet", formatArea(t.carpetSqft, area)],
          ["Deck", formatArea(t.deckSqft, area)],
          ["Super built-up*", formatArea(t.superBuiltUpSqft, area)],
          ["Bed · Bath", `${t.bedrooms} · ${t.bathrooms}${t.powderRoom ? " + powder" : ""}`],
          ["Ceiling", t.id === "sky-villa" ? `${formatMetres(t.ceilingHeightM)} pavilion` : formatMetres(t.ceilingHeightM)],
          ["Floors", typologyLevelSpan(t.id)],
        ];
        return (
          <li key={t.id} className={cx("group flex flex-col border-t border-ink/80 pt-5 transition-opacity duration-500", dim && "opacity-40 hover:opacity-80 focus-within:opacity-100")}>
            <article aria-labelledby={`typology-${t.id}`} className="flex flex-1 flex-col">
              <div className="flex items-baseline justify-between gap-4">
                <span className={cx(monoLabel, "text-taupe-text")}>{String(i + 1).padStart(2, "0")}</span>
                <span className={cx(monoLabel, "text-ink")}>
                  {t.bhkLabel} · {typologyLevelSpan(t.id)}
                </span>
              </div>
              <div className="relative mt-5 aspect-[4/3] overflow-hidden bg-travertine [&_img]:transition-transform [&_img]:duration-[1400ms] [&_img]:ease-architectural group-hover:[&_img]:scale-[1.035]">{plates[t.id]}</div>
              <h3 id={`typology-${t.id}`} className="mt-6 font-display text-[2rem] leading-none font-light">
                {t.name}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">{t.tagline}</p>

              <dl className="mt-6 grid grid-cols-2 border-t border-hairline">
                {specs.map(([k, v]) => (
                  <div key={k} className="border-b border-hairline py-2.5 odd:pr-3 even:border-l even:pl-3">
                    <dt className={cx(monoLabel, "text-[9.5px] text-taupe-text")}>{k}</dt>
                    <dd className="spec mt-1 text-[12.5px]">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 flex items-baseline justify-between gap-3">
                <span className={cx(monoLabel, "text-[9.5px] text-taupe-text")}>Indicative</span>
                <span className="spec text-sm">{from === to ? formatCrore(from) : `${formatCrore(from)} – ${formatCrore(to)}`}</span>
              </p>

              <ul className="mt-5 space-y-1.5 text-[13px] text-ink-muted">
                {t.highlights.map((h) => (
                  <li key={h} className="flex items-center gap-3">
                    <span aria-hidden="true" className="h-px w-3 bg-bronze" />
                    {h}
                  </li>
                ))}
              </ul>

              <p className="spec mt-6 text-[11px] text-taupe-text">
                {matching.length === 0 ? "None on the chosen floor or status" : `${matching.length} residence${matching.length === 1 ? "" : "s"} · ${available} available`}
              </p>

              <div className="mt-auto flex flex-wrap gap-x-6 gap-y-3 pt-6">
                <a href="#drafting-bay" className={action} onClick={() => focusTypology(t.id)}>
                  Plans <ArrowDown className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
                </a>
                <a href="#ledger" className={action} onClick={() => setType(t.filter)}>
                  Residences <ArrowDown className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
                </a>
                <Link href={exploreHref({ view: "scene", scene: t.tourEntry })} className={action}>
                  360° Tour <ArrowUpRight className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
                </Link>
              </div>
            </article>
          </li>
        );
      })}
    </ul>
  );
}
