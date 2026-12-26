"use client";

import { ArrowUpRight, Check, Orbit, Plus, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PlanSvg, PlatePlan, StatusPill, StatusSwatch, STATUS_ORDER } from "@/components/explore/ui/plans";
import { standardConfig } from "@/data/customizer";
import {
  getLevel,
  getTypology,
  getUnit,
  MEZZANINE_HEIGHT_M,
  plateForLevel,
  typologies,
  UNIT_STATUS_LABELS,
  unitsOnLevel,
  type PlanRoom,
} from "@/data/residences";
import { rectArea } from "@/data/types";
import { encodeDesign } from "@/lib/design-code";
import { formatArea, formatBearing, formatCrore, formatDimensions, formatMetres, sqmToSqft } from "@/lib/format";
import { RESIDENTIAL_LEVEL_IDS } from "@/lib/route-params";
import { exploreHref, inquireHref, studioHref } from "@/lib/routes";
import { cx } from "@/lib/cx";
import { MAX_COMPARE, useSanctuaryStore } from "@/store/useSanctuaryStore";
import { Eyebrow } from "@/components/home/Eyebrow";
import { defaultLevelFor, useResidences } from "./residences-store";
import { chipDark, monoLabel, useAreaUnit } from "./shared";

const linkDark = "spec inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-alabaster/85 underline-offset-[6px] transition-colors hover:text-alabaster hover:underline";
const pickable = (r: PlanRoom) => !!(r.tourScene || r.studioRoom);
const planName = (id: string, label: string) => (id === "sky-villa-upper" ? "Mezzanine Loft" : id === "sky-villa-lower" ? "Main Level" : label);

/**
 * The navy drawing board. Left: the key plan of a floor (live status per residence,
 * choose one to select it). Right: the dimensioned plan of the chosen typology or
 * residence, turned to the residence's real orientation, with a north point; the Sky
 * Villa adds its mezzanine loft. Rooms that have a 360° scene or a Studio room are
 * clickable and open a strip with the room's size and both hand-offs.
 */
