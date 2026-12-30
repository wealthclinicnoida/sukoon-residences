"use client";

import type { LevelId } from "@/data/ids";
import { availabilityOf, building, unitsOnLevel, type BuildingLevel } from "@/data/residences";
import { exteriorHotspots } from "@/data/tours";
import { cx } from "@/lib/cx";
import { useExploreStore } from "../explore-store";
import { StatusSwatch } from "../ui/plans";
import { eyebrow, panel, type Go } from "../ui/styles";

const TOP_FIRST = [...building.levels].reverse();

/** Short enough to sit on one line beside the status swatches in the 16rem rail. */
export function caption(level: BuildingLevel): string {
  if (level.use === "basement") return "Parking · EV bays · plant";
  if (level.use === "wellness") return "Arrival · spa · hydrotherapy";
  const a = availabilityOf(unitsOnLevel(level.id));
  return `${a.available} of ${a.total} available`;
}

/** Fuller wording for assistive tech and the hover title. */
export function description(level: BuildingLevel): string {
  if (level.use === "wellness") return "Arrival, spa club and hydrotherapy";
  if (level.use === "sky-villa") return `${caption(level)}, penthouse sky villas`;
  return caption(level);
}

/**
 * What choosing a level does, shared by the rail and the photoreal floor outlines:
 * residence levels open their floor plate; B1 and B2 open their exterior hotspot card.
 */
export function useChooseLevel(go: Go, current: LevelId | null) {
  const setHoverLevel = useExploreStore((s) => s.setHoverLevel);
  const setZone = useExploreStore((s) => s.setZone);
  const setHotspot = useExploreStore((s) => s.setHotspot);
  const flyTo = useExploreStore((s) => s.flyTo);

  return (level: BuildingLevel) => {
    setHoverLevel(null);
    if (level.use === "basement" || level.use === "wellness") {
      const zone = level.use === "basement" ? "basements" : "wellness-deck";
      const spot = exteriorHotspots.find((h) => h.zone === zone);
      if (current) go({ view: "exterior" });
      setZone(zone);
      if (spot) {
        setHotspot(spot.id);
        flyTo(spot.shot);
      }
      return;
    }
    go({ view: "level", level: level.id });
  };
}

/**
 * Aaroha-style level list. Hover or focus lights the floor in 3D; choosing a
 * residence level opens its live floor plate.
 */
export function LevelRail({ go, current }: { go: Go; current: LevelId | null }) {
  const setHoverLevel = useExploreStore((s) => s.setHoverLevel);
  const choose = useChooseLevel(go, current);

  return (
    <nav aria-label="Building levels" className={cx(panel, "pointer-events-auto w-[4.25rem] sm:w-64")}>
      <p className={cx(eyebrow, "hidden px-4 pt-4 pb-2 sm:block")}>Levels</p>
      <ul className="py-1">
        {TOP_FIRST.map((level) => {
          const units = unitsOnLevel(level.id);
          const active = current === level.id;
          return (
            <li key={level.id}>
              <button
                type="button"
                aria-current={active ? "true" : undefined}
                onClick={() => choose(level)}
                onPointerEnter={() => setHoverLevel(level.id)}
                onPointerLeave={() => setHoverLevel(null)}
                onFocus={() => setHoverLevel(level.id)}
                onBlur={() => setHoverLevel(null)}
                title={`${level.label} · ${description(level)}`}
                className="group flex w-full items-center gap-3 border-l-2 border-transparent px-3 py-2 text-left transition-colors duration-300 hover:bg-alabaster/5 aria-[current=true]:border-bronze aria-[current=true]:bg-bronze/10 sm:px-4"
              >
                <span className="spec w-7 text-[12px] text-bronze">{level.id}</span>
                <span className="hidden min-w-0 flex-1 sm:block">
                  <span className="block truncate text-[12px] text-alabaster">{level.label}</span>
                  <span className="spec block truncate text-[10px] text-stone-muted" aria-hidden="true">
                    {caption(level)}
                  </span>
                  <span className="sr-only">{description(level)}</span>
                </span>
                {units.length > 0 && (
                  <span className="hidden shrink-0 gap-1 sm:flex" aria-hidden="true">
                    {units.map((u) => (
                      <StatusSwatch key={u.id} status={u.status} className="size-2" />
                    ))}
                  </span>
                )}
                <span className="sr-only sm:hidden">
                  {level.id}, {level.label}, {description(level)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
