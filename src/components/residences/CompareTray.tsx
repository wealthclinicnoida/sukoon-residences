"use client";

import { ArrowUpRight, Columns3, X } from "lucide-react";
import Link from "next/link";
import type { Route } from "next";
import { useEffect, type ReactNode } from "react";
import { StatusSwatch } from "@/components/explore/ui/plans";
import { standardConfig } from "@/data/customizer";
import { getLevel, getTypology, getUnit, inventoryNote, UNIT_STATUS_LABELS, type Unit } from "@/data/residences";
import { encodeDesign } from "@/lib/design-code";
import { formatArea, formatBearing, formatCrore, formatMetres, type AreaUnit } from "@/lib/format";
import { useModalDialog } from "@/lib/hooks";
import { exploreHref, inquireHref, studioHref } from "@/lib/routes";
import { cx } from "@/lib/cx";
import { MAX_COMPARE, useSanctuaryStore } from "@/store/useSanctuaryStore";
import { useResidences } from "./residences-store";
import { monoLabel, useAreaUnit } from "./shared";

interface Field {
  label: string;
  value: (u: Unit, area: AreaUnit) => ReactNode;
}

const FIELDS: Field[] = [
  { label: "Typology", value: (u) => `${getTypology(u.typologyId).name} · ${getTypology(u.typologyId).bhkLabel}` },
  { label: "Floor", value: (u) => `${u.levelId} · ${getLevel(u.levelId).label}` },
  { label: "Carpet area", value: (u, a) => formatArea(getTypology(u.typologyId).carpetSqft, a) },
  { label: "Deck", value: (u, a) => formatArea(getTypology(u.typologyId).deckSqft, a) },
  { label: "Super built-up*", value: (u, a) => formatArea(getTypology(u.typologyId).superBuiltUpSqft, a) },
  {
    label: "Bed · Bath",
    value: (u) => {
      const t = getTypology(u.typologyId);
      return `${t.bedrooms} bed · ${t.bathrooms} bath${t.powderRoom ? " + powder" : ""}`;
    },
  },
  { label: "Ceiling", value: (u) => formatMetres(getTypology(u.typologyId).ceilingHeightM) },
  { label: "Deck faces", value: (u) => formatBearing(u.facing) },
  { label: "View", value: (u) => u.view },
  {
    label: "Status",
    value: (u) => (
      <span className="inline-flex items-center gap-2">
        <StatusSwatch status={u.status} />
        {UNIT_STATUS_LABELS[u.status]}
      </span>
    ),
  },
  { label: "Indicative price", value: (u) => (u.status === "sold" ? "Sold" : formatCrore(u.priceInr)) },
];

function nextSteps(u: Unit): { href: Route; label: string }[] {
  const t = getTypology(u.typologyId);
  return [
    { href: exploreHref({ view: "level", level: u.levelId }), label: "Floor plate" },
    { href: exploreHref({ view: "scene", scene: t.tourEntry }), label: "360° Tour" },
    { href: studioHref({ room: t.studioRoom, design: encodeDesign({ ...standardConfig, room: t.studioRoom, unitId: u.id }) }), label: "Customize" },
    { href: inquireHref({ unit: u.id }), label: "Inquire" },
  ];
}

/**
 * Comparison: a slim floating bar once at least one residence is added (anywhere on
 * /residences), and a hairline drawer with the residences side by side. The list is
 * the visitor's persisted `compareUnitIds`, so it is read only after rehydration.
 */
