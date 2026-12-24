"use client";

/**
 * /explore: one WebGL stage plus DOM chrome, driven entirely by the URL.
 *
 *   /explore                      exterior orbit (Mode A)
 *   ?level=F3                     floor plate over the exterior, floor isolated
 *   ?unit=302                     unit card + dimensioned plan
 *   ?cutaway=sky-villa-lower      isometric cutaway of the show residence
 *   ?scene=living-pavilion        room-by-room 360° tour (Mode B)
 *
 * Navigation inside the page uses history.pushState, which Next.js syncs with
 * useSearchParams, so every view is shareable and Back/Forward work. When the
 * scene itself changes, a short navy veil covers the swap; the stage lifts it once
 * the new scene has drawn (with a safety timeout here).
 *
 * The stage is next/dynamic with ssr: false, so three.js never reaches the server
 * bundle or this chunk. Every panel keeps working if WebGL is unavailable.
 */
import { Building2, Layers, Orbit, RotateCcw } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, type MouseEvent } from "react";
import type { TourSceneId } from "@/data/ids";
import { getLevel, getUnit } from "@/data/residences";
import { cutawayLevels, getTourScene, guidedTourOrder, tourScenes } from "@/data/tours";
import type { AssetSlotId } from "@/lib/assets";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { parseExploreParams } from "@/lib/route-params";
import { exploreHref, type ExploreState } from "@/lib/routes";
import { useTextureProgress } from "@/lib/texture-progress";
import { cx } from "@/lib/cx";
import { PauseBrackets } from "@/components/brand/PauseBrackets";
import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { cta } from "@/components/ui/cta";
import { useExploreStore } from "./explore-store";
import { CutawayPanel } from "./panels/CutawayPanel";
import { ExteriorControls, HotspotCard } from "./panels/ExteriorControls";
import { FloorPlatePanel } from "./panels/FloorPlatePanel";
import { LevelRail } from "./panels/LevelRail";
import { TourHud } from "./panels/TourHud";
import { UnitCard } from "./panels/UnitCard";
import { modeOf, stageKey, type ExploreMode } from "./stage-key";
import { BackdropCredit } from "./ui/BackdropCredit";
import { eyebrow, panel, type Go } from "./ui/styles";

const ExploreStage = dynamic(() => import("./ExploreStage"), { ssr: false });

/** Matches .explore-veil's transition in globals.css. */
const VEIL_MS = 380;
/** Never leave the veil down longer than this, whatever the stage reports. */
const VEIL_SAFETY_MS = 3000;

function cutawayLabel(level: string) {
  return cutawayLevels.find((l) => l.id === level)?.label ?? "";
}

function describe(state: ExploreState): { announce: string; stage: string } {
  const orbit = "Drag to orbit, scroll or pinch to zoom, right-drag or two fingers to pan.";
  switch (state.view) {
    case "exterior":
      return { announce: "Exterior view of Sukoon Residences", stage: `3D model of Sukoon Residences. ${orbit}` };
    case "level":
      return { announce: `${state.level} · ${getLevel(state.level).label} floor plate`, stage: `3D model with ${state.level} isolated. ${orbit}` };
    case "unit": {
      const unit = getUnit(state.unitId);
      return { announce: `Residence ${unit?.code ?? ""}`, stage: `3D model with residence ${unit?.code ?? ""}'s level isolated. ${orbit}` };
    }
    case "cutaway":
      return {
        announce: `Sky Villa cutaway, ${cutawayLabel(state.level)}`,
        stage: `Cutaway of the Sky Villa ${cutawayLabel(state.level)}. Drag to rotate; choose a room to enter it in 360°.`,
      };
    case "scene": {
      const scene = getTourScene(state.scene);
      return { announce: `360° tour: ${scene.name}`, stage: `360° view of the ${scene.name}. Drag or use the arrow keys to look around; plus and minus to zoom.` };
    }
  }
}

/* ---------------- Mode tabs ---------------- */

