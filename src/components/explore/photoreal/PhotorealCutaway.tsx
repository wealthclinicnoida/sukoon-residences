"use client";

/**
 * Render View for the Sky Villa cutaway: the photoreal cutaway render on its studio
 * backdrop, with a marker on each room that has a 360° scene. Hovering or focusing a
 * marker (or its row in the cutaway panel) floats a glass card; choosing it pushes the
 * frame into the room and hands over to the 360° tour (/explore?scene=). The card also
 * links the room to the Decor Studio (/studio?room=) where the plan maps it.
 *
 * The frame is fitted inside the area the cutaway panel leaves free, and its edges are
 * feathered into a backdrop matching the Live 3D studio gradient, so a render on the
 * documented backdrop sits seamlessly in any window shape.
 *
 * Keyboard: Tab moves marker to marker (and onto a card's Studio link), Enter dives in,
 * Escape closes the card.
 */
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent } from "react";
import type { CutawayLevelId } from "@/data/ids";
import { skyVillaLower, skyVillaUpper, type PlanRoom } from "@/data/residences";
import { cutawayLevels } from "@/data/tours";
import { formatDimensions } from "@/lib/format";
import { cutawayRenderFor, cutawayRoomHotspots, markRenderBroken, type RenderImage, type RenderPoint } from "@/lib/renders";
import { studioHref } from "@/lib/routes";
import { cx } from "@/lib/cx";
import { useExploreStore } from "../explore-store";
import type { Go } from "../ui/styles";
import { RenderFrame, glassCard, type FramePush } from "./RenderFrame";

/** Long enough to read as a push into the room; the veil (380 ms) closes over its second half. */
const DIVE_S = 0.75;
/** Studio is another route: let the push-in play before navigating. */
const STUDIO_DELAY_MS = 520;

/** Same gradient as the Live 3D studio backdrop (StudioBackdrop DAY: top, horizon, floor). */
const BACKDROP = "linear-gradient(180deg, #8E9BAA 0%, #C9CCCC 38%, #EEEAE2 62%, #E4DFD5 100%)";
/** Fades the render's outer band (the documented ~10% margin) into the page gradient. */
const FEATHER = "linear-gradient(90deg, transparent, #000 7%, #000 93%, transparent), linear-gradient(180deg, transparent, #000 7%, #000 93%, transparent)";

function roomOf(level: CutawayLevelId, id: string): PlanRoom | undefined {
  return (level === "sky-villa-upper" ? skyVillaUpper : skyVillaLower).rooms.find((r) => r.id === id);
}

interface Dive {
  room: string;
  at: RenderPoint;
}

