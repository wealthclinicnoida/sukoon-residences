"use client";

import { AnimatePresence, motion, useMotionValue, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "framer-motion";
import type { Route } from "next";
import Link from "next/link";
import { ArrowUpRight, Paintbrush, Rotate3d } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode, type UIEvent } from "react";
import { Magnetic } from "@/components/motion/Magnetic";
import { cx } from "@/lib/cx";
import { formatArea, type AreaUnit } from "@/lib/format";
import { useMediaQuery, usePrefersReducedMotion } from "@/lib/hooks";
import { easeArchitectural } from "@/lib/tokens";
import { useSanctuaryStore } from "@/store/useSanctuaryStore";

export interface GalleryRow {
  id: string;
  name: string;
  bhkLabel: string;
  tagline: string;
  carpetSqft: number;
  deckSqft: number;
  levels: string;
  priceFrom: string;
  available: number;
  total: number;
  href: Route;
  tourHref: Route;
  studioHref: Route;
}

interface ResidencesGalleryProps {
  rows: GalleryRow[];
  /** Server-rendered plates, one per row (fill their positioned parent). */
  plates: ReactNode[];
  /** Server-rendered band heading (eyebrow + title), shown in the gallery's top bar. */
  heading: ReactNode;
}

const slide = { duration: 0.55, ease: easeArchitectural };
const action =
  "spec inline-flex items-center gap-2 border px-3 py-2.5 text-[10px] uppercase tracking-[0.16em] transition-colors duration-500";

/**
 * Band 5's horizontal residence gallery.
 *
 * On large screens with motion allowed it pins: a 340svh track holds a sticky, full-
 * viewport stage, and vertical scroll slides the four residence cards sideways (Lenis
 * drives window scroll, so useScroll follows it). Each card's photograph counter-drifts
 * (−6% → 6%) inside its frame as it passes, under a giant translucent index. A hairline
 * along the top fills with progress beside a live "01 / 04" counter and the sq.ft. /
 * sq.m. switch (the saved preference; sq.ft. until the store hydrates).
 *
 * Phones, tablets and reduced motion get a native horizontal snap gallery instead, with
 * no scroll trap. The layout switch is pure CSS (lg: and motion-reduce: variants), so
 * the server HTML is already the right shape; script only drives the slide. The track
 * ref behind useScroll is always mounted.
 */
