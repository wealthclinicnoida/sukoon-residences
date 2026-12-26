"use client";

import { ArrowUpRight, Info, Paperclip, X } from "lucide-react";
import Link from "next/link";
import { useId, type ReactNode } from "react";
import { StatusSwatch } from "@/components/explore/ui/plans";
import { monoLabel } from "@/components/ui/chips";
import { accentOptions, getOption, getStudioRoom, getTheme, layerLabels, timesOfDay, upgradeTotal, type DesignConfig, type LayerKey } from "@/data/customizer";
import { getLevel, getTypology, getUnit, residentialLevels, UNIT_STATUS_LABELS, unitsOnLevel } from "@/data/residences";
import { designReference, encodeDesign } from "@/lib/design-code";
import { formatCrore, formatDelta, formatKelvin } from "@/lib/format";
import { residencesHref, studioHref } from "@/lib/routes";
import { cx } from "@/lib/cx";
import { useSanctuaryStore } from "@/store/useSanctuaryStore";
import { useInquiry } from "./inquiry-store";

const LAYERS: LayerKey[] = ["flooring", "wall", "ceiling", "seating", "table", "rug"];
const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });

export const selectClass =
  "h-11 w-full appearance-none border border-ink/25 bg-transparent bg-[length:12px] bg-[right_0.9rem_center] bg-no-repeat pr-9 pl-3 text-sm outline-none transition-colors hover:border-ink/50 focus-visible:border-ink disabled:opacity-50 [background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M2 4l4 4 4-4' fill='none' stroke='%23161513' stroke-width='1'/%3E%3C/svg%3E\")]";

/** Everything the concierge needs to know about a design, from its share code. */
export function describeDesign(config: DesignConfig) {
  const code = encodeDesign(config);
  const unit = config.unitId ? getUnit(config.unitId) : undefined;
  return {
    code,
    reference: designReference(config),
    theme: config.theme ? getTheme(config.theme).name : "Custom mix",
    room: getStudioRoom(config.room).name,
    lighting: `${timesOfDay.find((t) => t.id === config.timeOfDay)?.label ?? config.timeOfDay} · ${formatKelvin(config.kelvin)}`,
    upgrade: formatDelta(upgradeTotal(config)),
    pricedAgainst: unit ? `Residence ${unit.code}` : "Sky Villa show residence",
    accents: accentOptions.filter((a) => config.accents[a.id]).map((a) => a.label),
    swatches: LAYERS.map((layer) => {
      const o = getOption(layer, config[layer]);
      return { layer, name: layerLabels[layer], label: o.label, swatch: o.swatch };
    }),
    studio: studioHref({ room: config.room, design: code }),
  };
}

/**
 * The inquiry's attachments: a Decor Studio design (from the link, or one of the
 * visitor's saved designs, read only after rehydration) and a residence (from the link,
 * or any residence chosen from the inventory). Both can be changed or detached.
 */
export function Attachments() {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <DesignAttachment />
      <ResidenceAttachment />
    </div>
  );
}

function Card({ title, children, attached }: { title: string; children: ReactNode; attached: boolean }) {
  return (
    <section aria-label={title} className={cx("flex flex-col border p-5 transition-colors duration-500", attached ? "border-ink/70 bg-travertine/50" : "border-dashed border-ink/25")}>
      <p className={cx(monoLabel, "flex items-center gap-2 text-[9.5px] text-taupe-text")}>
        <Paperclip className="size-3" strokeWidth={1.25} aria-hidden="true" /> {title}
        <span className="ml-auto">{attached ? "Attached" : "Optional"}</span>
      </p>
      {children}
    </section>
  );
}

