"use client";

/**
 * Mode B chrome: compass, field of view, fullscreen, the room card (breadcrumb,
 * guided tour, Customize This Room, minimap), info-pin callouts and the room strip.
 * Navy panels, 0px corners, 1px hairlines. Heading-driven parts subscribe on their
 * own so the 20 Hz heading updates re-render only the compass, FOV and minimap.
 */
import { ArrowUpRight, Maximize, Minimize, Pause, Play, X, ZoomIn, ZoomOut } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import type { TourSceneId } from "@/data/ids";
import { cutawayLevels, getTourScene, guidedTourOrder, tourScenes, type TourScene } from "@/data/tours";
import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { cta } from "@/components/ui/cta";
import { formatBearing } from "@/lib/format";
import { studioHref } from "@/lib/routes";
import { cx } from "@/lib/cx";
import { useExploreStore } from "../explore-store";
import { planFor, tourRooms } from "../residence/layout";
import { BackdropCredit } from "../ui/BackdropCredit";
import { PlanSvg } from "../ui/plans";
import { eyebrow, iconButton, panel, type Go } from "../ui/styles";

const pad2 = (n: number) => String(n).padStart(2, "0");
const ZOOM_STEP = 0.88;

/* ---------------- Compass, FOV, fullscreen ---------------- */

function Compass() {
  const yaw = useExploreStore((s) => s.heading.yaw);
  const lookAt = useExploreStore((s) => s.lookAt);
  const bearing = formatBearing(yaw);
  return (
    <button
      type="button"
      onClick={() => lookAt(0)}
      className={cx(panel, "pointer-events-auto flex h-11 items-center gap-2.5 px-2 transition-colors hover:border-alabaster/40 sm:pr-3")}
      aria-label={`Heading ${bearing}. Turn to face north`}
      title="Face north"
    >
      <svg viewBox="-20 -20 40 40" className="size-8" aria-hidden="true">
        <circle r="18" fill="none" stroke="rgba(244,241,234,0.3)" strokeWidth="1" />
        <g transform={`rotate(${-yaw})`}>
          {Array.from({ length: 8 }, (_, i) => (
            <line key={i} x1="0" y1={-18} x2="0" y2={i === 0 ? -11 : i % 2 ? -16 : -14} stroke={i === 0 ? "#A88B5D" : "rgba(244,241,234,0.5)"} strokeWidth={i === 0 ? 2 : 1} transform={`rotate(${i * 45})`} />
          ))}
          <path d="M0 -10 L2.6 0 L-2.6 0 Z" fill="#A88B5D" />
          <path d="M0 10 L2.6 0 L-2.6 0 Z" fill="rgba(244,241,234,0.35)" />
        </g>
        {/* Lubber line: the direction you are looking. */}
        <line x1="0" y1="-20" x2="0" y2="-15" stroke="#F4F1EA" strokeWidth="1.5" />
      </svg>
      <span className="spec hidden w-[4.6rem] text-left text-[11px] text-alabaster sm:block">{bearing}</span>
    </button>
  );
}

function FovControl() {
  const fov = useExploreStore((s) => Math.round(s.heading.fov));
  const zoomBy = useExploreStore((s) => s.zoomBy);
  return (
    <div role="group" aria-label="Field of view" className={cx(panel, "pointer-events-auto hidden h-11 items-center sm:flex")}>
      <button type="button" className="inline-flex size-11 items-center justify-center text-alabaster/85 hover:text-alabaster" onClick={() => zoomBy(1 / ZOOM_STEP)} aria-label="Zoom out">
        <ZoomOut className="size-4" strokeWidth={1.25} aria-hidden="true" />
      </button>
      <span className="spec w-[4.2rem] border-x border-hairline-dark text-center text-[10px] leading-[2.75rem] tracking-[0.14em] text-alabaster">FOV {fov}°</span>
      <button type="button" className="inline-flex size-11 items-center justify-center text-alabaster/85 hover:text-alabaster" onClick={() => zoomBy(ZOOM_STEP)} aria-label="Zoom in">
        <ZoomIn className="size-4" strokeWidth={1.25} aria-hidden="true" />
      </button>
    </div>
  );
}

const noSubscribe = () => () => {};
const subscribeFullscreen = (fn: () => void) => {
  document.addEventListener("fullscreenchange", fn);
  return () => document.removeEventListener("fullscreenchange", fn);
};