export function CompareTray() {
  const hydrated = useSanctuaryStore((s) => s.hasHydrated);
  const ids = useSanctuaryStore((s) => s.compareUnitIds);
  const toggleCompareUnit = useSanctuaryStore((s) => s.toggleCompareUnit);
  const clearCompare = useSanctuaryStore((s) => s.clearCompare);
  const open = useResidences((s) => s.compareOpen);
  const setOpen = useResidences((s) => s.setCompareOpen);
  const area = useAreaUnit();

  const list = hydrated ? ids.map((id) => getUnit(id)).filter((u): u is Unit => !!u) : [];
  const dialogRef = useModalDialog(open && list.length > 0, () => setOpen(false));
  const close = () => setOpen(false);
  const barShown = list.length > 0;

  // While the bar floats, the footer gains bottom room (globals.css) so its last line,
  // the image-credits disclosure, never sits under the bar. Cleared when the bar goes
  // and when this route is hidden under <Activity>.
  useEffect(() => {
    if (!barShown) return;
    const root = document.documentElement;
    root.dataset.compareBar = "";
    return () => {
      delete root.dataset.compareBar;
    };
  }, [barShown]);

  return (
    <>
      {barShown && (
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4">
          <section data-tone="navy" aria-label="Comparison" className="compare-bar pointer-events-auto flex max-w-full items-center gap-3 border border-hairline-dark bg-navy-deep/95 py-2.5 pr-2.5 pl-4 text-alabaster shadow-[0_24px_60px_-30px_rgba(7,18,36,0.8)] backdrop-blur-md">
            <p className={cx(monoLabel, "shrink-0 text-[9.5px] text-stone-muted max-sm:hidden")}>
              Compare {list.length}/{MAX_COMPARE}
            </p>
            <ul className="flex min-w-0 gap-1.5 overflow-x-auto">
              {list.map((u) => (
                <li key={u.id}>
                  <button type="button" onClick={() => toggleCompareUnit(u.id)} className="spec inline-flex h-8 items-center gap-1.5 border border-hairline-dark px-2.5 text-[11px] hover:border-alabaster/50" aria-label={`Remove residence ${u.code} from the comparison`}>
                    {u.code} <X className="size-3" strokeWidth={1.25} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => setOpen(true)} className="spec inline-flex h-8 shrink-0 items-center gap-2 bg-alabaster px-3.5 text-[10px] uppercase tracking-[0.18em] text-ink transition-colors hover:bg-travertine" aria-haspopup="dialog">
              <Columns3 className="size-3.5" strokeWidth={1.25} aria-hidden="true" /> Side by side
            </button>
            <button type="button" onClick={clearCompare} className="spec inline-flex h-8 shrink-0 items-center px-2 text-[10px] uppercase tracking-[0.18em] text-stone-muted hover:text-alabaster">
              Clear
            </button>
          </section>
        </div>
      )}

      <dialog ref={dialogRef} className="sheet sheet-wide" aria-labelledby="compare-title" onClick={(e) => e.target === e.currentTarget && close()}>
        <div className="flex h-full flex-col">
          <header className="flex items-start justify-between gap-6 border-b border-hairline px-7 pt-8 pb-6">
            <div>
              <p className="text-label uppercase tracking-label text-taupe-text">Residences · side by side</p>
              <h2 id="compare-title" className="mt-3 font-display text-4xl font-light">
                Compare residences
              </h2>
            </div>
            <button type="button" onClick={close} className="-mr-2 inline-flex size-10 items-center justify-center hover:bg-ink/5" aria-label="Close comparison">
              <X className="size-5" strokeWidth={1.25} aria-hidden="true" />
            </button>
          </header>

          <div className="flex-1 overflow-auto px-7 py-6" data-lenis-prevent="">
            <table className="w-full min-w-[36rem] table-fixed border-t border-ink/80 text-left">
              <caption className="sr-only">The chosen residences side by side. All figures are indicative demo data.</caption>
              <thead>
                <tr className="border-b border-hairline">
                  <td className="w-36 py-4" />
                  {list.map((u) => (
                    <th key={u.id} scope="col" className="py-4 pr-4 align-top font-normal">
                      <span className="block font-display text-[1.75rem] leading-none font-light">{u.code}</span>
                      <button type="button" onClick={() => toggleCompareUnit(u.id)} className={cx(monoLabel, "mt-2 inline-flex items-center gap-1 text-[9.5px] text-taupe-text hover:text-ink")}>
                        <X className="size-3" strokeWidth={1.25} aria-hidden="true" /> Remove
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {FIELDS.map((f) => (
                  <tr key={f.label} className="border-b border-hairline">
                    <th scope="row" className={cx(monoLabel, "py-3 pr-4 align-top text-[9.5px] font-normal text-taupe-text")}>
                      {f.label}
                    </th>
                    {list.map((u) => (
                      <td key={u.id} className="spec py-3 pr-4 align-top text-[12.5px]">
                        {f.value(u, area)}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <th scope="row" className={cx(monoLabel, "py-4 pr-4 align-top text-[9.5px] font-normal text-taupe-text")}>
                    Next
                  </th>
                  {list.map((u) => (
                    <td key={u.id} className="py-4 pr-4 align-top">
                      <ul className="space-y-2.5">
                        {nextSteps(u).map((l) => (
                          <li key={l.label}>
                            <Link href={l.href} onNavigate={close} className="spec inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] underline-offset-[5px] hover:underline">
                              {l.label} <ArrowUpRight className="size-3" strokeWidth={1.25} aria-hidden="true" />
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-hairline px-7 py-4">
            <p className="max-w-xl text-xs leading-relaxed text-taupe-text">*Super built-up area is indicative (carpet area × loading). {inventoryNote.note}</p>
            <button type="button" onClick={clearCompare} className="spec inline-flex h-9 items-center border border-hairline px-3 text-[10px] uppercase tracking-[0.18em] hover:border-ink">
              Clear all
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
