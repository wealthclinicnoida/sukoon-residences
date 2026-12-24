"use client";

import { ArrowLeft, ArrowUpRight } from "lucide-react";
import type { CutawayLevelId } from "@/data/ids";
import { rectArea } from "@/data/types";
import { cutawayLevels } from "@/data/tours";
import { formatDimensions } from "@/lib/format";
import { cx } from "@/lib/cx";
import { useExploreStore } from "../explore-store";
import { planFor, tourRooms } from "../residence/layout";
import { PlanSvg } from "../ui/plans";
import { eyebrow, panel, quietLink, type Go } from "../ui/styles";

/**
 * Rehan-style floor picker for the show residence. Rooms with a 360° scene are
 * listed first; hovering a row tints the room in the cutaway, choosing it flies in.
 */
export function CutawayPanel({ level, go }: { level: CutawayLevelId; go: Go }) {
  const hover = useExploreStore((s) => s.hoverRoom);
  const setHover = useExploreStore((s) => s.setHoverRoom);
  const plan = planFor(level);
  const tourable = tourRooms(level);
  const other = plan.rooms.filter((r) => !tourable.includes(r) && r.kind !== "service" && r.kind !== "void" && rectArea(r.rect) >= 6);

  return (
    <aside aria-labelledby="cutaway-title" className={cx(panel, "pointer-events-auto flex max-h-full w-full flex-col overflow-hidden")}>
      <header className="border-b border-hairline-dark px-5 pt-4 pb-4">
        <button type="button" className={quietLink} onClick={() => go({ view: "exterior" })}>
          <ArrowLeft className="size-3.5" strokeWidth={1.25} aria-hidden="true" /> Exterior
        </button>
        <p className={cx(eyebrow, "mt-4")}>Sky Villa · Show residence</p>
        <h2 id="cutaway-title" className="mt-2 font-display text-[1.9rem] leading-none font-light">
          The cutaway
        </h2>
      </header>

      <div role="group" aria-label="Floor" className="grid grid-cols-2 border-b border-hairline-dark">
        {cutawayLevels.map((l) => (
          <button
            key={l.id}
            type="button"
            aria-pressed={level === l.id}
            onClick={() => go({ view: "cutaway", level: l.id })}
            className="border-r border-hairline-dark px-5 py-3 text-left transition-colors last:border-r-0 hover:bg-alabaster/5 aria-pressed:bg-bronze/12"
          >
            <span className="block text-[13px] text-alabaster">{l.label}</span>
            <span className="spec block text-[10px] uppercase tracking-[0.2em] text-bronze">{l.mood}</span>
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" data-lenis-prevent>
        <div className="hidden px-5 pt-4 md:block">
          <PlanSvg
            plan={plan}
            title={`${plan.label} plan`}
            compact
            highlight={hover}
            canPick={(r) => tourable.includes(r)}
            onPick={(r) => r.tourScene && go({ view: "scene", scene: r.tourScene })}
            pickLabel={(r) => `Enter the ${r.label} in 360°`}
          />
        </div>
        <p className={cx(eyebrow, "px-5 pt-4")}>In 360°</p>
        <ul className="mt-2 border-t border-hairline-dark">
          {tourable.map((room) => (
            <li key={room.id} className="border-b border-hairline-dark">
              <button
                type="button"
                onClick={() => room.tourScene && go({ view: "scene", scene: room.tourScene })}
                onPointerEnter={() => setHover(room.id)}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(room.id)}
                onBlur={() => setHover(null)}
                data-hover={hover === room.id ? "true" : undefined}
                className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left transition-colors hover:bg-alabaster/5 data-[hover=true]:bg-alabaster/5"
              >
                <span>
                  <span className="block text-[13px] text-alabaster">{room.label}</span>
                  <span className="spec block text-[10px] text-stone-muted">{formatDimensions(room.rect.w, room.rect.d)}</span>
                </span>
                <span className="spec inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-bronze">
                  Enter <ArrowUpRight className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className={cx(eyebrow, "px-5 pt-5")}>Also on this level</p>
        <ul className="spec px-5 pt-2 pb-5 text-[11px] text-alabaster/75">
          {other.map((r) => (
            <li key={r.id} className="flex justify-between gap-3 py-1">
              <span>{r.label}</span>
              <span className="text-stone-muted">{formatDimensions(r.rect.w, r.rect.d)}</span>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