/** Hidden where the Fullscreen API is unavailable (iPhone Safari). */
export function FullscreenButton({ className }: { className?: string }) {
  const enabled = useSyncExternalStore(noSubscribe, () => document.fullscreenEnabled === true, () => false);
  const active = useSyncExternalStore(subscribeFullscreen, () => !!document.fullscreenElement, () => false);
  if (!enabled) return null;
  const toggle = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  };
  const Icon = active ? Minimize : Maximize;
  return (
    <button type="button" onClick={toggle} aria-pressed={active} aria-label="Fullscreen" className={cx(panel, "pointer-events-auto inline-flex size-11 items-center justify-center text-alabaster/85 hover:text-alabaster", className)}>
      <Icon className="size-4" strokeWidth={1.25} aria-hidden="true" />
    </button>
  );
}

/* ---------------- Room card ---------------- */

function Minimap({ scene, go }: { scene: TourScene; go: Go }) {
  const heading = useExploreStore((s) => s.heading);
  const plan = planFor(scene.level);
  const rooms = tourRooms(scene.level);
  return (
    <div className="mt-5 hidden border-t border-hairline-dark pt-4 md:block">
      <div className="flex items-baseline justify-between gap-3">
        <p className={eyebrow}>Plan · {cutawayLevels.find((l) => l.id === scene.level)?.label}</p>
        <p className="spec text-[10px] text-stone-muted">Select a room</p>
      </div>
      <PlanSvg
        plan={plan}
        title={`${plan.label} plan. You are in the ${scene.name}.`}
        compact
        highlight={scene.planRoomId}
        canPick={(r) => rooms.includes(r)}
        onPick={(r) => {
          if (r.tourScene && r.tourScene !== scene.id) go({ view: "scene", scene: r.tourScene });
        }}
        pickLabel={(r) => (r.tourScene === scene.id ? `${r.label} (you are here)` : `Go to the ${r.label}`)}
        marker={{ x: scene.eye.x, y: scene.eye.y, yaw: heading.yaw, hfov: heading.hfov }}
        className="mt-3"
      />
    </div>
  );
}

function RoomCard({ scene, go }: { scene: TourScene; go: Go }) {
  const guided = useExploreStore((s) => s.guided);
  const setGuided = useExploreStore((s) => s.setGuided);
  const index = tourScenes.findIndex((s) => s.id === scene.id);
  const level = cutawayLevels.find((l) => l.id === scene.level);

  const toggleGuided = () => {
    if (guided) {
      setGuided(false);
      return;
    }
    // From the last room the walk starts again at the beginning.
    if (scene.id === guidedTourOrder[guidedTourOrder.length - 1]) go({ view: "scene", scene: guidedTourOrder[0] });
    setGuided(true);
  };

  return (
    <section aria-labelledby="room-title" className={cx(panel, "pointer-events-auto w-full p-4 md:max-h-[calc(100svh-164px)] md:overflow-y-auto md:overscroll-contain md:p-5")} data-lenis-prevent>
      <nav aria-label="Breadcrumb" className="hidden md:block">
        <ol className="spec flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] uppercase tracking-[0.18em] text-stone-muted">
          <li>
            <button type="button" className="transition-colors hover:text-alabaster" onClick={() => go({ view: "exterior" })}>
              Exterior
            </button>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <button type="button" className="transition-colors hover:text-alabaster" onClick={() => go({ view: "cutaway", level: scene.level })}>
              Cutaway · {level?.label}
            </button>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-alabaster">
            {scene.shortName}
          </li>
        </ol>
      </nav>
      <p className={cx(eyebrow, "md:mt-4")}>
        Room {pad2(index + 1)} / {pad2(tourScenes.length)} · Sky Villa
      </p>
      <h2 id="room-title" className="mt-1.5 font-display text-[1.6rem] leading-none font-light md:text-[2rem]">
        {scene.name}
      </h2>
      <p className="mt-3 hidden text-[13px] leading-relaxed text-alabaster/85 md:block">{scene.description}</p>
      <div className="mt-4 flex gap-2 md:flex-col">
        <Link href={studioHref({ room: scene.studioRoom })} className={cx(cta.light, "h-11 flex-1 px-4 md:h-12 md:w-full")}>
          Customize This Room <ArrowUpRight className="size-4" strokeWidth={1.25} aria-hidden="true" />
        </Link>
        <button type="button" aria-pressed={guided} onClick={toggleGuided} className={cx(cta.ghostLight, "h-11 px-4 md:w-full", guided && "border-bronze bg-bronze/15")}>
          {guided ? <Pause className="size-4" strokeWidth={1.25} aria-hidden="true" /> : <Play className="size-4" strokeWidth={1.25} aria-hidden="true" />}
          <span className="sr-only md:not-sr-only">Guided tour</span>
        </button>
      </div>
      <Minimap scene={scene} go={go} />
    </section>
  );
}

