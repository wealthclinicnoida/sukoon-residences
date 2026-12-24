"use client";

/**
 * /studio: the Decor Studio. One WebGL stage (the same show residence as the
 * /explore tour) beside the inspector.
 *
 *   /studio                      the visitor's current design (persisted)
 *   ?room=master-suite           open a room
 *   ?d=<code>                    load a shared design (one undo step)
 *
 * The address is read once the saved designs have rehydrated: a valid code loads
 * into the store, an unreadable one leaves the current design and says so. The
 * address then settles to /studio?room=… (history.replaceState, which Next.js
 * syncs with useSearchParams) and follows room changes; share links are made
 * explicitly, so editing never floods history and undo/redo stays intact.
 *
 * The stage is next/dynamic with ssr: false: three.js never reaches this chunk.
 */
import { RotateCcw } from "lucide-react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { cameraPresetLabels, getStudioRoom, type CameraPresetId } from "@/data/customizer";
import type { StudioRoomId } from "@/data/ids";
import { getUnit } from "@/data/residences";
import { decodeDesign, encodeDesign } from "@/lib/design-code";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { parseStudioRoom } from "@/lib/route-params";
import { studioHref } from "@/lib/routes";
import { useTextureProgress } from "@/lib/texture-progress";
import { cx } from "@/lib/cx";
import { useSanctuaryStore } from "@/store/useSanctuaryStore";
import { PauseBrackets } from "@/components/brand/PauseBrackets";
import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { cta } from "@/components/ui/cta";
import { BackdropCredit } from "@/components/explore/ui/BackdropCredit";
import { eyebrow, panel } from "@/components/explore/ui/styles";
import { StudioInspector } from "./StudioInspector";
import { SPLIT_MAX, SPLIT_MIN, useStudioStore } from "./studio-store";

const StudioStage = dynamic(() => import("./StudioStage"), { ssr: false });

/** Matches .explore-veil's transition in globals.css. */
const VEIL_MS = 380;
const VEIL_SAFETY_MS = 3000;
const NOTICE_MS = 4200;

const PRESETS = Object.keys(cameraPresetLabels) as CameraPresetId[];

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
        <p className={eyebrow}>Dressing the residence</p>
        <p className="spec h-4 text-[10px] text-stone-muted">{requested > 0 ? `Materials ${Math.min(completed, requested)} / ${requested}` : "Laying the floors"}</p>
      </div>
    </div>
  );
}

function StageFallback({ failure }: { failure: "lost" | "error" }) {
  const retry = useStudioStore((s) => s.retry);
  const lost = failure === "lost";
  return (
    <div className="absolute inset-0 z-[5]">
      <ArchitecturalPlate slot="typology-sky-villa" fill decorative />
      <div className="absolute inset-0 bg-navy-deep/72" />
      <section aria-labelledby="studio-fallback-title" role="alert" className={cx(panel, "absolute inset-x-4 top-6 mx-auto max-w-[26rem] p-6 md:top-1/2 md:-translate-y-1/2")}>
        <p className={eyebrow}>{lost ? "3D view paused" : "3D view unavailable"}</p>
        <h2 id="studio-fallback-title" className="mt-3 font-display text-[1.75rem] leading-tight font-light">
          {lost ? "The graphics view was reset" : "This browser couldn't start the 3D view"}
        </h2>
        <p className="mt-3 text-[13px] leading-relaxed text-alabaster/85">
          {lost
            ? "Your device reclaimed the 3D view, which can happen when many tabs use graphics at once."
            : "WebGL may be switched off or unsupported here."}{" "}
          Every finish, the estimate, saving, sharing and the dossier still work from the panel.
        </p>
        <button type="button" onClick={retry} className={cx(cta.light, "mt-5")}>
          <RotateCcw className="size-4" strokeWidth={1.25} aria-hidden="true" /> Reload 3D view
        </button>
      </section>
    </div>
  );
}

/* ---------------- Camera bar ---------------- */

function CameraBar() {
  const active = useStudioStore((s) => s.activePreset);
  const goToPreset = useStudioStore((s) => s.goToPreset);
  return (
    <div role="group" aria-label="Camera" className={cx(panel, "pointer-events-auto flex max-w-full overflow-x-auto")} data-lenis-prevent>
      {PRESETS.map((id) => (
        <button
          key={id}
          type="button"
          aria-pressed={active === id}
          onClick={() => goToPreset(id)}
          className="spec h-10 shrink-0 border-r border-hairline-dark px-3 text-[10px] uppercase tracking-[0.16em] whitespace-nowrap text-alabaster/80 transition-colors last:border-r-0 hover:text-alabaster aria-pressed:bg-bronze/15 aria-pressed:text-alabaster sm:px-4"
        >
          {cameraPresetLabels[id]}
        </button>
      ))}
    </div>
  );
}

