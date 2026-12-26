"use client";

import { ArrowUp, Check, Plus, RotateCcw, X } from "lucide-react";
import { StatusSwatch } from "@/components/explore/ui/plans";
import { Eyebrow } from "@/components/home/Eyebrow";
import { getLevel, getTypology, typologies, UNIT_STATUS_LABELS, units, type Unit } from "@/data/residences";
import { formatArea, formatBearing, formatCrore, type AreaUnit } from "@/lib/format";
import { cx } from "@/lib/cx";
import { MAX_COMPARE, useSanctuaryStore } from "@/store/useSanctuaryStore";
import { matchesFilters, useResidences } from "./residences-store";
import { useAreaUnit } from "./shared";

/** Top floor first, then slot A–D. */
const ordered = [...units].sort((a, b) => getLevel(b.levelId).index - getLevel(a.levelId).index || a.slot.localeCompare(b.slot));

const th = "spec py-3 pr-4 text-left text-[9.5px] font-normal uppercase tracking-[0.2em] text-taupe-text";
const td = "py-4 pr-4 align-middle";

/**
 * Every residence that passes the filters, top floor first. "Plan" selects it and
 * scrolls to the drafting bay; "Compare" adds it to the side-by-side comparison
 * (up to three, kept on this device, shown once the saved state has loaded).
 */
