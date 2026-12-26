"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { Route } from "next";
import Link from "next/link";
import { ArrowUpRight, Paintbrush, Rotate3d } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Magnetic } from "@/components/motion/Magnetic";
import { cx } from "@/lib/cx";
import { formatArea, type AreaUnit } from "@/lib/format";
import { easeArchitectural } from "@/lib/tokens";
import { useSanctuaryStore } from "@/store/useSanctuaryStore";

export interface LedgerRow {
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

const action = "spec inline-flex items-center gap-2 border px-3 py-2 text-[10px] uppercase tracking-[0.16em] transition-colors duration-500";

const cols = "md:grid-cols-[minmax(0,2.3fr)_minmax(0,1.1fr)_minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,0.9fr)]";
const head = "spec text-[10px] uppercase tracking-[0.2em] text-taupe-text";
const slide = { duration: 0.55, ease: easeArchitectural };

/**
 * Interactive part of the residence ledger:
 * - the hovered or focused row carries a travertine highlight with a bronze edge that
 *   slides between rows (shared layout, desktop);
 * - it drives the sticky preview, where the new plate wipes up over the last one and
 *   settles from 1.06, with a Carpet · Deck · Levels · Available strip along its foot;
 * - switching sq.ft. / sq.m. slides the figures through (old out, new in).
 * The area unit follows the saved preference (sq.ft. until the store has hydrated, so
 * the server HTML and first client render agree).
 */
export function TypologyLedgerClient({ rows, plates }: { rows: LedgerRow[]; plates: ReactNode[] }) {
  const [active, setActive] = useState(0);
  const [prev, setPrev] = useState<number | null>(null);
  const [live, setLive] = useState(false);
  const hydrated = useSanctuaryStore((s) => s.hasHydrated);
  const preferred = useSanctuaryStore((s) => s.preferences.areaUnit);
  const setPreference = useSanctuaryStore((s) => s.setPreference);
  const unit: AreaUnit = hydrated ? preferred : "sqft";
  const current = rows[active];

  const show = (i: number) => {
    if (i === active) return;
    setPrev(active);
    setActive(i);
    setLive(true);
  };

  return (
    <div className="grid gap-12 lg:grid-cols-12 lg:gap-10">
      <div className="lg:col-span-7">
        <div className="flex items-center justify-between border-b border-ink/80 pb-4">
          <div className={cx("hidden flex-1 gap-6 md:grid", cols)} aria-hidden="true">
            <span className={head}>Residence</span>
            <span className={head}>Carpet</span>
            <span className={head}>Levels</span>
            <span className={head}>From</span>
            <span className={head}>Available</span>
          </div>
          <span className={cx(head, "md:hidden")}>Residence</span>
          <div role="group" aria-label="Area unit" className="relative ml-6 flex border border-hairline">
            {(["sqft", "sqm"] as const).map((u) => (
              <button
                key={u}
                type="button"
                aria-pressed={unit === u}
                onClick={() => setPreference("areaUnit", u)}
                className={cx("spec relative px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] transition-colors duration-500", unit === u ? "text-alabaster" : "text-ink-muted hover:text-ink")}
              >
                {unit === u && <motion.span layoutId="ledger-unit" aria-hidden="true" className="absolute inset-0 bg-ink" transition={slide} />}
                <span className="relative">{u === "sqft" ? "sq.ft." : "sq.m."}</span>
              </button>
            ))}
          </div>
        </div>

        <ul>
          {rows.map((row, i) => {
            const on = i === active;
            return (
              <li key={row.id} onPointerEnter={() => show(i)} onFocus={() => show(i)} className="group relative isolate border-b border-hairline">
                {on && (
                  <motion.span layoutId="ledger-row" aria-hidden="true" className="absolute inset-0 -z-10 hidden bg-travertine/60 lg:block" transition={{ duration: 0.6, ease: easeArchitectural }}>
                    <span className="absolute inset-y-0 left-0 w-[2px] bg-bronze" />
                  </motion.span>
                )}
                <div className="flex items-stretch">
                  <Link href={row.href} className={cx("grid flex-1 grid-cols-2 gap-x-6 gap-y-3 py-6 md:items-baseline md:gap-6 md:py-7 lg:pl-4", cols)}>
                    <span className="col-span-2 md:col-span-1">
                      <span className="block font-display text-3xl font-light leading-tight md:text-[2rem]">{row.name}</span>
                      <span className="spec mt-1 block text-[11px] uppercase tracking-[0.16em] text-taupe-text">{row.bhkLabel}</span>
                    </span>
                    <Spec label="Carpet">
                      <Swap k={unit}>{formatArea(row.carpetSqft, unit)}</Swap>
                    </Spec>
                    <Spec label="Levels">{row.levels}</Spec>
                    <Spec label="From">{row.priceFrom}</Spec>
                    <Spec label="Available">
                      {row.available}
                      <span className="text-ink-muted"> / {row.total}</span>
                    </Spec>
                  </Link>
                  <Link href={row.tourHref} className="flex w-14 shrink-0 items-center justify-center border-l border-hairline text-ink-muted transition-colors hover:text-ink md:w-16" aria-label={`Open the 360° tour from the ${row.name}`} data-cursor="360">
                    <ArrowUpRight className="size-4 transition-transform duration-500 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" strokeWidth={1.25} aria-hidden="true" />
                  </Link>
                </div>
                <div className="flex gap-2 pb-5 lg:hidden">
                  <Link href={row.tourHref} className={cx(action, "border-hairline text-ink-muted hover:text-ink")} data-cursor="360">
                    Tour in 360°
                  </Link>
                  <Link href={row.studioHref} className={cx(action, "border-hairline text-ink-muted hover:text-ink")} data-cursor="enter">
                    Customize
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="hidden lg:col-span-5 lg:block">
        <div className="sticky top-28">
          <div className="ledger-stage relative aspect-[4/3] overflow-hidden bg-travertine" data-live={live || undefined}>
            {plates.map((plate, i) => (
              <div key={rows[i]?.id ?? i} aria-hidden={i !== active} className="ledger-plate" data-state={i === active ? "active" : i === prev ? "prev" : "idle"}>
                <div className="ledger-plate-inner">{plate}</div>
              </div>
            ))}
            <dl className="absolute inset-x-0 bottom-0 z-10 grid grid-cols-4 border-t border-alabaster/20 bg-navy-deep/70 text-alabaster backdrop-blur-sm" data-tone="navy">
              <StripCell label="Carpet" k={`${current.id}-${unit}`}>
                {formatArea(current.carpetSqft, unit)}
              </StripCell>
              <StripCell label="Deck" k={`${current.id}-${unit}`}>
                {formatArea(current.deckSqft, unit)}
              </StripCell>
              <StripCell label="Levels" k={current.id}>
                {current.levels}
              </StripCell>
              <StripCell label="Available" k={current.id}>
                {current.available} / {current.total}
              </StripCell>
            </dl>
          </div>
          <p className="mt-4 flex items-baseline justify-between gap-6">
            <span className="font-display text-xl font-light">
              {current.name} <span className="spec text-[11px] text-taupe-text">· {current.levels}</span>
            </span>
            <span className="text-right text-xs text-ink-muted">{current.tagline}</span>
          </p>
          <div className="mt-6 flex gap-2">
            <Magnetic>
              <Link href={current.tourHref} className={cx(action, "border-ink bg-ink text-alabaster hover:bg-ink/85")} data-cursor="360">
                <Rotate3d className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
                Tour in 360°
              </Link>
            </Magnetic>
            <Magnetic>
              <Link href={current.studioHref} className={cx(action, "border-ink/40 text-ink hover:border-ink")} data-cursor="enter">
                <Paintbrush className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
                Customize
              </Link>
            </Magnetic>
          </div>
          <p className="mt-4 text-[11px] text-taupe-text">Representative interior photography, not the project.</p>
        </div>
      </div>
    </div>
  );
}

/** Old value slides up and out while the new one rises in; both share one grid cell, so nothing reflows. */
function Swap({ k, children }: { k: string; children: ReactNode }) {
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

function StripCell({ label, k, children }: { label: string; k: string; children: ReactNode }) {
  return (
    <div className="border-l border-alabaster/15 px-4 py-3 first:border-l-0">
      <dt className="spec text-[9px] uppercase tracking-[0.2em] text-stone-muted">{label}</dt>
      <dd className="spec mt-1 text-[12px]">
        <Swap k={k}>{children}</Swap>
      </dd>
    </div>
  );
}

function Spec({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="spec text-sm">
      <span className="mb-1 block text-[10px] uppercase tracking-[0.18em] text-taupe-text md:sr-only">{label}</span>
      {children}
    </span>
  );
}
