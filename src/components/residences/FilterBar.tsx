"use client";

import { RotateCcw } from "lucide-react";
import { StatusSwatch, STATUS_ORDER } from "@/components/explore/ui/plans";
import { getLevel, inventoryNote, typologies, UNIT_STATUS_LABELS, units, type TypologyFilter } from "@/data/residences";
import { RESIDENTIAL_LEVEL_IDS } from "@/lib/route-params";
import { cx } from "@/lib/cx";
import { useSanctuaryStore } from "@/store/useSanctuaryStore";
import { matchesFilters, useResidences } from "./residences-store";
import { AREA_UNITS, chipLight, monoLabel, useAreaUnit } from "./shared";

const TYPE_CHIPS: { id: TypologyFilter | null; label: string }[] = [{ id: null, label: "All" }, ...typologies.map((t) => ({ id: t.filter, label: t.bhkLabel }))];

/**
 * Filters for the typologies, the drafting bay and the ledger: typology, residential
 * floor (B2 and B1 shown, but not selectable: they hold parking and the Wellness Club),
 * status, and the visitor's area unit. Every change is written to the address bar.
 */
export function FilterBar() {
  const type = useResidences((s) => s.type);
  const level = useResidences((s) => s.level);
  const status = useResidences((s) => s.status);
  const setType = useResidences((s) => s.setType);
  const setLevel = useResidences((s) => s.setLevel);
  const setStatus = useResidences((s) => s.setStatus);
  const resetFilters = useResidences((s) => s.resetFilters);
  const setPreference = useSanctuaryStore((s) => s.setPreference);
  const area = useAreaUnit();

  const shown = units.filter((u) => matchesFilters(u, { type, level, status })).length;
  const filtered = !!(type || level || status);

  return (
    <div className="border-y border-ink/80">
      <div className="grid gap-x-10 gap-y-6 py-6 lg:grid-cols-[auto_auto_1fr] lg:items-start">
        <div role="group" aria-labelledby="filter-type">
          <p id="filter-type" className={cx(monoLabel, "text-taupe-text")}>
            Typology
          </p>
          <div className="-mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1">
            {TYPE_CHIPS.map((c) => (
              <button key={c.label} type="button" className={chipLight} aria-pressed={type === c.id} onClick={() => setType(c.id)}>
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div role="group" aria-labelledby="filter-level" aria-describedby="filter-level-note">
          <p id="filter-level" className={cx(monoLabel, "text-taupe-text")}>
            Level
          </p>
          <div className="-mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1">
            <button type="button" className={chipLight} aria-pressed={level === null} onClick={() => setLevel(null)}>
              All
            </button>
            {RESIDENTIAL_LEVEL_IDS.map((id) => (
              <button key={id} type="button" className={chipLight} aria-pressed={level === id} onClick={() => setLevel(id)} title={getLevel(id).summary}>
                {id}
              </button>
            ))}
            {(["B1", "B2"] as const).map((id) => (
              <button key={id} type="button" disabled className={cx(chipLight, "border-dashed")} title={`${id}: ${getLevel(id).summary}. Not residential.`}>
                {id}
              </button>
            ))}
          </div>
          <p id="filter-level-note" className="mt-2 text-[11px] text-taupe-text">
            B1 holds the Wellness &amp; Spa Club and B2 the parking: neither is residential.
          </p>
        </div>

        <div role="group" aria-labelledby="filter-status">
          <p id="filter-status" className={cx(monoLabel, "text-taupe-text")}>
            Status
          </p>
          <div className="-mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1">
            <button type="button" className={chipLight} aria-pressed={status === null} onClick={() => setStatus(null)}>
              All
            </button>
            {STATUS_ORDER.map((s) => (
              <button key={s} type="button" className={cx(chipLight, "group")} aria-pressed={status === s} onClick={() => setStatus(s)}>
                <StatusSwatch status={s} className="group-aria-pressed:outline group-aria-pressed:outline-1 group-aria-pressed:outline-alabaster/70" />
                {UNIT_STATUS_LABELS[s]}
              </button>
            ))}
          </div>
          <p className="mt-2 max-w-xl text-[11px] leading-relaxed text-taupe-text">{inventoryNote.note}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-hairline py-4">
        <p className="spec text-xs" aria-live="polite">
          <span className="text-ink">{shown}</span> <span className="text-taupe-text">of {units.length} residences</span>
          {filtered && (
            <button type="button" onClick={resetFilters} className="ml-4 inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-taupe-text underline-offset-4 hover:text-ink hover:underline">
              <RotateCcw className="size-3" strokeWidth={1.25} aria-hidden="true" /> Reset filters
            </button>
          )}
        </p>
        <div role="group" aria-label="Area unit" className="flex gap-1">
          {AREA_UNITS.map((u) => (
            <button key={u.id} type="button" className={cx(chipLight, "h-8")} aria-pressed={area === u.id} onClick={() => setPreference("areaUnit", u.id)}>
              {u.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
