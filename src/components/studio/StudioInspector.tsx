"use client";

/**
 * Decor Studio inspector: room and theme, the three option tabs, the investment
 * summary and the actions. Navy, 0px corners, 1px hairlines. A right-hand column
 * from lg up; below that, a bottom sheet the visitor can expand over the stage.
 */
import { BookmarkPlus, Check, ChevronDown, ChevronUp, Columns2, FileDown, LinkIcon, Orbit, Redo2, RotateCcw, Send, Undo2, X } from "lucide-react";
import Link from "next/link";
import { useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import {
  accentOptions,
  getStudioRoom,
  kelvinStops,
  layerOptions,
  pricingNote,
  standardLayers,
  studioRooms,
  themes,
  timesOfDay,
  type CostBasis,
  type DesignConfig,
  type LayerKey,
  type OptionDef,
  type StudioRoom,
} from "@/data/customizer";
import type { StudioRoomId } from "@/data/ids";
import { getUnit, typologyUnits } from "@/data/residences";
import { kelvinToHex } from "@/lib/color";
import { encodeDesign } from "@/lib/design-code";
import { formatDelta, formatIndicative, formatKelvin } from "@/lib/format";
import { exploreHref, inquireHref } from "@/lib/routes";
import { kelvinRange } from "@/lib/tokens";
import { cx } from "@/lib/cx";
import { useCanRedo, useCanUndo, useSanctuaryStore, type SavedDesign } from "@/store/useSanctuaryStore";
import { chip, eyebrow, iconButton, panel } from "@/components/explore/ui/styles";
import { investmentFor } from "./pricing";
import { useStudioStore, type InspectorTab } from "./studio-store";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function basisArea(room: StudioRoom, basis: CostBasis): number {
  switch (basis) {
    case "per-sqft-floor":
      return room.floorAreaSqft;
    case "per-sqft-wall":
      return room.wallAreaSqft;
    case "per-sqft-ceiling":
      return room.ceilingAreaSqft;
    case "flat":
      return 1;
  }
}

/** Delta of one option over the Sukoon Standard choice for the same layer, in this room. */
function optionDelta<K extends LayerKey>(room: StudioRoom, layer: K, option: OptionDef<DesignConfig[K]>): number {
  const list: readonly OptionDef<DesignConfig[K]>[] = layerOptions[layer];
  const standard = list.find((o) => o.id === standardLayers[layer]);
  return (option.costInr - (standard?.costInr ?? 0)) * basisArea(room, option.basis);
}

function SectionTitle({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <h3 id={id} className={cx(eyebrow, "mb-3")}>
      {children}
    </h3>
  );
}

/* ------------------------------------------------------------------ */
/* Header                                                              */
/* ------------------------------------------------------------------ */

const skyVillas = typologyUnits("sky-villa").filter((u) => u.status !== "sold");

function UnitChip({ unitId }: { unitId: string | null }) {
  const setUnit = useSanctuaryStore((s) => s.setUnit);
  const id = useId();
  // A shared link may carry any residence; list it even when it isn't a Sky Villa.
  const carried = unitId && !skyVillas.some((u) => u.id === unitId) ? getUnit(unitId) : undefined;
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="sr-only">
        Residence for the estimate
      </label>
      <select
        id={id}
        value={unitId ?? ""}
        onChange={(e) => setUnit(e.target.value || null)}
        className="spec h-8 max-w-[11rem] border border-hairline-dark bg-navy-deep/60 px-2 text-[10px] uppercase tracking-[0.14em] text-alabaster/90 hover:border-alabaster/45"
      >
        <option value="">Sky Villa · show residence</option>
        {carried && <option value={carried.id}>Residence {carried.code}</option>}
        {skyVillas.map((u) => (
          <option key={u.id} value={u.id}>
            Residence {u.code}
          </option>
        ))}
      </select>
    </div>
  );
}