/* ---------------- Compare divider ---------------- */

function CompareOverlay() {
  const split = useStudioStore((s) => s.split);
  const setSplit = useStudioStore((s) => s.setSplit);
  const against = useStudioStore((s) => s.against);
  const saved = useSanctuaryStore((s) => s.savedDesigns);
  const leftLabel = against.kind === "saved" ? (saved.find((d) => d.id === against.id)?.name ?? "Sukoon Standard") : "Sukoon Standard";
  const track = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const fromPointer = (clientX: number) => {
    const el = track.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    setSplit((clientX - box.left) / Math.max(1, box.width));
  };

  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 0.1 : 0.02;
    let next: number | null = null;
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") next = split - step;
    else if (e.key === "ArrowRight" || e.key === "ArrowUp") next = split + step;
    else if (e.key === "Home") next = SPLIT_MIN;
    else if (e.key === "End") next = SPLIT_MAX;
    if (next === null) return;
    e.preventDefault();
    setSplit(next);
  };

  return (
    <div ref={track} className="pointer-events-none absolute inset-0 z-[12]">
      <div className="absolute top-4 left-4 sm:left-6">
        <p className={cx(panel, "spec px-3 py-2 text-[10px] uppercase tracking-[0.16em] text-alabaster/90")}>{leftLabel}</p>
      </div>
      <div className="absolute top-4 right-4 sm:right-6">
        <p className={cx(panel, "spec border-bronze/60 px-3 py-2 text-[10px] uppercase tracking-[0.16em] text-alabaster")}>Your Design</p>
      </div>
      <div
        role="slider"
        tabIndex={0}
        aria-label={`Compare divider: ${leftLabel} on the left, your design on the right`}
        aria-orientation="horizontal"
        aria-valuemin={Math.round(SPLIT_MIN * 100)}
        aria-valuemax={Math.round(SPLIT_MAX * 100)}
        aria-valuenow={Math.round(split * 100)}
        aria-valuetext={`${Math.round(split * 100)}% ${leftLabel}`}
        onKeyDown={onKey}
        onPointerDown={(e: ReactPointerEvent<HTMLDivElement>) => {
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          fromPointer(e.clientX);
        }}
        onPointerMove={(e) => {
          if (dragging.current) fromPointer(e.clientX);
        }}
        onPointerUp={() => {
          dragging.current = false;
        }}
        onPointerCancel={() => {
          dragging.current = false;
        }}
        className="pointer-events-auto absolute inset-y-0 w-10 -translate-x-1/2 cursor-ew-resize touch-none focus-visible:outline-offset-[-4px]"
        style={{ left: `${split * 100}%` }}
      >
        <span aria-hidden="true" className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-alabaster/80" />
        <span aria-hidden="true" className="absolute top-1/2 left-1/2 grid h-12 w-6 -translate-x-1/2 -translate-y-1/2 place-items-center border border-alabaster/70 bg-navy-deep/85">
          <span className="h-5 w-px bg-bronze" />
        </span>
      </div>
    </div>
  );
}

/* ---------------- Notices ---------------- */

function Notice() {
  const notice = useStudioStore((s) => s.notice);
  const notify = useStudioStore((s) => s.notify);
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => notify(null), NOTICE_MS);
    return () => window.clearTimeout(t);
  }, [notice, notify]);
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-20 z-[25] flex justify-center px-4 lg:bottom-6">
      <p role="status" aria-live="polite" className={cx(panel, "max-w-md px-4 py-3 text-center text-[12.5px] text-alabaster transition-opacity duration-300", notice ? "opacity-100" : "opacity-0")}>
        {notice?.text ?? ""}
      </p>
    </div>
  );
}

/* ---------------- URL ---------------- */