export function ResidencesGallery({ rows, plates, heading }: ResidencesGalleryProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const desktop = useMediaQuery("(min-width: 1024px)");
  const reduced = usePrefersReducedMotion();
  const pinned = desktop && !reduced;
  const [active, setActive] = useState(0);

  const hydrated = useSanctuaryStore((s) => s.hasHydrated);
  const preferred = useSanctuaryStore((s) => s.preferences.areaUnit);
  const setPreference = useSanctuaryStore((s) => s.setPreference);
  const unit: AreaUnit = hydrated ? preferred : "sqft";

  const { scrollYProgress } = useScroll({ target: trackRef, offset: ["start start", "end end"] });
  const distance = useMotionValue(0);
  const x = useTransform(() => -scrollYProgress.get() * distance.get());
  const n = rows.length;

  // How far the row must travel: from the first card at the left margin to the last at the right.
  useEffect(() => {
    const list = listRef.current;
    if (!list || !pinned) return;
    const measure = () => {
      const last = list.lastElementChild as HTMLElement | null;
      if (!last) return;
      const pad = parseFloat(getComputedStyle(list).paddingLeft) || 0;
      distance.set(Math.max(0, last.offsetLeft + last.offsetWidth + pad - list.clientWidth));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(list);
    return () => ro.disconnect();
  }, [pinned, distance]);

  useMotionValueEvent(scrollYProgress, "change", (v) => {
    if (!pinned) return;
    const i = Math.min(n - 1, Math.max(0, Math.round(v * (n - 1))));
    setActive((a) => (a === i ? a : i));
  });

  const onNativeScroll = (e: UIEvent<HTMLUListElement>) => {
    if (pinned) return;
    const list = e.currentTarget;
    const first = list.firstElementChild as HTMLElement | null;
    if (!first) return;
    const step = first.offsetWidth + (parseFloat(getComputedStyle(list).columnGap) || 0);
    const i = Math.min(n - 1, Math.max(0, Math.round(list.scrollLeft / Math.max(1, step))));
    setActive((a) => (a === i ? a : i));
  };

  return (
    <div ref={trackRef} className="relative lg:h-[340svh] lg:motion-reduce:h-auto">
      <div className="lg:sticky lg:top-0 lg:flex lg:h-svh lg:flex-col lg:overflow-hidden lg:motion-reduce:static lg:motion-reduce:h-auto lg:motion-reduce:overflow-visible">
        <div className="mx-auto w-full max-w-[1600px] px-5 pt-28 md:px-10 lg:pt-[104px] lg:motion-reduce:pt-28">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div>{heading}</div>
            <div className="flex items-center gap-6 lg:min-w-[22rem]">
              <p className="spec shrink-0 text-[11px] tracking-[0.2em] text-alabaster [font-variant-numeric:tabular-nums]" aria-live="polite">
                <span className="text-bronze">{String(active + 1).padStart(2, "0")}</span>
                <span className="text-stone-muted"> / {String(n).padStart(2, "0")}</span>
              </p>
              <span aria-hidden="true" className="relative h-px flex-1 bg-hairline-dark">
                {pinned ? (
                  <motion.span className="absolute inset-0 origin-left bg-bronze" style={{ scaleX: scrollYProgress }} />
                ) : (
                  <span className="absolute inset-0 origin-left bg-bronze transition-transform duration-500 ease-architectural" style={{ transform: `scaleX(${(active + 1) / n})` }} />
                )}
              </span>
              <div role="group" aria-label="Area unit" className="relative flex shrink-0 border border-hairline-dark">
                {(["sqft", "sqm"] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    aria-pressed={unit === u}
                    onClick={() => setPreference("areaUnit", u)}
                    className={cx("spec relative px-2.5 py-1.5 text-[10px] uppercase tracking-[0.14em] transition-colors duration-500", unit === u ? "text-navy-deep" : "text-stone-muted hover:text-alabaster")}
                  >
                    {unit === u && <motion.span layoutId="gallery-unit" aria-hidden="true" className="absolute inset-0 bg-alabaster" transition={slide} />}
                    <span className="relative">{u === "sqft" ? "sq.ft." : "sq.m."}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 lg:mt-8 lg:flex lg:flex-1 lg:items-center lg:motion-reduce:mt-10 lg:motion-reduce:block">
          <motion.ul
            ref={listRef}
            onScroll={onNativeScroll}
            style={pinned ? { x } : undefined}
            aria-label="Residences"
            className={cx(
              "flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain px-5 pb-2 [scrollbar-width:none] md:gap-6 md:px-10 [&::-webkit-scrollbar]:hidden",
              "lg:w-full lg:min-w-0 lg:snap-none lg:gap-[3vw] lg:overflow-visible lg:px-[max(2.5rem,calc((100vw-1600px)/2+2.5rem))] lg:pb-0",
              "lg:motion-reduce:snap-x lg:motion-reduce:overflow-x-auto lg:motion-reduce:pb-2",
            )}
          >
            {rows.map((row, i) => (
              <GalleryCard key={row.id} row={row} index={i} count={n} unit={unit} progress={scrollYProgress} pinned={pinned}>
                {plates[i]}
              </GalleryCard>
            ))}
          </motion.ul>
        </div>
      </div>
    </div>
  );
}

function GalleryCard({ row, index, count, unit, progress, pinned, children }: { row: GalleryRow; index: number; count: number; unit: AreaUnit; progress: MotionValue<number>; pinned: boolean; children: ReactNode }) {
  const span = 1 / Math.max(1, count - 1);
  const innerX = useTransform(progress, [(index - 1) * span, (index + 1) * span], ["-6%", "6%"]);
  return (
    <li className="group relative aspect-[4/5] w-[84vw] shrink-0 snap-start overflow-hidden bg-navy-panel text-alabaster sm:aspect-[4/3] sm:w-[64vw] md:w-[52vw] lg:aspect-auto lg:h-[min(62svh,720px)] lg:w-[70vw] lg:motion-reduce:h-auto lg:motion-reduce:w-[56vw] lg:motion-reduce:aspect-[16/10]">
      <motion.div className="absolute -inset-x-[7%] inset-y-0" style={pinned ? { x: innerX } : undefined}>
        {children}
      </motion.div>
      <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-navy-deep/90 via-navy-deep/30 to-navy-deep/0" />
      <div aria-hidden="true" className="absolute inset-0 bg-linear-to-r from-navy-deep/45 to-transparent" />

      <span aria-hidden="true" className="pointer-events-none absolute top-2 right-4 font-display text-[clamp(7rem,19vw,21rem)] leading-[0.8] font-light text-alabaster/[0.16] [font-variant-numeric:lining-nums_tabular-nums] md:right-8">
        {String(index + 1).padStart(2, "0")}
      </span>

      <div className="absolute inset-x-0 bottom-0 grid gap-6 p-5 md:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-10 lg:p-10">
        <div>
          <p className="spec text-[10px] uppercase tracking-[0.2em] text-alabaster/75">
            {row.bhkLabel} · {row.levels}
          </p>
          <h3 className="mt-3 font-display text-[clamp(2.25rem,4.6vw,5rem)] leading-[0.95] font-light tracking-display">{row.name}</h3>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-alabaster/80 max-sm:line-clamp-2">{row.tagline}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Magnetic>
              <Link href={row.href} className={cx(action, "border-alabaster bg-alabaster text-navy-deep hover:bg-travertine")} data-cursor="enter">
                Explore Plan
                <ArrowUpRight className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
              </Link>
            </Magnetic>
            <Link href={row.tourHref} className={cx(action, "border-alabaster/40 text-alabaster hover:border-alabaster")} data-cursor="360">
              <Rotate3d className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
              Tour in 360°
            </Link>
            <Link href={row.studioHref} className={cx(action, "border-alabaster/40 text-alabaster hover:border-alabaster max-sm:hidden")} data-cursor="enter">
              <Paintbrush className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
              Customize
            </Link>
          </div>
        </div>
        <dl className="grid grid-cols-4 gap-x-4 border-t border-alabaster/20 pt-4 max-md:hidden lg:grid-cols-2 lg:gap-x-10 lg:gap-y-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10">
          <SpecCell label="Carpet" k={`${row.id}-${unit}`}>
            {formatArea(row.carpetSqft, unit)}
          </SpecCell>
          <SpecCell label="Deck" k={`${row.id}-${unit}`}>
            {formatArea(row.deckSqft, unit)}
          </SpecCell>
          <SpecCell label="Levels" k={row.id}>
            {row.levels}
          </SpecCell>
          <SpecCell label="From" k={row.id}>
            {row.priceFrom}
          </SpecCell>
        </dl>
      </div>
    </li>
  );
}

/** Old value slides up and out while the new one rises in; both share one grid cell, so nothing reflows. */
export function Swap({ k, children }: { k: string; children: ReactNode }) {
  return (
    <span className="inline-grid overflow-hidden align-bottom">
      <AnimatePresence initial={false}>
        <motion.span key={k} className="col-start-1 row-start-1 whitespace-nowrap" initial={{ y: "100%", opacity: 0 }} animate={{ y: "0%", opacity: 1 }} exit={{ y: "-100%", opacity: 0 }} transition={slide}>
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function SpecCell({ label, k, children }: { label: string; k: string; children: ReactNode }) {
  return (
    <div>
      <dt className="spec text-[9px] uppercase tracking-[0.2em] text-stone-muted">{label}</dt>
      <dd className="spec mt-1.5 text-[13px]">
        <Swap k={k}>{children}</Swap>
      </dd>
    </div>
  );
}

/** The compact four-row summary under the gallery, sharing the unit preference. */
export function ResidencesSummary({ rows }: { rows: GalleryRow[] }) {
  const hydrated = useSanctuaryStore((s) => s.hasHydrated);
  const preferred = useSanctuaryStore((s) => s.preferences.areaUnit);
  const unit: AreaUnit = hydrated ? preferred : "sqft";
  const head = "spec text-[10px] uppercase tracking-[0.2em] text-stone-muted";
  const cols = "md:grid-cols-[3rem_minmax(0,2.2fr)_minmax(0,0.8fr)_minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,0.8fr)_minmax(0,0.9fr)_minmax(0,0.8fr)_2.5rem]";
  return (
    <div>
      <div className={cx("hidden gap-4 border-b border-alabaster/50 pb-3 md:grid", cols)} aria-hidden="true">
        <span className={head}>No.</span>
        <span className={head}>Residence</span>
        <span className={head}>Type</span>
        <span className={head}>Carpet</span>
        <span className={head}>Deck</span>
        <span className={head}>Levels</span>
        <span className={head}>From</span>
        <span className={head}>Available</span>
        <span />
      </div>
      <ul>
        {rows.map((row, i) => (
          <li key={row.id} className="border-b border-hairline-dark">
            <Link href={row.href} className={cx("group grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1 py-4 transition-colors duration-500 hover:bg-alabaster/[0.03] md:grid md:py-5", cols)}>
              <span className="spec text-[11px] text-bronze">{String(i + 1).padStart(2, "0")}</span>
              <span className="font-display text-xl font-light md:text-2xl">{row.name}</span>
              <span className="spec text-[11px] text-stone-muted md:text-alabaster/85">{row.bhkLabel}</span>
              <span className="spec text-[12px] max-md:col-start-2 max-md:row-start-2 max-md:text-stone-muted">
                <Swap k={`${row.id}-${unit}`}>{formatArea(row.carpetSqft, unit)}</Swap>
              </span>
              <span className="spec text-[12px] max-md:hidden">
                <Swap k={`${row.id}-d-${unit}`}>{formatArea(row.deckSqft, unit)}</Swap>
              </span>
              <span className="spec text-[12px] max-md:hidden">{row.levels}</span>
              <span className="spec text-[12px] max-md:col-start-3 max-md:row-start-2">{row.priceFrom}</span>
              <span className="spec text-[12px] max-md:hidden">
                {row.available}
                <span className="text-stone-muted"> / {row.total}</span>
              </span>
              <ArrowUpRight className="size-4 text-stone-muted transition-transform duration-500 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-bronze max-md:hidden" strokeWidth={1.25} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
