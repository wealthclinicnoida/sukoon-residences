"use client";

/**
 * Render View for the exterior: the agency's photoreal render in place of the Live 3D
 * orbit, with the same behaviour as the level rail. Each level is an SVG outline over the
 * image; hovering or focusing one lights the slab in translucent bronze and floats a glass
 * card ("Floor 05 · Sky Villas — Click to explore"); choosing it opens the floor plate and
 * the frame pushes in on that floor. The light mood switcher crossfades between the four
 * renders shot from one camera.
 *
 * Keyboard: Tab walks the levels top-down (same order as the rail), Enter opens one,
 * Escape lets go of the outline.
 */
import { motion } from "framer-motion";
import Link from "next/link";
import { useState, type KeyboardEvent, type MouseEvent } from "react";
import type { LevelId } from "@/data/ids";
import { building, getLevel, getUnit, type BuildingLevel } from "@/data/residences";
import { exteriorMoods, isolationZones } from "@/data/tours";
import { useMediaQuery } from "@/lib/hooks";
import { exteriorFloorRegions, exteriorRenderFor, exteriorRenderKeyOf, markRenderBroken, type RenderPoint } from "@/lib/renders";
import { exploreHref, type ExploreState } from "@/lib/routes";
import { cx } from "@/lib/cx";
import { useExploreStore } from "../explore-store";
import { caption, description, useChooseLevel } from "../panels/LevelRail";
import type { Go } from "../ui/styles";
import { RenderFrame, glassCard, type FramePush } from "./RenderFrame";

const TOP_FIRST = [...building.levels].reverse();

const ZONE_NAME: Record<BuildingLevel["zone"], string> = {
  "sky-villa": "Sky Villas",
  residences: "Residences",
  "wellness-deck": "Wellness Club",
  basements: "Parking & Plant",
};

function title(level: BuildingLevel) {
  return `${level.label} · ${ZONE_NAME[level.zone]}`;
}

function outline(points: readonly RenderPoint[]) {
  return points.map(([x, y]) => `${x},${y}`).join(" ");
}

/** Bounding-box centre: steadier than the vertex mean for outlines with clustered corners. */
function centre(points: readonly RenderPoint[]): RenderPoint {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
}

/** Where a level's card sits: centred over the outline, above it, or below it near the top of the frame. */
function anchor(points: readonly RenderPoint[]): { at: RenderPoint; below: boolean } {
  const ys = points.map((p) => p[1]);
  const top = Math.min(...ys);
  const below = top < 0.24;
  return { at: [centre(points)[0], below ? Math.max(...ys) : top], below };
}