export default function PhotorealCutaway({ level, go, reducedMotion, calibrate }: { level: CutawayLevelId; go: Go; reducedMotion: boolean; calibrate: boolean }) {
  const router = useRouter();
  const hoverRoom = useExploreStore((s) => s.hoverRoom);
  const setHoverRoom = useExploreStore((s) => s.setHoverRoom);
  const [active, setActive] = useState<string | null>(null);
  const [viaKeys, setViaKeys] = useState(false);
  const [dive, setDive] = useState<Dive | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  const image = cutawayRenderFor(level);
  if (!image) return null;

  const label = cutawayLevels.find((l) => l.id === level)?.label ?? "";
  const shown = active ?? hoverRoom;
  const push: FramePush | null = dive ? { at: dive.at, scale: 2.4, duration: DIVE_S } : null;

  const onReady = () => {
    const s = useExploreStore.getState();
    s.setReady(true);
    s.setVeil(false);
  };
  const onFault = (img: RenderImage) => {
    markRenderBroken(img);
    useExploreStore.getState().noteRenderFault();
  };

  const enter = (room: PlanRoom, at: RenderPoint) => {
    if (!room.tourScene) return;
    setActive(null);
    setHoverRoom(null);
    if (!reducedMotion) setDive({ room: room.id, at });
    go({ view: "scene", scene: room.tourScene });
  };

  const toStudio = (e: MouseEvent<HTMLAnchorElement>, href: ReturnType<typeof studioHref>, at: RenderPoint, room: string) => {
    if (reducedMotion || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    setDive({ room, at });
    timer.current = window.setTimeout(() => router.push(href), STUDIO_DELAY_MS);
  };

  return (
    <div className="absolute inset-0" style={{ background: BACKDROP }}>
      {/* The free area: above the panel on phones, right of it from tablets up. */}
      <div className="absolute inset-x-0 top-[132px] bottom-[46svh] md:top-0 md:bottom-0 md:left-[23.5rem]">
        <RenderFrame
          image={image}
          fit="contain"
          push={push}
          reducedMotion={reducedMotion}
          calibrate={calibrate}
          sizes="(min-width: 768px) 75vw, 100vw"
          imageMask={FEATHER}
          onReady={onReady}
          onFault={onFault}
        >
          {cutawayRoomHotspots[level].map(({ room: id, at }) => {
            const room = roomOf(level, id);
            if (!room?.tourScene) return null;
            const open = shown === id && dive === null;
            const studio = room.studioRoom ? studioHref({ room: room.studioRoom }) : null;
            const cardId = `render-room-${id}`;

            const onBlur = (e: FocusEvent<HTMLDivElement>) => {
              if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
              setActive((a) => (a === id ? null : a));
              setHoverRoom(null);
            };
            const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
              if (e.key !== "Escape") return;
              e.preventDefault();
              setActive(null);
              setHoverRoom(null);
              if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
            };

            return (
              <div
                key={id}
                className={cx("absolute", open && "z-10")}
                style={{ left: `${at[0] * 100}%`, top: `${at[1] * 100}%` }}
                onPointerEnter={() => {
                  setViaKeys(false);
                  setActive(id);
                  setHoverRoom(id);
                }}
                onPointerLeave={() => {
                  setActive((a) => (a === id ? null : a));
                  setHoverRoom(null);
                }}
                onFocus={(e) => {
                  setViaKeys(e.target.matches(":focus-visible"));
                  setActive(id);
                  setHoverRoom(id);
                }}
                onBlur={onBlur}
                onKeyDown={onKeyDown}
              >
                <button
                  type="button"
                  onClick={() => enter(room, at)}
                  aria-label={`Enter the ${room.label} in 360°`}
                  aria-describedby={open ? cardId : undefined}
                  data-open={open ? "true" : undefined}
                  className="group absolute top-0 left-0 grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center outline-none"
                >
                  <span aria-hidden="true" className="absolute size-3.5 rotate-45 border border-bronze/70 motion-safe:animate-ping" />
                  <span
                    aria-hidden="true"
                    className="relative grid size-4 rotate-45 place-items-center border border-alabaster bg-navy-deep/70 shadow-[0_6px_16px_-6px_rgba(7,18,36,0.8)] transition-transform duration-300 ease-architectural group-hover:scale-125 group-focus-visible:scale-125 group-focus-visible:border-bronze group-data-[open=true]:scale-125"
                  >
                    <span className="size-1.5 bg-bronze" />
                  </span>
                </button>

                <AnimatePresence>
                  {open && (
                    <motion.div
                      key="card"
                      id={cardId}
                      className="absolute bottom-[22px] left-0 -translate-x-1/2 pb-1.5"
                      initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, transition: { duration: 0.15 } }}
                      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <div className={cx(glassCard, "w-max max-w-[16rem] bg-navy-deep/75 px-4 py-3")}>
                        <p className="spec text-[10px] uppercase tracking-[0.22em] text-alabaster/70">Sky Villa · {label}</p>
                        <p className="mt-1 font-display text-[1.25rem] leading-tight font-light">{room.label}</p>
                        <p className="spec mt-1 text-[10px] text-alabaster/70">{formatDimensions(room.rect.w, room.rect.d)} · indicative</p>
                        <p className="spec mt-2 text-[10px] uppercase tracking-[0.2em] text-bronze">{viaKeys ? "Press Enter" : "Click"} to step inside · 360° →</p>
                        {studio && (
                          <Link
                            href={studio}
                            prefetch={false}
                            onClick={(e) => toStudio(e, studio, at, id)}
                            className="spec mt-3 inline-flex items-center gap-1.5 border-t border-alabaster/20 pt-2 text-[10px] uppercase tracking-[0.2em] text-alabaster/85 transition-colors hover:text-alabaster focus-visible:text-alabaster"
                          >
                            Design in Studio <ArrowUpRight className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
                          </Link>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </RenderFrame>
      </div>
    </div>
  );
}