export function UnitLedger() {
  const type = useResidences((s) => s.type);
  const level = useResidences((s) => s.level);
  const status = useResidences((s) => s.status);
  const selected = useResidences((s) => s.unit);
  const selectUnit = useResidences((s) => s.selectUnit);
  const setType = useResidences((s) => s.setType);
  const setLevel = useResidences((s) => s.setLevel);
  const setStatus = useResidences((s) => s.setStatus);
  const resetFilters = useResidences((s) => s.resetFilters);
  const area = useAreaUnit();

  const rows = ordered.filter((u) => matchesFilters(u, { type, level, status }));
  const active: { label: string; clear: () => void }[] = [
    ...(type ? [{ label: typologies.find((t) => t.filter === type)?.bhkLabel ?? type, clear: () => setType(null) }] : []),
    ...(level ? [{ label: level, clear: () => setLevel(null) }] : []),
    ...(status ? [{ label: UNIT_STATUS_LABELS[status], clear: () => setStatus(null) }] : []),
  ];

  return (
    <section id="ledger" aria-labelledby="ledger-title" className="bg-alabaster text-ink">
      <div className="mx-auto max-w-[1600px] px-5 py-24 md:px-10 md:py-32">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <Eyebrow index="04" className="text-taupe-text">
              Residence Ledger
            </Eyebrow>
            <h2 id="ledger-title" className="mt-8 font-display text-headline font-light tracking-display">
              Every residence, floor by floor.
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 lg:col-span-5 lg:justify-end">
            <p className="spec mr-2 text-xs" aria-live="polite">
              {rows.length} of {units.length}
            </p>
            {active.map((f) => (
              <button key={f.label} type="button" onClick={f.clear} className="spec inline-flex h-8 items-center gap-2 border border-ink px-3 text-[10px] uppercase tracking-[0.16em]" aria-label={`Remove filter: ${f.label}`}>
                {f.label} <X className="size-3" strokeWidth={1.25} aria-hidden="true" />
              </button>
            ))}
            {active.length > 0 && (
              <button type="button" onClick={resetFilters} className="spec inline-flex h-8 items-center gap-2 px-2 text-[10px] uppercase tracking-[0.16em] text-taupe-text hover:text-ink">
                <RotateCcw className="size-3" strokeWidth={1.25} aria-hidden="true" /> Reset
              </button>
            )}
            <a href="#typologies" className="spec inline-flex h-8 items-center gap-2 px-2 text-[10px] uppercase tracking-[0.16em] text-taupe-text hover:text-ink">
              Filters <ArrowUp className="size-3" strokeWidth={1.25} aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="mt-12 overflow-x-auto">
          <table className="w-full min-w-[40rem] border-t border-ink/80">
            <caption className="sr-only">Residences matching the filters, top floor first. Prices and statuses are indicative demo data.</caption>
            <thead className="border-b border-hairline">
              <tr>
                <th scope="col" className={th}>
                  Residence
                </th>
                <th scope="col" className={th}>
                  Typology
                </th>
                <th scope="col" className={cx(th, "text-right")}>
                  Carpet
                </th>
                <th scope="col" className={cx(th, "max-md:hidden")}>
                  Faces
                </th>
                <th scope="col" className={cx(th, "max-lg:hidden")}>
                  View
                </th>
                <th scope="col" className={th}>
                  Status
                </th>
                <th scope="col" className={cx(th, "text-right")}>
                  Indicative
                </th>
                <th scope="col" className={cx(th, "text-right")}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <Row key={u.id} unit={u} area={area} selected={selected === u.id} onPlan={() => selectUnit(u.id)} />
              ))}
            </tbody>
          </table>
          {rows.length === 0 && (
            <div className="border-b border-hairline py-14 text-center">
              <p className="font-display text-2xl font-light italic text-ink-muted">No residence matches these filters.</p>
              <button type="button" onClick={resetFilters} className="spec mt-6 inline-flex h-10 items-center gap-2 border border-ink/30 px-4 text-[10px] uppercase tracking-[0.18em] hover:border-ink">
                <RotateCcw className="size-3" strokeWidth={1.25} aria-hidden="true" /> Reset filters
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function Row({ unit, area, selected, onPlan }: { unit: Unit; area: AreaUnit; selected: boolean; onPlan: () => void }) {
  const hydrated = useSanctuaryStore((s) => s.hasHydrated);
  const compareIds = useSanctuaryStore((s) => s.compareUnitIds);
  const toggleCompareUnit = useSanctuaryStore((s) => s.toggleCompareUnit);
  const t = getTypology(unit.typologyId);
  const comparing = hydrated && compareIds.includes(unit.id);
  const full = hydrated && !comparing && compareIds.length >= MAX_COMPARE;

  return (
    <tr className={cx("relative border-b border-hairline transition-colors duration-500", selected && "bg-travertine/70")}>
      <th scope="row" className={cx(td, "relative pl-3 text-left font-normal")}>
        <span aria-hidden="true" className={cx("absolute inset-y-0 left-0 w-[2px] origin-top bg-bronze transition-transform duration-500", selected ? "scale-y-100" : "scale-y-0")} />
        <span className="spec text-base">{unit.code}</span>
        <span className="spec ml-3 text-[10px] text-taupe-text">{unit.levelId}</span>
      </th>
      <td className={td}>
        <span className="text-sm">{t.name.replace(" Penthouse", "")}</span>
        <span className="spec ml-2 text-[10px] text-taupe-text">{t.bhkLabel}</span>
      </td>
      <td className={cx(td, "spec text-right text-xs")}>{formatArea(t.carpetSqft, area)}</td>
      <td className={cx(td, "spec text-xs text-ink-muted max-md:hidden")}>{formatBearing(unit.facing)}</td>
      <td className={cx(td, "text-[13px] text-ink-muted max-lg:hidden")}>{unit.view}</td>
      <td className={td}>
        <span className="spec inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.14em]">
          <StatusSwatch status={unit.status} />
          {UNIT_STATUS_LABELS[unit.status]}
        </span>
      </td>
      <td className={cx(td, "spec text-right text-sm")}>{unit.status === "sold" ? <span className="text-taupe-text">Sold</span> : formatCrore(unit.priceInr)}</td>
      <td className={cx(td, "pr-0")}>
        <div className="flex items-center justify-end gap-1.5">
          <a href="#drafting-bay" onClick={onPlan} aria-current={selected ? "true" : undefined} className="spec inline-flex h-8 items-center border border-hairline px-3 text-[10px] uppercase tracking-[0.16em] transition-colors hover:border-ink" aria-label={`Plan of residence ${unit.code}`}>
            Plan
          </a>
          <button
            type="button"
            disabled={!hydrated}
            aria-pressed={comparing}
            onClick={() => toggleCompareUnit(unit.id)}
            title={full ? "Comparing three already: adding replaces the earliest." : undefined}
            aria-label={`${comparing ? "Remove" : "Add"} residence ${unit.code} ${comparing ? "from" : "to"} the comparison`}
            className="spec inline-flex h-8 items-center gap-1.5 border border-hairline px-3 text-[10px] uppercase tracking-[0.16em] transition-colors hover:border-ink disabled:opacity-45 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-alabaster"
          >
            {comparing ? <Check className="size-3" strokeWidth={1.25} aria-hidden="true" /> : <Plus className="size-3" strokeWidth={1.25} aria-hidden="true" />}
            <span className="max-sm:sr-only">Compare</span>
          </button>
        </div>
      </td>
    </tr>
  );
}