function DesignAttachment() {
  const id = useId();
  const design = useInquiry((s) => s.design);
  const notice = useInquiry((s) => s.notice);
  const attachDesign = useInquiry((s) => s.attachDesign);
  const hydrated = useSanctuaryStore((s) => s.hasHydrated);
  const saved = useSanctuaryStore((s) => s.savedDesigns);
  const d = design ? describeDesign(design.config) : null;
  const savedValue = design?.source === "saved" ? (design.savedId ?? "") : "";

  return (
    <Card title="Decor Studio design" attached={!!d}>
      {notice?.kind === "design" && (
        <p role="status" className="mt-4 flex gap-2.5 border-l border-bronze pl-3 text-[12.5px] leading-relaxed text-ink-muted">
          <Info className="mt-0.5 size-3.5 shrink-0 text-bronze-deep" strokeWidth={1.25} aria-hidden="true" />
          {notice.text}
        </p>
      )}

      {d ? (
        <div className="mt-4">
          <div className="flex items-start gap-4">
            <ul className="grid shrink-0 grid-cols-3 gap-px border border-hairline bg-hairline" aria-label="Finishes">
              {d.swatches.map((s) => (
                <li key={s.layer} className="size-5" style={{ backgroundColor: s.swatch }} title={`${s.name}: ${s.label}`}>
                  <span className="sr-only">
                    {s.name}: {s.label}
                  </span>
                </li>
              ))}
            </ul>
            <div className="min-w-0">
              <p className="font-display text-[1.6rem] leading-none font-light">{design?.source === "saved" && design.name ? design.name : d.theme}</p>
              <p className="spec mt-2 text-[11px] text-taupe-text">
                {d.reference} · {design?.source === "saved" ? "saved on this device" : "from your link"}
              </p>
            </div>
          </div>
          <dl className="mt-5 grid grid-cols-2 border-t border-hairline text-[12px]">
            {(
              [
                ["Theme", d.theme],
                ["Room", d.room],
                ["Lighting", d.lighting],
                ["Upgrade est.", d.upgrade],
                ["Priced on", d.pricedAgainst],
                ["Accents", d.accents.length ? d.accents.join(", ") : "None"],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="border-b border-hairline py-2 odd:pr-3 even:border-l even:pl-3">
                <dt className={cx(monoLabel, "text-[9px] text-taupe-text")}>{k}</dt>
                <dd className="spec mt-0.5 truncate" title={v}>
                  {v}
                </dd>
              </div>
            ))}
          </dl>
          <p className="spec mt-3 truncate text-[10.5px] text-taupe-text" title={d.studio}>
            {d.studio}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link href={d.studio} className="spec inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] underline-offset-[5px] hover:underline">
              Open in the Studio <ArrowUpRight className="size-3" strokeWidth={1.25} aria-hidden="true" />
            </Link>
            <button type="button" onClick={() => attachDesign(null)} className="spec inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-taupe-text hover:text-ink">
              <X className="size-3" strokeWidth={1.25} aria-hidden="true" /> Detach
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-4 text-[13px] leading-relaxed text-ink-muted">Share a room you have composed in the Decor Studio, so the concierge can prepare its finishes and the indicative upgrade estimate.</p>
      )}

      <div className="mt-auto pt-5">
        {hydrated && saved.length === 0 ? (
          <p className={cx(monoLabel, "text-[9.5px] text-taupe-text")}>Saved designs</p>
        ) : (
          <label htmlFor={`${id}-saved`} className={cx(monoLabel, "text-[9.5px] text-taupe-text")}>
            {d ? "Or attach a saved design instead" : "Attach a saved design"}
          </label>
        )}
        {!hydrated ? (
          <select id={`${id}-saved`} disabled className={cx(selectClass, "mt-2")}>
            <option>Loading saved designs…</option>
          </select>
        ) : saved.length === 0 ? (
          <p className="mt-2 text-[12.5px] text-taupe-text">
            No saved designs on this device yet.{" "}
            <Link href={studioHref()} className="underline underline-offset-4 hover:text-ink">
              Open the Decor Studio
            </Link>
          </p>
        ) : (
          <select
            id={`${id}-saved`}
            value={savedValue}
            onChange={(e) => {
              const s = saved.find((x) => x.id === e.target.value);
              if (s) attachDesign({ config: s.config, source: "saved", savedId: s.id, name: s.name });
            }}
            className={cx(selectClass, "mt-2")}
          >
            <option value="" disabled>
              Choose from {saved.length} saved design{saved.length === 1 ? "" : "s"}
            </option>
            {saved.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · {getStudioRoom(s.config.room).name} · {dateFormat.format(s.updatedAt)}
              </option>
            ))}
          </select>
        )}
      </div>
    </Card>
  );
}