function RoomTabs({ current, onRoom }: { current: StudioRoomId; onRoom: (room: StudioRoomId) => void }) {
  return (
    <div role="group" aria-label="Room" className="grid grid-cols-4 border border-hairline-dark">
      {studioRooms.map((r) => (
        <button
          key={r.id}
          type="button"
          aria-pressed={r.id === current}
          onClick={() => onRoom(r.id)}
          className="spec min-h-11 border-r border-hairline-dark px-1.5 py-2 text-[9.5px] leading-tight uppercase tracking-[0.12em] text-alabaster/75 transition-colors last:border-r-0 hover:text-alabaster aria-pressed:bg-bronze/15 aria-pressed:text-alabaster"
        >
          {r.name}
        </button>
      ))}
    </div>
  );
}

/** Stable empty list for the selector before the saved designs rehydrate. */
const NO_SAVED: SavedDesign[] = [];

function CompareControl() {
  const compare = useStudioStore((s) => s.compare);
  const setCompare = useStudioStore((s) => s.setCompare);
  const against = useStudioStore((s) => s.against);
  const setAgainst = useStudioStore((s) => s.setAgainst);
  const saved = useSanctuaryStore((s) => (s.hasHydrated ? s.savedDesigns : NO_SAVED));
  const id = useId();
  const value = against.kind === "saved" && saved.some((d) => d.id === against.id) ? against.id : "standard";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" aria-pressed={compare} onClick={() => setCompare(!compare)} className={cx(chip, "gap-2")}>
        <Columns2 className="size-3.5" strokeWidth={1.4} aria-hidden="true" /> Compare
      </button>
      {compare && (
        <>
          <label htmlFor={id} className="sr-only">
            Compare your design with
          </label>
          <select
            id={id}
            value={value}
            onChange={(e) => setAgainst(e.target.value === "standard" ? { kind: "standard" } : { kind: "saved", id: e.target.value })}
            className="spec h-8 max-w-[12rem] border border-hairline-dark bg-navy-deep/60 px-2 text-[10px] uppercase tracking-[0.14em] text-alabaster/90"
          >
            <option value="standard">vs Sukoon Standard</option>
            {saved.map((d) => (
              <option key={d.id} value={d.id}>
                vs {d.name}
              </option>
            ))}
          </select>
        </>
      )}
    </div>
  );
}