function ModeTabs({ state, go }: { state: ExploreState; go: Go }) {
  const mode = modeOf(state);
  const level = state.view === "scene" ? getTourScene(state.scene).level : state.view === "cutaway" ? state.level : "sky-villa-lower";
  const scene: TourSceneId =
    state.view === "scene" ? state.scene : state.view === "cutaway" ? (tourScenes.find((s) => s.level === state.level)?.id ?? guidedTourOrder[0]) : guidedTourOrder[0];
  const tabs: { mode: ExploreMode; label: string; Icon: typeof Building2; target: ExploreState }[] = [
    { mode: "exterior", label: "Exterior", Icon: Building2, target: { view: "exterior" } },
    { mode: "cutaway", label: "Cutaway", Icon: Layers, target: { view: "cutaway", level } },
    { mode: "scene", label: "360° Tour", Icon: Orbit, target: { view: "scene", scene } },
  ];
  const here = exploreHref(state);

  return (
    <nav aria-label="Explore views" className={cx(panel, "pointer-events-auto flex")}>
      {tabs.map(({ mode: m, label, Icon, target }) => {
        const href = exploreHref(target);
        const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
          e.preventDefault();
          if (href !== here) go(target);
        };
        return (
          <Link
            key={m}
            href={href}
            prefetch={false}
            scroll={false}
            onClick={onClick}
            aria-current={mode === m ? "page" : undefined}
            className="spec inline-flex h-10 items-center gap-2 border-r border-hairline-dark px-3 text-[10px] uppercase tracking-[0.18em] text-alabaster/80 transition-colors last:border-r-0 hover:text-alabaster aria-[current=page]:bg-bronze/15 aria-[current=page]:text-alabaster sm:px-4"
          >
            <Icon className="size-4" strokeWidth={1.25} aria-hidden="true" />
            <span className="max-sm:sr-only">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/* ---------------- Loader and fallback ---------------- */

function StageLoader({ show }: { show: boolean }) {
  const { requested, completed } = useTextureProgress();
  return (
    <div
      aria-hidden="true"
      className={cx(
        "pointer-events-none absolute inset-0 z-[15] grid place-items-center bg-navy-deep transition-opacity duration-700 ease-architectural",
        show ? "opacity-100" : "opacity-0",
      )}
    >
      <div className="flex flex-col items-center gap-5 text-center">
        <PauseBrackets className="text-[1.75rem] text-bronze motion-safe:animate-pulse" gap="1.6em" />
        <p className={eyebrow}>Preparing the residence</p>
        <p className="spec h-4 text-[10px] text-stone-muted">{requested > 0 ? `Materials ${Math.min(completed, requested)} / ${requested}` : "Raising the building"}</p>
      </div>
    </div>
  );
}

function StageFallback({ state, failure }: { state: ExploreState; failure: "lost" | "error" }) {
  const retry = useExploreStore((s) => s.retry);
  const slot: AssetSlotId = state.view === "scene" ? getTourScene(state.scene).thumbnail : state.view === "cutaway" ? "typology-sky-villa" : "hero";
  const lost = failure === "lost";
  return (
    <div className="absolute inset-0 z-[5]">
      <ArchitecturalPlate slot={slot} fill decorative />
      <div className="absolute inset-0 bg-navy-deep/72" />
      <section
        aria-labelledby="fallback-title"
        role="alert"
        className={cx(panel, "absolute inset-x-4 top-[140px] mx-auto max-w-[27rem] p-6 md:top-1/2 md:-translate-y-1/2")}
      >
        <p className={eyebrow}>{lost ? "3D view paused" : "3D view unavailable"}</p>
        <h2 id="fallback-title" className="mt-3 font-display text-[1.75rem] leading-tight font-light">
          {lost ? "The graphics view was reset" : "This browser couldn't start the 3D view"}
        </h2>
        <p className="mt-3 text-[13px] leading-relaxed text-alabaster/85">
          {lost
            ? "Your device reclaimed the 3D view, which can happen when many tabs use graphics at once."
            : "WebGL may be switched off or unsupported here."}{" "}
          Floor plates, unit cards and plans still work.
        </p>
        <button type="button" onClick={retry} className={cx(cta.light, "mt-5")}>
          <RotateCcw className="size-4" strokeWidth={1.25} aria-hidden="true" /> Reload 3D view
        </button>
      </section>
    </div>
  );
}

/* ---------------- App ---------------- */

export function ExploreApp() {
  const params = useSearchParams();
  const state = useMemo(() => parseExploreParams(params), [params]);
  const reduced = usePrefersReducedMotion();
  const key = stageKey(state);
  const mode = modeOf(state);

  const veil = useExploreStore((s) => s.veil);
  const ready = useExploreStore((s) => s.ready);
  const failure = useExploreStore((s) => s.failure);
  const hotspotOpen = useExploreStore((s) => s.hotspot !== null);
  const pending = useRef<number | null>(null);

  const go = useCallback<Go>(
    (next) => {
      const href = exploreHref(next);
      if (pending.current !== null) {
        window.clearTimeout(pending.current);
        pending.current = null;
      }
      if (`${window.location.pathname}${window.location.search}` === href) return;
      const prev = parseExploreParams(new URLSearchParams(window.location.search));
      const store = useExploreStore.getState();
      if (next.view !== "scene" && store.guided) store.setGuided(false);
      // Fade only when the 3D scene itself changes; a cutaway floor switch glides instead.
      const sceneChanges = stageKey(prev) !== stageKey(next) && !(modeOf(prev) === "cutaway" && modeOf(next) === "cutaway");
      if (!sceneChanges || reduced || store.failure) {
        window.history.pushState(null, "", href);
        return;
      }
      store.setVeil(true);
      pending.current = window.setTimeout(() => {
        pending.current = null;
        window.history.pushState(null, "", href);
      }, VEIL_MS);
    },
    [reduced],
  );

  useEffect(
    () => () => {
      if (pending.current !== null) window.clearTimeout(pending.current);
    },
    [],
  );

  // Never strand the visitor behind the veil.
  useEffect(() => {
    if (!veil) return;
    const t = window.setTimeout(() => useExploreStore.getState().setVeil(false), VEIL_SAFETY_MS);
    return () => window.clearTimeout(t);
  }, [veil]);

  // Pins, hotspot cards and room hovers belong to the scene they were opened in (also on Back/Forward).
  useEffect(() => {
    const s = useExploreStore.getState();
    s.setPin(null);
    s.setHotspot(null);
    s.setHoverRoom(null);
    if (!key.startsWith("scene:") && s.guided) s.setGuided(false);
  }, [key]);

  // Escape closes the innermost transient layer.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const s = useExploreStore.getState();
      if (s.pin) s.setPin(null);
      else if (s.hotspot) s.setHotspot(null);
      else if (s.guided) s.setGuided(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const { announce, stage } = describe(state);
  const panelOpen = state.view === "level" || state.view === "unit";
  const railLevel = state.view === "level" ? state.level : state.view === "unit" ? (getUnit(state.unitId)?.levelId ?? null) : null;

  return (
    <div data-tone="navy" className="relative h-svh overflow-hidden bg-navy-deep text-alabaster">
      <h1 className="sr-only">Explore Sukoon Residences in 3D</h1>

      <div
        className="absolute inset-0 z-0 focus-visible:outline-offset-[-3px]"
        role="application"
        aria-roledescription="3D view"
        aria-label={stage}
        tabIndex={0}
        data-stage="true"
      >
        <ExploreStage state={state} go={go} reducedMotion={reduced} />
      </div>

      {failure && <StageFallback state={state} failure={failure} />}
      <div aria-hidden="true" className="explore-veil absolute inset-0 z-10 bg-navy-deep" data-on={veil && !failure ? "true" : "false"} />
      <StageLoader show={!ready && !failure} />

      <div className="pointer-events-none absolute inset-0 z-20">
        <div className="pointer-events-none absolute top-[88px] left-4 sm:left-6">
          <ModeTabs state={state} go={go} />
        </div>

        {mode === "exterior" && (
          <>
            <div
              className={cx(
                "pointer-events-none absolute top-[88px] right-4 max-h-[calc(100svh-88px-15rem)] overflow-y-auto sm:top-1/2 sm:right-6 sm:max-h-[calc(100svh-176px)] sm:-translate-y-1/2",
                panelOpen && "max-lg:hidden",
              )}
            >
              <LevelRail go={go} current={railLevel} />
            </div>

            <div
              className={cx(
                "pointer-events-none absolute bottom-4 left-4 flex w-[min(25rem,calc(100vw-2rem))] flex-col gap-3 sm:bottom-6 sm:left-6",
                panelOpen && "max-xl:hidden",
              )}
            >
              <HotspotCard go={go} />
              <div className={cx(hotspotOpen && "max-sm:hidden")}>
                <ExteriorControls />
              </div>
            </div>

            {/* Clear of the controls (bottom-left) and, with a panel open, below the level rail. */}
            {!failure && <BackdropCredit className={cx("absolute right-6 bottom-6", panelOpen ? "max-w-[14rem] max-lg:hidden" : "max-md:hidden")} />}

            {panelOpen && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 flex max-h-[64svh] flex-col lg:inset-x-auto lg:top-[88px] lg:right-[16.5rem] lg:bottom-6 lg:max-h-none lg:w-[26rem]">
                {state.view === "level" ? (
                  <FloorPlatePanel key={state.level} levelId={state.level} go={go} />
                ) : (
                  <UnitCard key={state.unitId} unitId={state.unitId} go={go} />
                )}
              </div>
            )}
          </>
        )}

        {state.view === "cutaway" && (
          <>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex max-h-[46svh] flex-col md:inset-x-auto md:top-[140px] md:bottom-6 md:left-6 md:max-h-none md:w-[22rem]">
              <CutawayPanel level={state.level} go={go} />
            </div>
            {/* The panel is the left column from tablets up, so the bottom-right corner is clear. */}
            {!failure && <BackdropCredit className="absolute right-6 bottom-6 max-md:hidden" />}
          </>
        )}

        {/* Scene mode stacks its desktop credit above the room strip (TourHud). */}
        {state.view === "scene" && <TourHud sceneId={state.scene} go={go} credit={!failure} />}

        {/* Phones and small tablets: under the view tabs, where no panel, rail or strip reaches. */}
        {!failure && <BackdropCredit className={cx("absolute top-[136px] left-4 max-w-[15rem]", mode === "exterior" && panelOpen ? "lg:hidden" : "md:hidden")} />}
      </div>

      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </div>
  );
}