/* ---------------- Pins and the room strip ---------------- */

function PinCallout({ scene }: { scene: TourScene }) {
  const pinId = useExploreStore((s) => s.pin);
  const setPin = useExploreStore((s) => s.setPin);
  const pin = scene.pins.find((p) => p.id === pinId);
  if (!pin) return null;
  return (
    <aside key={pin.id} aria-labelledby="pin-title" className={cx(panel, "explore-fade pointer-events-auto w-full p-5")}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className={eyebrow}>Detail · {scene.shortName}</p>
          <h3 id="pin-title" className="mt-2 font-display text-[1.5rem] leading-tight font-light">
            {pin.title}
          </h3>
        </div>
        <button type="button" className={iconButton} onClick={() => setPin(null)} aria-label="Close detail">
          <X className="size-4" strokeWidth={1.25} aria-hidden="true" />
        </button>
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-alabaster/85">{pin.body}</p>
      {pin.specs && pin.specs.length > 0 && (
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-t border-hairline-dark pt-3">
          {pin.specs.map((s) => (
            <div key={s.label} className="contents">
              <dt className="spec text-[10px] uppercase tracking-[0.16em] text-stone-muted">{s.label}</dt>
              <dd className="spec text-[11px] text-alabaster">{s.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </aside>
  );
}

function RoomStrip({ current, go }: { current: TourSceneId; go: Go }) {
  return (
    <nav aria-label="Rooms in the show residence" className={cx(panel, "pointer-events-auto max-w-full overflow-x-auto overscroll-contain")} data-lenis-prevent>
      <ol className="flex">
        {tourScenes.map((s, i) => {
          const here = s.id === current;
          return (
            <li key={s.id} className={cx("group relative w-[6.25rem] shrink-0 border-r border-hairline-dark p-1.5 last:border-r-0 sm:w-[8.5rem]", here && "bg-bronze/12")}>
              <div className={cx("relative aspect-[16/10] overflow-hidden border", here ? "border-bronze" : "border-hairline-dark")}>
                <ArchitecturalPlate slot={s.thumbnail} fill decorative sizes="136px" className="transition-transform duration-700 ease-architectural group-hover:scale-105" />
              </div>
              <button
                type="button"
                aria-current={here ? "true" : undefined}
                onClick={() => {
                  if (!here) go({ view: "scene", scene: s.id });
                }}
                className="mt-1.5 block w-full text-left after:absolute after:inset-0 after:content-['']"
              >
                <span className="spec block text-[9px] text-bronze">{pad2(i + 1)}</span>
                <span className="block truncate text-[11px] text-alabaster">{s.shortName}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/* ---------------- Layout ---------------- */

export function TourHud({ sceneId, go, credit = true }: { sceneId: TourSceneId; go: Go; credit?: boolean }) {
  const scene = getTourScene(sceneId);
  const pinOpen = useExploreStore((s) => scene.pins.some((p) => p.id === s.pin));
  return (
    <>
      <div className="pointer-events-none absolute top-[88px] right-4 flex items-start gap-2 sm:right-6">
        <Compass />
        <FovControl />
        <FullscreenButton />
      </div>

      {/* Room card: left column on tablets and up; above the room strip on phones. */}
      <div
        className={cx(
          "pointer-events-none absolute inset-x-4 bottom-[8.25rem] sm:bottom-[9.75rem] md:inset-x-auto md:top-[140px] md:bottom-auto md:left-6 md:w-[21rem]",
          pinOpen && "max-md:hidden",
        )}
      >
        <RoomCard scene={scene} go={go} />
      </div>

      <div className="pointer-events-none absolute inset-x-4 bottom-[8.25rem] sm:bottom-[9.75rem] md:inset-x-auto md:top-1/2 md:right-6 md:bottom-auto md:w-[20rem] md:-translate-y-1/2">
        <PinCallout scene={scene} />
      </div>

      {/* Right-aligned from tablets up so it never runs under the room card on short screens.
          The hint and the backdrop credit stack above the strip, so they can never overlap it. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-4 flex flex-col items-center gap-2 px-4 sm:bottom-6 md:items-end md:px-6">
        <p className="spec pointer-events-none hidden text-[10px] text-stone-muted xl:block">Drag to look · Scroll or pinch to zoom · Arrow keys and + / −</p>
        {credit && <BackdropCredit className={cx("text-right max-md:hidden", pinOpen && "invisible")} />}
        <RoomStrip current={sceneId} go={go} />
      </div>
    </>
  );
}