function InspectorHeader({ design, onRoom }: { design: DesignConfig; onRoom: (room: StudioRoomId) => void }) {
  const undo = useSanctuaryStore((s) => s.undo);
  const redo = useSanctuaryStore((s) => s.redo);
  const reset = useSanctuaryStore((s) => s.resetToStandard);
  const canUndo = useCanUndo();
  const canRedo = useCanRedo();
  const room = getStudioRoom(design.room);
  return (
    <div className="space-y-3 border-b border-hairline-dark p-4 lg:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={eyebrow}>Decor Studio</p>
          <h2 className="mt-1 truncate font-display text-[1.6rem] leading-tight font-light">{room.name}</h2>
        </div>
        <div className="flex shrink-0 gap-1.5">
          <button type="button" onClick={undo} disabled={!canUndo} className={cx(iconButton, "disabled:opacity-35")} aria-label="Undo" title="Undo (Ctrl+Z)">
            <Undo2 className="size-4" strokeWidth={1.3} aria-hidden="true" />
          </button>
          <button type="button" onClick={redo} disabled={!canRedo} className={cx(iconButton, "disabled:opacity-35")} aria-label="Redo" title="Redo (Ctrl+Shift+Z)">
            <Redo2 className="size-4" strokeWidth={1.3} aria-hidden="true" />
          </button>
        </div>
      </div>
      <RoomTabs current={design.room} onRoom={onRoom} />
      <div className="flex flex-wrap items-center gap-2">
        <UnitChip unitId={design.unitId} />
        <button type="button" onClick={reset} className={cx(chip, "gap-2")}>
          <RotateCcw className="size-3.5" strokeWidth={1.4} aria-hidden="true" /> Reset to Standard
        </button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CompareControl />
        <Link
          href={exploreHref({ view: "scene", scene: room.scene })}
          className="spec inline-flex h-8 items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-alabaster/85 transition-colors hover:text-alabaster"
        >
          <Orbit className="size-3.5" strokeWidth={1.4} aria-hidden="true" /> Tour This Room in 360°
        </Link>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Themes                                                              */
/* ------------------------------------------------------------------ */

function ThemeStrip({ active }: { active: DesignConfig["theme"] }) {
  const applyTheme = useSanctuaryStore((s) => s.applyTheme);
  return (
    <section aria-labelledby="themes-title" className="border-b border-hairline-dark p-4 lg:p-5">
      <SectionTitle id="themes-title">Signature themes</SectionTitle>
      <div className="grid grid-cols-2 gap-2">
        {themes.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={active === t.id}
            onClick={() => applyTheme(t.id)}
            className="group border border-hairline-dark p-2.5 text-left transition-colors hover:border-alabaster/40 aria-pressed:border-bronze aria-pressed:bg-bronze/10"
          >
            <span className="flex h-3" aria-hidden="true">
              {t.swatches.map((s) => (
                <span key={s} className="flex-1" style={{ backgroundColor: s }} />
              ))}
            </span>
            <span className="mt-2 block text-[12.5px] leading-snug text-alabaster">{t.name}</span>
            <span className="mt-0.5 block text-[11px] leading-snug text-alabaster/70">{t.mood}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Option groups                                                       */
/* ------------------------------------------------------------------ */

function OptionGroup<K extends LayerKey>({ layer, title, design }: { layer: K; title: string; design: DesignConfig }) {
  const setLayer = useSanctuaryStore((s) => s.setLayer);
  const room = getStudioRoom(design.room);
  const options: readonly OptionDef<DesignConfig[K]>[] = layerOptions[layer];
  const titleId = useId();
  return (
    <section aria-labelledby={titleId}>
      <SectionTitle id={titleId}>{title}</SectionTitle>
      <div role="group" aria-labelledby={titleId} className="grid gap-1.5">
        {options.map((o) => {
          const on = design[layer] === o.id;
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={on}
              onClick={() => setLayer(layer, o.id)}
              className="flex items-center gap-3 border border-hairline-dark p-2 text-left transition-colors hover:border-alabaster/40 aria-pressed:border-bronze aria-pressed:bg-bronze/10"
            >
              <span aria-hidden="true" className="size-9 shrink-0 border border-hairline-dark" style={{ backgroundColor: o.swatch }} />
              <span className="min-w-0 flex-1">
                <span className="block text-[12.5px] leading-snug text-alabaster">{o.label}</span>
                <span className="block truncate text-[11px] leading-snug text-alabaster/70">{o.note}</span>
              </span>
              <span className="spec shrink-0 text-[10px] text-alabaster/80">{formatDelta(optionDelta(room, layer, o))}</span>
              {on && <Check className="size-3.5 shrink-0 text-bronze" strokeWidth={1.6} aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function Accents({ design }: { design: DesignConfig }) {
  const toggleAccent = useSanctuaryStore((s) => s.toggleAccent);
  return (
    <section aria-labelledby="accents-title">
      <SectionTitle id="accents-title">Accents</SectionTitle>
      <div className="grid gap-1.5">
        {accentOptions.map((a) => {
          const on = design.accents[a.id];
          return (
            <button
              key={a.id}
              type="button"
              role="switch"
              aria-checked={on}
              onClick={() => toggleAccent(a.id)}
              className="flex items-center gap-3 border border-hairline-dark p-2.5 text-left transition-colors hover:border-alabaster/40 aria-checked:border-bronze aria-checked:bg-bronze/10"
            >
              <span aria-hidden="true" className={cx("relative h-4 w-7 shrink-0 border transition-colors", on ? "border-bronze bg-bronze/30" : "border-hairline-dark")}>
                <span className={cx("absolute top-0.5 size-2.5 transition-[left] duration-300", on ? "left-[0.9rem] bg-bronze" : "left-0.5 bg-alabaster/60")} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[12.5px] leading-snug text-alabaster">{a.label}</span>
                <span className="block truncate text-[11px] leading-snug text-alabaster/70">{a.note}</span>
              </span>
              <span className="spec shrink-0 text-[10px] text-alabaster/80">+{formatIndicative(a.costInr)}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Lighting                                                            */
/* ------------------------------------------------------------------ */

function KelvinControl({ kelvin }: { kelvin: number }) {
  const setKelvin = useSanctuaryStore((s) => s.setKelvin);
  const id = useId();
  // One drag (or one key press) is one undo step: preview while moving, commit on release.
  const commit = () => {
    const s = useSanctuaryStore.getState();
    if (s.gestureStart) s.setKelvin(s.design.kelvin, false);
  };
  const span = kelvinRange.max - kelvinRange.min;
  const track = `linear-gradient(90deg, ${kelvinToHex(kelvinRange.min)}, ${kelvinToHex(3000)}, ${kelvinToHex(kelvinRange.max)})`;
  return (
    <section aria-labelledby={`${id}-title`}>
      <div className="mb-3 flex items-baseline justify-between">
        <h3 id={`${id}-title`} className={eyebrow}>
          Colour temperature
        </h3>
        <output htmlFor={id} className="spec text-[12px] text-alabaster">
          {formatKelvin(kelvin)}
        </output>
      </div>
      <label htmlFor={id} className="sr-only">
        Colour temperature in kelvin
      </label>
      <input
        id={id}
        type="range"
        min={kelvinRange.min}
        max={kelvinRange.max}
        step={kelvinRange.step}
        value={kelvin}
        aria-valuetext={`${formatKelvin(kelvin)}, ${nearestStop(kelvin).label}`}
        onChange={(e) => setKelvin(Number(e.target.value), true)}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
        className="studio-range w-full"
        style={{ backgroundImage: track }}
      />
      <div className="relative mt-2 h-9">
        {kelvinStops.map((s) => {
          const left = ((s.kelvin - kelvinRange.min) / span) * 100;
          return (
            <button
              key={s.kelvin}
              type="button"
              onClick={() => setKelvin(s.kelvin, false)}
              aria-pressed={Math.abs(kelvin - s.kelvin) < 1}
              className="spec absolute top-0 flex -translate-x-1/2 flex-col items-center gap-0.5 text-[9.5px] uppercase tracking-[0.1em] text-alabaster/70 transition-colors first:translate-x-0 first:items-start last:-translate-x-full last:items-end hover:text-alabaster aria-pressed:text-alabaster"
              style={{ left: `${left}%` }}
            >
              <span>{s.label}</span>
              <span className="text-alabaster/55">{formatKelvin(s.kelvin)}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function nearestStop(kelvin: number) {
  return [...kelvinStops].sort((a, b) => Math.abs(a.kelvin - kelvin) - Math.abs(b.kelvin - kelvin))[0];
}

function LightingPanel({ design }: { design: DesignConfig }) {
  const setTimeOfDay = useSanctuaryStore((s) => s.setTimeOfDay);
  return (
    <div className="space-y-6">
      <section aria-labelledby="time-title">
        <SectionTitle id="time-title">Time of day</SectionTitle>
        <div role="group" aria-labelledby="time-title" className="grid grid-cols-4 border border-hairline-dark">
          {timesOfDay.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={design.timeOfDay === t.id}
              onClick={() => setTimeOfDay(t.id)}
              className="spec h-10 border-r border-hairline-dark text-[10px] uppercase tracking-[0.14em] text-alabaster/75 transition-colors last:border-r-0 hover:text-alabaster aria-pressed:bg-bronze/15 aria-pressed:text-alabaster"
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>
      <KelvinControl kelvin={design.kelvin} />
      <p className="text-[11.5px] leading-relaxed text-alabaster/70">
        Colour temperature drives every lamp in the room, the cove (with the Recessed Cove ceiling) and the pendants. Sun, sky and the ridge line follow the time of day.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Tabs                                                                */
/* ------------------------------------------------------------------ */

const TABS: { id: InspectorTab; label: string }[] = [
  { id: "surfaces", label: "Surfaces" },
  { id: "furniture", label: "Furniture" },
  { id: "lighting", label: "Lighting" },
];

function TabPanels({ design }: { design: DesignConfig }) {
  const tab = useStudioStore((s) => s.tab);
  const setTab = useStudioStore((s) => s.setTab);
  const base = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const room = getStudioRoom(design.room);

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = TABS.findIndex((t) => t.id === tab);
    let next = -1;
    if (e.key === "ArrowRight") next = (i + 1) % TABS.length;
    else if (e.key === "ArrowLeft") next = (i + TABS.length - 1) % TABS.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = TABS.length - 1;
    if (next < 0) return;
    e.preventDefault();
    setTab(TABS[next].id);
    refs.current[next]?.focus();
  };

  return (
    <div>
      <div role="tablist" aria-label="Customise" onKeyDown={onKey} className="sticky top-0 z-[1] grid grid-cols-3 border-b border-hairline-dark bg-navy-panel">
        {TABS.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            id={`${base}-tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={`${base}-panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            className="spec relative h-11 text-[10px] uppercase tracking-[0.18em] text-alabaster/70 transition-colors hover:text-alabaster aria-selected:text-alabaster aria-selected:after:absolute aria-selected:after:inset-x-0 aria-selected:after:bottom-0 aria-selected:after:h-px aria-selected:after:bg-bronze"
          >
            {t.label}
          </button>
        ))}
      </div>
      <div id={`${base}-panel-${tab}`} role="tabpanel" aria-labelledby={`${base}-tab-${tab}`} tabIndex={0} className="space-y-6 p-4 lg:p-5">
        {tab === "surfaces" && (
          <>
            <OptionGroup layer="flooring" title={`Flooring · ${room.floorAreaSqft} sq.ft.`} design={design} />
            <OptionGroup layer="wall" title={`Wall finish · ${room.wallAreaSqft} sq.ft.`} design={design} />
            <OptionGroup layer="ceiling" title={`Ceiling · ${room.ceilingAreaSqft} sq.ft.`} design={design} />
          </>
        )}
        {tab === "furniture" && (
          <>
            <OptionGroup layer="seating" title={room.slotLabels.seating} design={design} />
            <OptionGroup layer="table" title={room.slotLabels.table} design={design} />
            <OptionGroup layer="rug" title={room.slotLabels.rug} design={design} />
            <Accents design={design} />
          </>
        )}
        {tab === "lighting" && <LightingPanel design={design} />}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Investment and actions                                              */
/* ------------------------------------------------------------------ */

function InvestmentBar({ design }: { design: DesignConfig }) {
  const [open, setOpen] = useState(false);
  const money = investmentFor(design);
  const ledgerId = useId();
  return (
    <section aria-labelledby="investment-title" className="p-4 lg:px-5">
      <div className="flex items-center justify-between gap-3">
        <h3 id="investment-title" className={eyebrow}>
          Indicative Upgrade Estimate
        </h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={ledgerId}
          onClick={() => setOpen(!open)}
          className="spec inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] text-alabaster/80 hover:text-alabaster"
        >
          Ledger {open ? <ChevronDown className="size-3.5" strokeWidth={1.4} aria-hidden="true" /> : <ChevronUp className="size-3.5" strokeWidth={1.4} aria-hidden="true" />}
        </button>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-3">
        <div>
          <dt className="text-[10.5px] leading-snug text-alabaster/70">{money.baseLabel}</dt>
          <dd className="spec mt-1 text-[13px] text-alabaster">{formatIndicative(money.baseInr)}</dd>
        </div>
        <div>
          <dt className="text-[10.5px] leading-snug text-alabaster/70">Upgrades</dt>
          <dd className="spec mt-1 text-[13px] text-alabaster">{formatDelta(money.upgradesInr)}</dd>
        </div>
        <div>
          <dt className="text-[10.5px] leading-snug text-alabaster/70">{money.baseIsFrom ? "Total, from" : "Total"}</dt>
          <dd className="spec mt-1 text-[13px] text-bronze">{formatIndicative(money.totalInr)}</dd>
        </div>
      </dl>
      <div id={ledgerId} hidden={!open} className="mt-3 max-h-56 overflow-y-auto overscroll-contain border-t border-hairline-dark" data-lenis-prevent>
        <table className="w-full text-left text-[11.5px]">
          <caption className="sr-only">Upgrade ledger for the {getStudioRoom(design.room).name}</caption>
          <thead>
            <tr className="spec text-[9.5px] uppercase tracking-[0.14em] text-alabaster/60">
              <th scope="col" className="py-2 font-normal">
                Layer
              </th>
              <th scope="col" className="py-2 font-normal">
                Qty
              </th>
              <th scope="col" className="py-2 text-right font-normal">
                Delta
              </th>
            </tr>
          </thead>
          <tbody>
            {money.items.map((item) => (
              <tr key={item.key} className="border-t border-hairline-dark align-top">
                <th scope="row" className="py-2 pr-2 font-normal">
                  <span className="block text-alabaster/70">{item.layer}</span>
                  <span className="block text-alabaster">{item.selection}</span>
                </th>
                <td className="spec py-2 pr-2 text-[10.5px] whitespace-nowrap text-alabaster/80">{item.quantity}</td>
                <td className="spec py-2 text-right text-[10.5px] whitespace-nowrap text-alabaster">{formatDelta(item.deltaInr)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[10.5px] leading-relaxed text-alabaster/65">{pricingNote.note}</p>
    </section>
  );
}

function SaveForm({ onDone }: { onDone: () => void }) {
  const saveDesign = useSanctuaryStore((s) => s.saveDesign);
  const notify = useStudioStore((s) => s.notify);
  const [name, setName] = useState("");
  const id = useId();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const label = name.trim() || "Untitled Sanctuary";
    saveDesign(label);
    notify(`Saved “${label}” to your sanctuary list.`);
    onDone();
  };
  return (
    <form onSubmit={submit} className="col-span-2 flex gap-2">
      <label htmlFor={id} className="sr-only">
        Preset name
      </label>
      <input
        id={id}
        autoFocus
        value={name}
        maxLength={48}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            onDone();
          }
        }}
        placeholder="Name this sanctuary"
        className="h-10 min-w-0 flex-1 border border-hairline-dark bg-navy-deep/60 px-3 text-[13px] text-alabaster placeholder:text-alabaster/50"
      />
      <button type="submit" className={cx(iconButton, "size-10")} aria-label="Save preset">
        <Check className="size-4" strokeWidth={1.4} aria-hidden="true" />
      </button>
      <button type="button" onClick={onDone} className={cx(iconButton, "size-10")} aria-label="Cancel">
        <X className="size-4" strokeWidth={1.4} aria-hidden="true" />
      </button>
    </form>
  );
}

const actionButton =
  "spec inline-flex h-10 items-center justify-center gap-2 border border-hairline-dark px-3 text-[10px] uppercase tracking-[0.16em] text-alabaster/90 transition-colors hover:border-alabaster/50 hover:text-alabaster disabled:opacity-50";

function Actions({ design }: { design: DesignConfig }) {
  const notify = useStudioStore((s) => s.notify);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const code = encodeDesign(design);

  const copyLink = async () => {
    const { shareUrlFor } = await import("./dossier");
    const url = shareUrlFor(design, window.location.origin);
    try {
      await navigator.clipboard.writeText(url);
      notify("Share link copied. Anyone with it opens this exact design.");
    } catch {
      window.prompt("Copy this share link:", url);
    }
  };

  const download = async () => {
    setBusy(true);
    try {
      const { downloadDossier, shareUrlFor } = await import("./dossier");
      await downloadDossier({ design, shareUrl: shareUrlFor(design, window.location.origin) });
      notify("Sanctuary Dossier downloaded.");
    } catch {
      notify("The dossier couldn't be prepared. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-2 gap-2 border-t border-hairline-dark p-4 lg:px-5 lg:pb-5">
      {saving ? (
        <SaveForm onDone={() => setSaving(false)} />
      ) : (
        <button type="button" onClick={() => setSaving(true)} className={actionButton}>
          <BookmarkPlus className="size-3.5" strokeWidth={1.4} aria-hidden="true" /> Save Preset
        </button>
      )}
      <button type="button" onClick={copyLink} className={actionButton}>
        <LinkIcon className="size-3.5" strokeWidth={1.4} aria-hidden="true" /> Copy Share Link
      </button>
      <button type="button" onClick={download} disabled={busy} aria-busy={busy} className={actionButton}>
        <FileDown className="size-3.5" strokeWidth={1.4} aria-hidden="true" /> {busy ? "Preparing…" : "Dossier PDF"}
      </button>
      <Link href={inquireHref({ design: code, unit: design.unitId ?? undefined })} className={cx(actionButton, "border-bronze/70 bg-bronze/15", saving && "col-span-2")}>
        <Send className="size-3.5" strokeWidth={1.4} aria-hidden="true" /> Attach to Inquiry
      </Link>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function StudioInspector({ onRoom }: { onRoom: (room: StudioRoomId) => void }) {
  const design = useSanctuaryStore((s) => s.design);
  const sheet = useStudioStore((s) => s.sheet);
  const setSheet = useStudioStore((s) => s.setSheet);
  const money = investmentFor(design);
  const room = getStudioRoom(design.room);
  const bodyId = useId();

  return (
    <aside
      aria-label="Decor Studio controls"
      className={cx(
        panel,
        "pointer-events-auto flex min-h-0 flex-col border-y-0 border-r-0 bg-navy-panel",
        "max-lg:absolute max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-30 max-lg:border-x-0 max-lg:border-t",
        sheet ? "max-lg:h-[min(78svh,44rem)]" : "max-lg:h-auto",
        "lg:h-full",
      )}
    >
      {/* Mobile sheet handle */}
      <button
        type="button"
        aria-expanded={sheet}
        aria-controls={bodyId}
        onClick={() => setSheet(!sheet)}
        className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-hairline-dark px-4 text-left lg:hidden"
      >
        <span className="min-w-0">
          <span className={cx(eyebrow, "block")}>Customise · {room.name}</span>
          <span className="spec mt-0.5 block text-[12px] text-alabaster">
            {formatDelta(money.upgradesInr)} <span className="text-alabaster/65">upgrades</span>
          </span>
        </span>
        {sheet ? <ChevronDown className="size-4 shrink-0" strokeWidth={1.4} aria-hidden="true" /> : <ChevronUp className="size-4 shrink-0" strokeWidth={1.4} aria-hidden="true" />}
      </button>

      <div id={bodyId} className={cx("min-h-0 flex-1 flex-col", sheet ? "flex" : "max-lg:hidden lg:flex")}>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" data-lenis-prevent>
          <InspectorHeader design={design} onRoom={onRoom} />
          <ThemeStrip active={design.theme} />
          <TabPanels design={design} />
        </div>
        <div className="shrink-0 border-t border-hairline-dark bg-navy-raised">
          <InvestmentBar design={design} />
          <Actions design={design} />
        </div>
      </div>
    </aside>
  );
}