function ResidenceAttachment() {
  const id = useId();
  const unitId = useInquiry((s) => s.unitId);
  const notice = useInquiry((s) => s.notice);
  const attachUnit = useInquiry((s) => s.attachUnit);
  const unit = unitId ? getUnit(unitId) : undefined;
  const t = unit ? getTypology(unit.typologyId) : null;

  return (
    <Card title="Residence" attached={!!unit}>
      {notice?.kind === "unit" && (
        <p role="status" className="mt-4 flex gap-2.5 border-l border-bronze pl-3 text-[12.5px] leading-relaxed text-ink-muted">
          <Info className="mt-0.5 size-3.5 shrink-0 text-bronze-deep" strokeWidth={1.25} aria-hidden="true" />
          {notice.text}
        </p>
      )}

      {unit && t ? (
        <div className="mt-4">
          <p className="font-display text-[1.6rem] leading-none font-light">Residence {unit.code}</p>
          <p className="spec mt-2 text-[11px] text-taupe-text">
            {t.name} · {t.bhkLabel} · {unit.levelId} {getLevel(unit.levelId).label}
          </p>
          <dl className="mt-5 grid grid-cols-2 border-t border-hairline text-[12px]">
            <div className="border-b border-hairline py-2 pr-3">
              <dt className={cx(monoLabel, "text-[9px] text-taupe-text")}>Status</dt>
              <dd className="spec mt-0.5 inline-flex items-center gap-2">
                <StatusSwatch status={unit.status} />
                {UNIT_STATUS_LABELS[unit.status]}
              </dd>
            </div>
            <div className="border-b border-l border-hairline py-2 pl-3">
              <dt className={cx(monoLabel, "text-[9px] text-taupe-text")}>Indicative</dt>
              <dd className="spec mt-0.5">{unit.status === "sold" ? "Sold" : formatCrore(unit.priceInr)}</dd>
            </div>
          </dl>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link href={residencesHref({ unit: unit.id })} className="spec inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] underline-offset-[5px] hover:underline">
              Plan &amp; details <ArrowUpRight className="size-3" strokeWidth={1.25} aria-hidden="true" />
            </Link>
            <button type="button" onClick={() => attachUnit(null)} className="spec inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-taupe-text hover:text-ink">
              <X className="size-3" strokeWidth={1.25} aria-hidden="true" /> Detach
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-4 text-[13px] leading-relaxed text-ink-muted">Name the residence you have in mind, or leave this open and the concierge will suggest homes that suit.</p>
      )}

      <div className="mt-auto pt-5">
        <label htmlFor={`${id}-unit`} className={cx(monoLabel, "text-[9.5px] text-taupe-text")}>
          {unit ? "Change residence" : "Attach a residence"}
        </label>
        <select id={`${id}-unit`} value={unit?.id ?? ""} onChange={(e) => attachUnit(e.target.value || null)} className={cx(selectClass, "mt-2")}>
          <option value="">No residence attached</option>
          {residentialLevels.map((level) => (
            <optgroup key={level.id} label={`${level.id} · ${level.label}`}>
              {unitsOnLevel(level.id).map((u) => (
                <option key={u.id} value={u.id} disabled={u.status === "sold" && u.id !== unit?.id}>
                  {u.code} · {getTypology(u.typologyId).name} · {UNIT_STATUS_LABELS[u.status]}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>
    </Card>
  );
}