export default function PhotorealExterior({ state, go, reducedMotion, calibrate }: { state: ExploreState; go: Go; reducedMotion: boolean; calibrate: boolean }) {
  const mood = useExploreStore((s) => s.mood);
  const hoverLevel = useExploreStore((s) => s.hoverLevel);
  const setHoverLevel = useExploreStore((s) => s.setHoverLevel);
  const zone = useExploreStore((s) => s.zone);
  const wide = useMediaQuery("(min-width: 1024px)");
  const [viaKeys, setViaKeys] = useState(false);

  const current: LevelId | null = state.view === "level" ? state.level : state.view === "unit" ? (getUnit(state.unitId)?.levelId ?? null) : null;
  const choose = useChooseLevel(go, current);
  const pick = exteriorRenderFor(mood);
  if (!pick) return null;

  const zoneLevels = zone === "all" ? [] : (isolationZones.find((z) => z.id === zone)?.levels ?? []);

  // A chosen floor: push in on it, sliding it clear of the floor-plate panel on wide screens.
  let push: FramePush | null = null;
  if (current) {
    const c = centre(exteriorFloorRegions[current]);
    push = { at: c, scale: 1.1, to: wide ? [0.32, c[1]] : c };
  }

  const onReady = () => {
    const s = useExploreStore.getState();
    s.setReady(true);
    s.setVeil(false);
  };
  const onFault = (image: Parameters<typeof markRenderBroken>[0]) => {
    markRenderBroken(image);
    useExploreStore.getState().noteRenderFault();
  };

  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key !== "Escape" || !(document.activeElement instanceof SVGElement)) return;
    e.preventDefault();
    document.activeElement.blur();
    setHoverLevel(null);
  };

  const card = hoverLevel && hoverLevel !== current ? getLevel(hoverLevel) : null;
  const shownMood = exteriorMoods.find((m) => exteriorRenderKeyOf[m.id] === pick.key);

  return (
    <RenderFrame
      image={pick.image}
      fit="cover"
      span={0.56}
      push={push}
      reducedMotion={reducedMotion}
      calibrate={calibrate}
      sizes="(max-width: 639px) 180vw, 100vw"
      className="bg-navy-deep max-sm:top-[132px] max-sm:bottom-[15.5rem]"
      onReady={onReady}
      onFault={onFault}
    >
      <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="absolute inset-0 size-full" onKeyDown={onKeyDown} aria-label="Building levels on the render">
        {TOP_FIRST.map((level) => {
          const points = exteriorFloorRegions[level.id];
          const href = level.use === "basement" || level.use === "wellness" ? exploreHref({ view: "exterior" }) : exploreHref({ view: "level", level: level.id });
          const look = current === level.id ? "current" : hoverLevel === level.id ? "hover" : zoneLevels.includes(level.id) ? "zone" : calibrate ? "calibrate" : "idle";
          const onClick = (e: MouseEvent<SVGAElement | HTMLAnchorElement>) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            choose(level);
          };
          return (
            <Link
              key={level.id}
              href={href}
              prefetch={false}
              scroll={false}
              onClick={onClick}
              onPointerEnter={() => {
                setViaKeys(false);
                setHoverLevel(level.id);
              }}
              onPointerLeave={() => setHoverLevel(null)}
              onFocus={(e) => {
                setViaKeys(e.currentTarget.matches(":focus-visible"));
                setHoverLevel(level.id);
              }}
              onBlur={() => setHoverLevel(null)}
              aria-label={`${title(level)}. ${description(level)}.`}
              aria-current={current === level.id ? "true" : undefined}
              className="group cursor-pointer outline-none"
            >
              <polygon
                points={outline(points)}
                data-look={look}
                vectorEffect="non-scaling-stroke"
                className={cx(
                  "fill-transparent stroke-transparent transition-[fill,stroke] duration-500 ease-architectural",
                  "data-[look=hover]:fill-bronze/35 data-[look=hover]:stroke-alabaster/90",
                  "data-[look=current]:fill-bronze/30 data-[look=current]:stroke-bronze data-[look=current]:[stroke-width:1.5px]",
                  "data-[look=zone]:fill-alabaster/12 data-[look=zone]:stroke-alabaster/50",
                  "data-[look=calibrate]:stroke-alabaster/60",
                  "group-focus-visible:stroke-bronze group-focus-visible:[stroke-width:2px]",
                )}
              />
            </Link>
          );
        })}
      </svg>

      {card && <LevelCard key={card.id} level={card} place={anchor(exteriorFloorRegions[card.id])} viaKeys={viaKeys} reducedMotion={reducedMotion} />}

      {!pick.exact && (
        <p className={cx(glassCard, "spec pointer-events-none bg-navy-deep/60 absolute bottom-[4%] left-1/2 -translate-x-1/2 px-3 py-1.5 text-[10px] uppercase tracking-[0.18em]")}>
          Render shown at {shownMood?.label ?? "another light"}
        </p>
      )}
    </RenderFrame>
  );
}

function LevelCard({
  level,
  place,
  viaKeys,
  reducedMotion,
}: {
  level: BuildingLevel;
  place: { at: RenderPoint; below: boolean };
  viaKeys: boolean;
  reducedMotion: boolean;
}) {
  const { at, below } = place;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute"
      style={{ left: `${at[0] * 100}%`, top: `${at[1] * 100}%`, transform: below ? "translate(-50%, 14px)" : "translate(-50%, calc(-100% - 14px))" }}
    >
      <motion.div
        className={cx(glassCard, "w-max max-w-[17rem] bg-navy-deep/60 px-4 py-3")}
        initial={reducedMotion ? false : { opacity: 0, y: below ? -6 : 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        <p className="font-display text-[1.2rem] leading-tight font-light">{title(level)}</p>
        <p className="spec mt-1 text-[10px] text-alabaster/70">{caption(level)}</p>
        <p className="spec mt-2 text-[10px] uppercase tracking-[0.2em] text-bronze">{viaKeys ? "Press Enter to explore" : "Click to explore"} →</p>
      </motion.div>
    </div>
  );
}
