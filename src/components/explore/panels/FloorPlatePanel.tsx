"use client";

import { ChevronDown, ChevronUp, X } from "lucide-react";
import { useState } from "react";
import type { LevelId } from "@/data/ids";
import { availabilityOf, getLevel, getTypology, inventoryNote, residentialLevels, UNIT_STATUS_LABELS, unitsOnLevel } from "@/data/residences";
import { exteriorHotspots } from "@/data/tours";
import { formatBearing, formatCrore, formatLevel } from "@/lib/format";
import { cx } from "@/lib/cx";
import { useExploreStore } from "../explore-store";
import { PlatePlan, STATUS_ORDER, StatusPill, StatusSwatch } from "../ui/plans";
import { eyebrow, iconButton, panel, type Go } from "../ui/styles";

const COUNT_KEY = { available: "available", reserved: "reserved", "private-release": "privateRelease", sold: "sold" } as const;

/** Amenity levels have no homes; they open as an information card with a link back to 3D. */
function AmenityLevel({ levelId, go }: { levelId: LevelId; go: Go }) {
  const level = getLevel(levelId);
  const setZone = useExploreStore((s) => s.setZone);
  const setHotspot = useExploreStore((s) => s.setHotspot);
  const flyTo = useExploreStore((s) => s.flyTo);
  const zone = level.use === "courtyard" ? "courtyard" : level.use === "wellness" ? "wellness-deck" : "sky-villa";
  const spot = exteriorHotspots.find((h) => h.zone === zone);
  return (
    <div className="space-y-5 px-5 pb-6">
      <p className="text-[14px] leading-relaxed text-alabaster/85">
        {level.id === "L8"
          ? "The upper level of each Sky Villa duplex: the master sanctuary, spa bathroom and meditation alcove. The villas are listed on Level 07."
          : (spot?.caption ?? level.label)}
      </p>
      <div className="flex flex-wrap gap-2">
        {level.id === "L8" ? (
          <>
            <button type="button" className={cx(iconButton, "w-auto px-4 text-[11px] uppercase tracking-[0.18em]")} onClick={() => go({ view: "level", level: "L7" })}>
              Sky Villas on Level 07
            </button>
            <button type="button" className={cx(iconButton, "w-auto px-4 text-[11px] uppercase tracking-[0.18em]")} onClick={() => go({ view: "cutaway", level: "sky-villa-upper" })}>
              Open the cutaway
            </button>
          </>
        ) : (
          <button
            type="button"
            className={cx(iconButton, "w-auto px-4 text-[11px] uppercase tracking-[0.18em]")}
            onClick={() => {
              go({ view: "exterior" });
              setZone(zone);
              if (spot) {
                setHotspot(spot.id);
                flyTo(spot.shot);
              }
            }}
          >
            Show in 3D
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Floor plate for one level (Aaroha flow): live availability, a clickable plate
 * coloured by status, and the unit list. Choosing a home opens its unit card.
 */
export function FloorPlatePanel({ levelId, go }: { levelId: LevelId; go: Go }) {
  const level = getLevel(levelId);
  const units = unitsOnLevel(levelId);
  const counts = availabilityOf(units);
  const [hovered, setHovered] = useState<string | null>(null);
  const order = residentialLevels.map((l) => l.id);
  const i = order.indexOf(levelId);
  const above = i > 0 ? order[i - 1] : null;
  const below = i >= 0 && i < order.length - 1 ? order[i + 1] : null;

  return (
    <aside aria-labelledby="plate-title" className={cx(panel, "pointer-events-auto flex max-h-full flex-col overflow-hidden")}>
      <header className="flex items-start justify-between gap-4 border-b border-hairline-dark px-5 pt-5 pb-4">
        <div>
          <p className={eyebrow}>Floor plate · Level {formatLevel(level.index)}</p>
          <h2 id="plate-title" className="mt-2 font-display text-[1.9rem] leading-none font-light">
            {level.label}
          </h2>
        </div>
        <div className="flex gap-1.5">
          {i >= 0 && (
            <>
              <button type="button" className={iconButton} disabled={!above} onClick={() => above && go({ view: "level", level: above })} aria-label="Level above">
                <ChevronUp className="size-4" strokeWidth={1.25} aria-hidden="true" />
              </button>
              <button type="button" className={iconButton} disabled={!below} onClick={() => below && go({ view: "level", level: below })} aria-label="Level below">
                <ChevronDown className="size-4" strokeWidth={1.25} aria-hidden="true" />
              </button>
            </>
          )}
          <button type="button" className={iconButton} onClick={() => go({ view: "exterior" })} aria-label="Close floor plate">
            <X className="size-4" strokeWidth={1.25} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" data-lenis-prevent>
        {units.length === 0 ? (
          <div className="pt-5">
            <AmenityLevel levelId={levelId} go={go} />
          </div>
        ) : (
          <>
            <ul className="flex flex-wrap gap-x-5 gap-y-2 px-5 pt-4" aria-label="Availability on this level">
              {STATUS_ORDER.map((status) => (
                <li key={status} className="spec flex items-center gap-2 text-[11px] text-alabaster/85">
                  <StatusSwatch status={status} />
                  {UNIT_STATUS_LABELS[status]}
                  <span className="text-stone-muted">{counts[COUNT_KEY[status]]}</span>
                </li>
              ))}
            </ul>
            <div className="px-5 pt-4">
              <PlatePlan levelId={levelId} hovered={hovered} onHover={setHovered} onPick={(u) => go({ view: "unit", unitId: u.id })} title={`${level.label} floor plate`} />
            </div>
            <ul className="mt-4 border-t border-hairline-dark">
              {units.map((u) => {
                const t = getTypology(u.typologyId);
                return (
                  <li key={u.id} className="border-b border-hairline-dark">
                    <button
                      type="button"
                      onClick={() => go({ view: "unit", unitId: u.id })}
                      onPointerEnter={() => setHovered(u.id)}
                      onPointerLeave={() => setHovered(null)}
                      onFocus={() => setHovered(u.id)}
                      onBlur={() => setHovered(null)}
                      data-hover={hovered === u.id ? "true" : undefined}
                      className="grid w-full grid-cols-[4.5rem_1fr_auto] items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-alabaster/5 data-[hover=true]:bg-alabaster/5"
                    >
                      <span className="spec text-[15px] text-alabaster">{u.code}</span>
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] text-alabaster">
                          {t.name} · {t.bhkLabel}
                        </span>
                        <span className="spec block truncate text-[10px] text-stone-muted">
                          {formatBearing(u.facing)} · {u.view} · {u.status === "sold" ? "Sold" : `from ${formatCrore(u.priceInr)}`}
                        </span>
                      </span>
                      <StatusPill status={u.status} />
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="px-5 py-4 text-[11px] leading-relaxed text-stone-muted">{inventoryNote.note}</p>
          </>
        )}
      </div>
    </aside>
  );
}
