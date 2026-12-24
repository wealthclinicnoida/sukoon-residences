"use client";

import { ArrowLeft, ArrowUpRight, Orbit, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { standardConfig } from "@/data/customizer";
import { getLevel, getTypology, getUnit, inventoryNote, plateForLevel } from "@/data/residences";
import { formatArea, formatBearing, formatCrore, formatMetres, type AreaUnit } from "@/lib/format";
import { encodeDesign } from "@/lib/design-code";
import { inquireHref, studioHref } from "@/lib/routes";
import { cx } from "@/lib/cx";
import { useSanctuaryStore } from "@/store/useSanctuaryStore";
import { cta } from "@/components/ui/cta";
import { PlanSvg, StatusPill } from "../ui/plans";
import { chip, eyebrow, panel, quietLink, type Go } from "../ui/styles";

const AREA_UNITS: { id: AreaUnit; label: string }[] = [
  { id: "sqft", label: "sq.ft." },
  { id: "sqm", label: "sq.m." },
];

/** Unit card + dimensioned plan, with hand-offs to the 360° tour and the Decor Studio. */
export function UnitCard({ unitId, go }: { unitId: string; go: Go }) {
  const unit = getUnit(unitId);
  const hydrated = useSanctuaryStore((s) => s.hasHydrated);
  const storedUnit = useSanctuaryStore((s) => s.preferences.areaUnit);
  const setPreference = useSanctuaryStore((s) => s.setPreference);
  const [planIndex, setPlanIndex] = useState(0);
  if (!unit) return null;

  const area: AreaUnit = hydrated ? storedUnit : "sqft";
  const t = getTypology(unit.typologyId);
  const level = getLevel(unit.levelId);
  const slot = plateForLevel(unit.levelId)?.slots.find((s) => s.slot === unit.slot);
  const rotation = slot?.rotation ?? 0;
  const plan = t.plans[Math.min(planIndex, t.plans.length - 1)];
  const design = encodeDesign({ ...standardConfig, room: t.studioRoom, unitId: unit.id });
  const showResidence = t.id !== "sky-villa";

  const specs: [string, string][] = [
    ["Carpet area", formatArea(t.carpetSqft, area)],
    ["Deck", formatArea(t.deckSqft, area)],
    ["Super built-up", `${formatArea(t.superBuiltUpSqft, area)}*`],
    ["Bedrooms", `${t.bedrooms} bed · ${t.bathrooms} bath${t.powderRoom ? " + powder" : ""}`],
    ["Ceiling", formatMetres(t.ceilingHeightM)],
    ["Deck faces", formatBearing(unit.facing)],
    ["View", unit.view],
    ["Indicative price", unit.status === "sold" ? "Sold" : formatCrore(unit.priceInr)],
  ];

  return (
    <aside aria-labelledby="unit-title" className={cx(panel, "pointer-events-auto flex max-h-full flex-col overflow-hidden")}>
      <header className="border-b border-hairline-dark px-5 pt-4 pb-4">
        <button type="button" className={quietLink} onClick={() => go({ view: "level", level: unit.levelId })}>
          <ArrowLeft className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
          {level.id} · {level.label} floor plate
        </button>
        <div className="mt-4 flex items-start justify-between gap-4">
          <div>
            <p className={eyebrow}>
              {t.name} · {t.bhkLabel}
            </p>
            <h2 id="unit-title" className="mt-2 font-display text-[2.1rem] leading-none font-light">
              Residence {unit.code}
            </h2>
          </div>
          <StatusPill status={unit.status} />
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" data-lenis-prevent>
        <div className="flex items-center justify-between gap-3 px-5 pt-4">
          <div role="group" aria-label="Area unit" className="flex gap-1">
            {AREA_UNITS.map((u) => (
              <button key={u.id} type="button" className={chip} aria-pressed={area === u.id} onClick={() => setPreference("areaUnit", u.id)}>
                {u.label}
              </button>
            ))}
          </div>
          {t.plans.length > 1 && (
            <div role="group" aria-label="Plan level" className="flex gap-1">
              {t.plans.map((p, i) => (
                <button key={p.id} type="button" className={chip} aria-pressed={planIndex === i} onClick={() => setPlanIndex(i)}>
                  {p.id === "sky-villa-upper" ? "Mezzanine" : p.label.replace(" Level", "")}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="px-4 pt-3">
          <PlanSvg plan={plan} rotation={rotation} dimensions title={`Dimensioned plan, residence ${unit.code}, ${plan.label}`} />
        </div>

        <dl className="mx-5 mt-2 grid grid-cols-2 border-t border-hairline-dark">
          {specs.map(([k, v]) => (
            <div key={k} className="border-b border-hairline-dark py-2.5 odd:pr-3 even:border-l even:pl-3">
              <dt className="spec text-[9.5px] uppercase tracking-[0.2em] text-stone-muted">{k}</dt>
              <dd className="spec mt-1 text-[12.5px] text-alabaster">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="flex flex-col gap-2 px-5 pt-5">
          <button type="button" className={cx(cta.light, "w-full")} onClick={() => go({ view: "scene", scene: t.tourEntry })}>
            <Orbit className="size-4" strokeWidth={1.25} aria-hidden="true" /> Enter 360° Tour
          </button>
          <Link href={studioHref({ room: t.studioRoom, design })} className={cx(cta.ghostLight, "w-full")}>
            <SlidersHorizontal className="size-4" strokeWidth={1.25} aria-hidden="true" /> Customize in Studio
          </Link>
          <Link href={inquireHref({ unit: unit.id, intent: "virtual" })} className={cx(quietLink, "mt-2 self-start")}>
            Request a private viewing <ArrowUpRight className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
          </Link>
        </div>

        <div className="space-y-2 px-5 pt-5 pb-6 text-[11px] leading-relaxed text-stone-muted">
          {showResidence && <p>The 360° tour walks the Sky Villa show residence; finishes and joinery are shared across every typology.</p>}
          {!showResidence && <p>F5 penthouse: a main level and a private mezzanine loft within the penthouse roof volume. Indicative, pending the architect&rsquo;s sections.</p>}
          <p>*Super built-up area is indicative (carpet area × loading). {inventoryNote.note}</p>
        </div>
      </div>
    </aside>
  );
}