export function DraftingBay() {
  const area = useAreaUnit();
  const unitId = useResidences((s) => s.unit);
  const focus = useResidences((s) => s.focus);
  const level = useResidences((s) => s.level);
  const planIndex = useResidences((s) => s.planIndex);
  const roomId = useResidences((s) => s.room);
  const focusTypology = useResidences((s) => s.focusTypology);
  const setLevel = useResidences((s) => s.setLevel);
  const selectUnit = useResidences((s) => s.selectUnit);
  const setPlanIndex = useResidences((s) => s.setPlanIndex);
  const pickRoom = useResidences((s) => s.pickRoom);
  const [hovered, setHovered] = useState<string | null>(null);

  const unit = unitId ? getUnit(unitId) : undefined;
  const t = getTypology(unit?.typologyId ?? focus);
  const bayLevel = unit?.levelId ?? level ?? defaultLevelFor(t.id);
  const bayLevelInfo = getLevel(bayLevel);
  const slot = unit ? plateForLevel(unit.levelId)?.slots.find((s) => s.slot === unit.slot) : undefined;
  const rotation = slot?.rotation ?? 0;
  const plan = t.plans[Math.min(planIndex, t.plans.length - 1)];
  const room = plan.rooms.find((r) => r.id === roomId) ?? null;
  const onLevel = unitsOnLevel(bayLevel);

  const studioRoom = room?.studioRoom ?? t.studioRoom;
  const design = encodeDesign({ ...standardConfig, room: studioRoom, unitId: unit?.id ?? null });
  const subject = unit ? `Residence ${unit.code}` : `${t.name}, typical plan`;

  return (
    <section id="drafting-bay" data-tone="navy" aria-labelledby="bay-title" className="bg-navy-deep text-alabaster">
      <div className="mx-auto max-w-[1600px] px-5 py-24 md:px-10 md:py-32">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-6">
            <Eyebrow index="03" className="text-stone-muted">
              Drafting Bay
            </Eyebrow>
            <h2 id="bay-title" className="mt-8 font-display text-headline font-light tracking-display">
              Every room, drawn to the metre.
            </h2>
          </div>
          <div className="lg:col-span-6">
            <p className="max-w-md text-[15px] leading-relaxed text-alabaster/75 lg:ml-auto">
              Choose a floor and a residence on the key plan, then a room on its plan: each opens in the 360° tour or the Decor Studio.
            </p>
            <div role="group" aria-label="Typology on the drawing board" className="-mx-1 mt-6 flex gap-1.5 overflow-x-auto px-1 pb-1 lg:justify-end">
              {typologies.map((x) => (
                <button key={x.id} type="button" className={chipDark} aria-pressed={t.id === x.id} onClick={() => focusTypology(x.id)}>
                  {x.bhkLabel}
                  <span className="normal-case tracking-normal text-alabaster/60 max-sm:hidden">{x.name.replace(" Penthouse", "")}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-14 grid gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Key plan */}
          <div className="lg:col-span-5">
            <div className="flex items-baseline justify-between gap-4 border-b border-hairline-dark pb-3">
              <h3 className={cx(monoLabel, "text-alabaster")}>
                Key plan · {bayLevel} {bayLevelInfo.label}
              </h3>
              <span className={cx(monoLabel, "text-stone-muted")}>{onLevel.length} homes</span>
            </div>
            <div role="group" aria-label="Floor" className="-mx-1 mt-4 flex gap-1.5 overflow-x-auto px-1 pb-1">
              {[...RESIDENTIAL_LEVEL_IDS].reverse().map((id) => (
                <button key={id} type="button" className={cx(chipDark, "min-w-12")} aria-pressed={bayLevel === id} onClick={() => setLevel(id)}>
                  {id}
                </button>
              ))}
            </div>

            <div className="mt-5 border border-hairline-dark bg-navy-panel/60 p-3 sm:p-5">
              <PlatePlan
                levelId={bayLevel}
                selected={unit?.id ?? null}
                hovered={hovered}
                onHover={setHovered}
                onPick={(u) => selectUnit(u.id === unit?.id ? null : u.id)}
                title={`Key plan of ${bayLevelInfo.label} (${bayLevel}). Choose a residence to select it.`}
              />
            </div>

            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2" aria-label="Status key">
              {STATUS_ORDER.map((s) => (
                <li key={s} className={cx(monoLabel, "flex items-center gap-2 text-[9.5px] text-stone-muted")}>
                  <StatusSwatch status={s} />
                  {UNIT_STATUS_LABELS[s]}
                </li>
              ))}
            </ul>

            <dl className="mt-6 border-t border-hairline-dark text-[12.5px]">
              {(["B1", "B2"] as const).map((id) => (
                <div key={id} className="flex items-baseline justify-between gap-4 border-b border-hairline-dark py-3">
                  <dt className="spec w-10 shrink-0 text-stone-muted">{id}</dt>
                  <dd className="flex-1 text-alabaster/75">
                    {getLevel(id).summary}. <span className="text-stone-muted">Not residential.</span>
                  </dd>
                  {id === "B1" && (
                    <dd>
                      <Link href={exploreHref({ view: "level", level: "B1" })} className={linkDark}>
                        3D <ArrowUpRight className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
                      </Link>
                    </dd>
                  )}
                </div>
              ))}
            </dl>

            <SelectedResidence />
          </div>

          {/* Unit plan */}
          <div className="lg:col-span-7">
            <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-hairline-dark pb-3">
              <h3 className={cx(monoLabel, "text-alabaster")}>
                {subject} · {t.bhkLabel}
              </h3>
              {t.plans.length > 1 ? (
                <div role="group" aria-label="Plan level" className="flex gap-1.5">
                  {t.plans.map((p, i) => (
                    <button key={p.id} type="button" className={cx(chipDark, "h-8")} aria-pressed={plan.id === p.id} onClick={() => setPlanIndex(i)}>
                      {planName(p.id, p.label)}
                    </button>
                  ))}
                </div>
              ) : (
                <span className={cx(monoLabel, "text-stone-muted")}>{unit ? `Deck faces ${formatBearing(unit.facing)}` : "Deck to the north"}</span>
              )}
            </div>

            <div className="mt-5 border border-hairline-dark bg-navy-panel/60 p-2 sm:p-4">
              <PlanSvg
                plan={plan}
                rotation={rotation}
                dimensions
                highlight={room?.id ?? null}
                canPick={pickable}
                onPick={(r) => pickRoom(r.id)}
                pickLabel={(r) => `${r.label}, ${formatDimensions(r.rect.w, r.rect.d)}`}
                title={`Dimensioned plan: ${subject}, ${planName(plan.id, plan.label)}. Choose a room for its size and links.`}
              />
            </div>

            <div aria-live="polite" className="mt-4 min-h-[5.5rem] border border-hairline-dark px-4 py-4 sm:px-5">
              {room ? (
                <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
                  <div>
                    <p className="font-display text-2xl font-light">{room.label}</p>
                    <p className="spec mt-1 text-xs text-stone-muted">
                      {formatDimensions(room.rect.w, room.rect.d)} · {formatArea(sqmToSqft(rectArea(room.rect)), area)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-x-6 gap-y-3">
                    {room.tourScene && (
                      <Link href={exploreHref({ view: "scene", scene: room.tourScene })} className={linkDark}>
                        <Orbit className="size-3.5" strokeWidth={1.25} aria-hidden="true" /> Walk it in 360°
                      </Link>
                    )}
                    {room.studioRoom && (
                      <Link href={studioHref({ room: room.studioRoom, design })} className={linkDark}>
                        <SlidersHorizontal className="size-3.5" strokeWidth={1.25} aria-hidden="true" /> Dress it in the Studio
                      </Link>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-[13px] leading-relaxed text-stone-muted">Choose a room on the plan: its size appears here, with links into the 360° tour and the Decor Studio.</p>
              )}
            </div>

            <dl className="mt-6 grid grid-cols-2 border-t border-hairline-dark sm:grid-cols-5">
              {(
                [
                  ["Carpet", formatArea(t.carpetSqft, area)],
                  ["Deck", formatArea(t.deckSqft, area)],
                  ["Super built-up*", formatArea(t.superBuiltUpSqft, area)],
                  ["Ceiling", formatMetres(t.ceilingHeightM)],
                  ["Bed · Bath", `${t.bedrooms} · ${t.bathrooms}`],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="border-b border-hairline-dark py-3 pr-3 sm:border-r sm:pl-3 sm:first:pl-0 sm:last:border-r-0">
                  <dt className={cx(monoLabel, "text-[9.5px] text-stone-muted")}>{k}</dt>
                  <dd className="spec mt-1 text-[12.5px]">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 max-w-2xl text-[11px] leading-relaxed text-stone-muted">
              {t.id === "sky-villa"
                ? `Floor 05 penthouse: a double-height main level and a private mezzanine loft within the roof volume (loft floor ≈ +${formatMetres(MEZZANINE_HEIGHT_M)}). Indicative, pending the architect's sections.`
                : "The 360° tour and the Decor Studio walk the Sky Villa show residence; finishes and joinery are shared across every typology."}{" "}
              *Super built-up area is indicative (carpet area × loading). Plans are schematic, not for construction.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

/** The chosen residence: status, aspect, price and its next steps. */
function SelectedResidence() {
  const unitId = useResidences((s) => s.unit);
  const selectUnit = useResidences((s) => s.selectUnit);
  const hydrated = useSanctuaryStore((s) => s.hasHydrated);
  const compareIds = useSanctuaryStore((s) => s.compareUnitIds);
  const toggleCompareUnit = useSanctuaryStore((s) => s.toggleCompareUnit);
  const unit = unitId ? getUnit(unitId) : undefined;

  if (!unit) {
    return <p className="mt-6 border-l border-bronze pl-4 text-[13px] leading-relaxed text-stone-muted">No residence chosen. Pick one on the key plan, or from the ledger below.</p>;
  }
  const t = getTypology(unit.typologyId);
  const comparing = hydrated && compareIds.includes(unit.id);
  const full = hydrated && !comparing && compareIds.length >= MAX_COMPARE;

  return (
    <div className="mt-6 border border-hairline-dark p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className={cx(monoLabel, "text-stone-muted")}>
            {t.name} · {unit.levelId}
          </p>
          <p className="mt-2 font-display text-[2rem] leading-none font-light">Residence {unit.code}</p>
        </div>
        <StatusPill status={unit.status} />
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-3 text-[12px]">
        <div>
          <dt className={cx(monoLabel, "text-[9px] text-stone-muted")}>Faces</dt>
          <dd className="spec mt-1">{formatBearing(unit.facing)}</dd>
        </div>
        <div>
          <dt className={cx(monoLabel, "text-[9px] text-stone-muted")}>View</dt>
          <dd className="mt-1">{unit.view}</dd>
        </div>
        <div>
          <dt className={cx(monoLabel, "text-[9px] text-stone-muted")}>Indicative</dt>
          <dd className="spec mt-1">{unit.status === "sold" ? "Sold" : formatCrore(unit.priceInr)}</dd>
        </div>
      </dl>
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-hairline-dark pt-4">
        <button type="button" className={cx(chipDark, "h-8")} aria-pressed={comparing} disabled={!hydrated} onClick={() => toggleCompareUnit(unit.id)} title={full ? "Comparing three already: adding replaces the earliest." : undefined}>
          {comparing ? <Check className="size-3.5" strokeWidth={1.25} aria-hidden="true" /> : <Plus className="size-3.5" strokeWidth={1.25} aria-hidden="true" />}
          {comparing ? "Comparing" : "Compare"}
        </button>
        <Link href={inquireHref({ unit: unit.id, intent: "on-site" })} className={linkDark}>
          Arrange a viewing <ArrowUpRight className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
        </Link>
        <button type="button" className={cx(linkDark, "ml-auto")} onClick={() => selectUnit(null)}>
          Clear
        </button>
      </div>
    </div>
  );
}