/** Reads ?room / ?d into the store once the saved designs have rehydrated, then keeps ?room in step. */
function useStudioAddress() {
  const params = useSearchParams();
  const hydrated = useSanctuaryStore((s) => s.hasHydrated);
  const settled = useStudioStore((s) => s.settled);
  const written = useRef<string | null>(null);

  const writeRoom = useCallback((room: StudioRoomId) => {
    const href = studioHref({ room });
    written.current = href.slice(href.indexOf("?") + 1);
    if (`${window.location.pathname}${window.location.search}` !== href) window.history.replaceState(window.history.state, "", href);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const search = params.toString();
    if (written.current !== null && search === written.current) return;
    const store = useSanctuaryStore.getState();
    const studio = useStudioStore.getState();
    const room = parseStudioRoom(params.get("room"));
    const code = params.get("d");
    if (code) {
      const decoded = decodeDesign(code);
      if (decoded) {
        const unitId = decoded.unitId && getUnit(decoded.unitId) ? decoded.unitId.toLowerCase() : null;
        const next = { ...decoded, unitId, room: room ?? decoded.room };
        if (encodeDesign(next) !== encodeDesign(store.design)) {
          store.loadDesign(next);
          studio.notify(`Shared design opened in the ${getStudioRoom(next.room).name}. Undo returns to your previous design.`);
        } else if (store.design.room !== next.room) {
          store.setRoom(next.room);
        }
      } else {
        studio.notify("That design link couldn't be read, so your current design is shown.");
        if (room) store.setRoom(room);
      }
    } else if (room && room !== store.design.room) {
      store.setRoom(room);
    }
    writeRoom(useSanctuaryStore.getState().design.room);
    if (!studio.settled) studio.setSettled(true);
  }, [hydrated, params, writeRoom]);

  // Room changes from the inspector (or undo of a loaded design) keep the address current.
  useEffect(() => {
    if (!settled) return;
    return useSanctuaryStore.subscribe((s, prev) => {
      if (s.design.room !== prev.design.room) writeRoom(s.design.room);
    });
  }, [settled, writeRoom]);

  return settled;
}

/* ---------------- App ---------------- */

export function StudioApp() {
  const reduced = usePrefersReducedMotion();
  const settled = useStudioAddress();
  const room = useSanctuaryStore((s) => s.design.room);
  const veil = useStudioStore((s) => s.veil);
  const ready = useStudioStore((s) => s.ready);
  const failure = useStudioStore((s) => s.failure);
  const compare = useStudioStore((s) => s.compare);
  const pending = useRef<number | null>(null);

  const switchRoom = useCallback(
    (next: StudioRoomId) => {
      const store = useSanctuaryStore.getState();
      if (pending.current !== null) {
        window.clearTimeout(pending.current);
        pending.current = null;
      }
      if (next === store.design.room) return;
      const studio = useStudioStore.getState();
      if (reduced || studio.failure) {
        store.setRoom(next);
        return;
      }
      studio.setVeil(true);
      pending.current = window.setTimeout(() => {
        pending.current = null;
        useSanctuaryStore.getState().setRoom(next);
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
    const t = window.setTimeout(() => useStudioStore.getState().setVeil(false), VEIL_SAFETY_MS);
    return () => window.clearTimeout(t);
  }, [veil]);

  // Undo / redo from the keyboard, outside text fields.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) {
        // The Kelvin slider is an <input>, but it has no text to undo.
        if (!(t instanceof HTMLInputElement && t.type === "range")) return;
      }
      const key = e.key.toLowerCase();
      const s = useSanctuaryStore.getState();
      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        s.undo();
      } else if ((key === "z" && e.shiftKey) || key === "y") {
        e.preventDefault();
        s.redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Escape: close the compare view, then the mobile sheet.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const s = useStudioStore.getState();
      if (s.sheet) s.setSheet(false);
      else if (s.compare) s.setCompare(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const roomName = getStudioRoom(room).name;
  const stageLabel = `3D view of the ${roomName}, dressed with your design. Drag or use the arrow keys to orbit, scroll or pinch to zoom, right-drag or two fingers to pan.`;

  return (
    <div data-tone="navy" className="relative h-svh overflow-hidden bg-navy-deep text-alabaster">
      <h1 className="sr-only">Decor Studio: {roomName}</h1>
      <div className="absolute inset-x-0 top-[72px] bottom-0 lg:grid lg:grid-cols-[minmax(0,1fr)_25rem]">
        <div className="relative h-full min-h-0 overflow-hidden max-lg:pb-14">
          <div
            className="absolute inset-0 z-0 focus-visible:outline-offset-[-3px] max-lg:bottom-14"
            role="application"
            aria-roledescription="3D view"
            aria-label={stageLabel}
            tabIndex={0}
            data-stage="true"
          >
            <StudioStage reducedMotion={reduced} settled={settled} />
          </div>

          {failure && <StageFallback failure={failure} />}
          <div aria-hidden="true" className="explore-veil absolute inset-0 z-10 bg-navy-deep" data-on={veil && !failure ? "true" : "false"} />
          <StageLoader show={!ready && !failure} />
          {compare && !failure && <CompareOverlay />}

          {/* The credit rides above the camera pills in one column, so the two never overlap, and the
              column already clears the mobile sheet bar (max-lg:bottom-[4.5rem]). */}
          {!failure && (
            <div className="pointer-events-none absolute inset-x-4 bottom-4 z-20 flex flex-col items-center gap-2 max-lg:bottom-[4.5rem] sm:inset-x-6 lg:bottom-6">
              <BackdropCredit className="text-center max-sm:max-w-[15rem]" />
              <CameraBar />
            </div>
          )}
          <Notice />
        </div>

        <StudioInspector onRoom={switchRoom} />
      </div>
    </div>
  );
}
