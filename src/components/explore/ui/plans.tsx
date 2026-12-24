"use client";

/**
 * Architectural drawings for /explore, drawn in plan metres (1 SVG unit = 1 m)
 * with 1px non-scaling hairlines: the dimensioned unit plan, the live floor plate,
 * and the minimap used inside the 360° tour.
 */
import { useId, type CSSProperties, type KeyboardEvent } from "react";
import type { LevelId } from "@/data/ids";
import {
  getTypology,
  plateForLevel,
  slotFootprint,
  UNIT_STATUS_LABELS,
  unitsOnLevel,
  type PlanLevel,
  type PlanRoom,
  type Unit,
  type UnitStatus,
} from "@/data/residences";
import type { PlanRect } from "@/data/types";
import { formatDimensions, formatMetres } from "@/lib/format";
import { cx } from "@/lib/cx";

const HAIR = { vectorEffect: "non-scaling-stroke" as const };
const INK = "rgba(244,241,234,0.62)";
const BRONZE = "#A88B5D";

function patternIds(raw: string) {
  const id = raw.replace(/[^a-zA-Z0-9]/g, "");
  return { deck: `deck${id}`, void: `void${id}`, core: `core${id}`, release: `rel${id}` };
}

function Patterns({ ids }: { ids: ReturnType<typeof patternIds> }) {
  return (
    <defs>
      <pattern id={ids.deck} width="0.45" height="0.45" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line x1="0" y1="0" x2="0" y2="0.45" stroke={BRONZE} strokeOpacity="0.45" strokeWidth="0.035" />
      </pattern>
      <pattern id={ids.void} width="0.6" height="0.6" patternUnits="userSpaceOnUse">
        <path d="M0 0 L0.6 0.6 M0.6 0 L0 0.6" stroke="#F4F1EA" strokeOpacity="0.16" strokeWidth="0.03" />
      </pattern>
      <pattern id={ids.core} width="0.5" height="0.5" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
        <line x1="0" y1="0" x2="0" y2="0.5" stroke="#F4F1EA" strokeOpacity="0.22" strokeWidth="0.05" />
      </pattern>
      <pattern id={ids.release} width="0.7" height="0.7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="0.7" height="0.7" fill={BRONZE} fillOpacity="0.08" />
        <line x1="0" y1="0" x2="0" y2="0.7" stroke={BRONZE} strokeOpacity="0.55" strokeWidth="0.06" />
      </pattern>
    </defs>
  );
}

/** Rect in a plan rotated 180° inside its own footprint (south-facing homes). */
export function rotateRect(r: PlanRect, plan: { width: number; depth: number }, rotation: 0 | 180): PlanRect {
  if (rotation === 0) return r;
  return { x: plan.width - (r.x + r.w), y: plan.depth - (r.y + r.d), w: r.w, d: r.d };
}

function roomFill(room: PlanRoom, ids: ReturnType<typeof patternIds>): string {
  if (room.kind === "deck") return `url(#${ids.deck})`;
  if (room.kind === "void") return `url(#${ids.void})`;
  if (room.kind === "bath") return "rgba(244,241,234,0.075)";
  if (room.kind === "service" || room.kind === "stair") return "rgba(244,241,234,0.05)";
  return "rgba(244,241,234,0.028)";
}

function activate(e: KeyboardEvent, fn: () => void) {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    fn();
  }
}

/* ------------------------------------------------------------------ */
/* Unit / level plan                                                   */
/* ------------------------------------------------------------------ */

export interface PlanMarker {
  x: number;
  y: number;
  yaw: number;
  hfov: number;
}

interface PlanSvgProps {
  plan: PlanLevel;
  title: string;
  rotation?: 0 | 180;
  /** Overall and per-room dimensions (unit card). */
  dimensions?: boolean;
  /** Minimap styling: short labels only. */
  compact?: boolean;
  highlight?: string | null;
  canPick?: (room: PlanRoom) => boolean;
  onPick?: (room: PlanRoom) => void;
  pickLabel?: (room: PlanRoom) => string;
  marker?: PlanMarker | null;
  className?: string;
}

/** Wedge for the camera's field of view, in plan space (y grows south). */
function viewCone(m: PlanMarker, r: number): string {
  const a0 = ((m.yaw - m.hfov / 2) * Math.PI) / 180;
  const a1 = ((m.yaw + m.hfov / 2) * Math.PI) / 180;
  const p = (a: number) => `${(m.x + Math.sin(a) * r).toFixed(3)} ${(m.y - Math.cos(a) * r).toFixed(3)}`;
  const large = m.hfov > 180 ? 1 : 0;
  return `M ${m.x} ${m.y} L ${p(a0)} A ${r} ${r} 0 ${large} 1 ${p(a1)} Z`;
}

export function PlanSvg({ plan, title, rotation = 0, dimensions = false, compact = false, highlight, canPick, onPick, pickLabel, marker, className }: PlanSvgProps) {
  const ids = patternIds(useId());
  const pad = dimensions ? 1.9 : 0.35;
  const W = plan.width;
  const D = plan.depth;
  return (
    // role="img" would make the pickable rooms presentational, so interactive plans are a group.
    <svg
      viewBox={`${-pad} ${-pad} ${W + pad * 2} ${D + pad * 2}`}
      role={onPick ? "group" : "img"}
      aria-label={title}
      className={cx("block h-auto w-full select-none", className)}
    >
      <title>{title}</title>
      <Patterns ids={ids} />
      {plan.rooms.map((room) => {
        const r = rotateRect(room.rect, plan, rotation);
        const picked = highlight === room.id;
        const pickable = !!onPick && (canPick?.(room) ?? true);
        const showName = compact ? pickable : r.w >= 2.2 && r.d >= 1.5;
        const showDims = dimensions && r.w >= 2.4 && r.d >= 2.0;
        const fontSize = compact ? 0.62 : Math.min(0.42, Math.max(0.28, r.w / 12));
        const body = (
          <>
            <rect x={r.x} y={r.y} width={r.w} height={r.d} fill={picked ? "rgba(168,139,93,0.32)" : roomFill(room, ids)} stroke={picked ? BRONZE : INK} strokeWidth={1} style={HAIR} />
            {showName && (
              <text x={r.x + r.w / 2} y={r.y + r.d / 2 - (showDims ? 0.16 : -0.12)} textAnchor="middle" fontSize={fontSize} fill="#F4F1EA" style={{ fontFamily: "var(--font-sans)" }}>
                {compact ? shortName(room.label) : room.label}
              </text>
            )}
            {showDims && (
              <text x={r.x + r.w / 2} y={r.y + r.d / 2 + 0.36} textAnchor="middle" fontSize={0.27} fill="#B3AE9F" style={{ fontFamily: "var(--font-mono)" }}>
                {formatDimensions(room.rect.w, room.rect.d)}
              </text>
            )}
          </>
        );
        if (!pickable) return <g key={room.id}>{body}</g>;
        const label = pickLabel?.(room) ?? room.label;
        return (
          <g
            key={room.id}
            role="button"
            tabIndex={0}
            aria-label={label}
            aria-current={picked ? "true" : undefined}
            data-pick=""
            className="plan-room cursor-pointer outline-none"
            onClick={() => onPick?.(room)}
            onKeyDown={(e) => activate(e, () => onPick?.(room))}
          >
            {body}
          </g>
        );
      })}

      {dimensions && (
        <g stroke={INK} strokeWidth={1} style={HAIR} fill="none">
          <line x1={0} y1={-1.0} x2={W} y2={-1.0} />
          <line x1={0} y1={-1.25} x2={0} y2={-0.75} />
          <line x1={W} y1={-1.25} x2={W} y2={-0.75} />
          <line x1={-1.0} y1={0} x2={-1.0} y2={D} />
          <line x1={-1.25} y1={0} x2={-0.75} y2={0} />
          <line x1={-1.25} y1={D} x2={-0.75} y2={D} />
        </g>
      )}
      {dimensions && (
        <g fill="#F4F1EA" fontSize={0.36} style={{ fontFamily: "var(--font-mono)" }}>
          <text x={W / 2} y={-1.3} textAnchor="middle">
            {formatMetres(W)}
          </text>
          <text x={-1.3} y={D / 2} textAnchor="middle" transform={`rotate(-90 ${-1.3} ${D / 2})`}>
            {formatMetres(D)}
          </text>
          <g transform={`translate(${W + 1.05} ${-1.05})`} fill="none" stroke={BRONZE} strokeWidth={1} style={HAIR}>
            <path d="M0 -0.55 L0.3 0.35 L0 0.18 L-0.3 0.35 Z" fill={BRONZE} />
          </g>
          <text x={W + 1.05} y={-1.75} textAnchor="middle" fontSize={0.34} fill={BRONZE}>
            N
          </text>
        </g>
      )}

      {marker && (
        <g pointerEvents="none">
          <path d={viewCone(marker, 3.2)} fill={BRONZE} fillOpacity={0.28} stroke={BRONZE} strokeWidth={1} style={HAIR} />
          <circle cx={marker.x} cy={marker.y} r={0.32} fill={BRONZE} stroke="#071224" strokeWidth={1} style={HAIR} />
        </g>
      )}
    </svg>
  );
}

function shortName(label: string): string {
  return label.replace("Dining & Culinary Atelier", "Dining").replace("Master Sanctuary Suite", "Master").replace("Meditation Alcove", "Alcove").replace("Living Pavilion", "Living").replace("Spa Bathroom", "Spa Bath");
}

/* ------------------------------------------------------------------ */
/* Status                                                              */
/* ------------------------------------------------------------------ */

export const STATUS_ORDER: UnitStatus[] = ["available", "reserved", "private-release", "sold"];

const SWATCH: Record<UnitStatus, CSSProperties> = {
  available: { background: BRONZE, border: `1px solid ${BRONZE}` },
  reserved: { background: "#807A64", border: "1px solid #B3AE9F" },
  "private-release": { background: "rgba(168,139,93,0.12)", border: `1px dashed ${BRONZE}` },
  sold: { background: "#071224", border: "1px solid rgba(244,241,234,0.35)" },
};

export function StatusSwatch({ status, className }: { status: UnitStatus; className?: string }) {
  return <span aria-hidden="true" className={cx("inline-block size-2.5 shrink-0", className)} style={SWATCH[status]} />;
}

export function StatusPill({ status }: { status: UnitStatus }) {
  return (
    <span className="spec inline-flex items-center gap-2 border border-hairline-dark px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-alabaster/90">
      <StatusSwatch status={status} />
      {UNIT_STATUS_LABELS[status]}
    </span>
  );
}

const PLATE_STYLE: Record<UnitStatus, { fill: (ids: ReturnType<typeof patternIds>) => string; stroke: string; dash?: string; text: string }> = {
  available: { fill: () => "rgba(168,139,93,0.26)", stroke: BRONZE, text: "#F4F1EA" },
  reserved: { fill: () => "rgba(179,174,159,0.13)", stroke: "#B3AE9F", text: "#F4F1EA" },
  "private-release": { fill: (ids) => `url(#${ids.release})`, stroke: BRONZE, dash: "4 3", text: "#F4F1EA" },
  sold: { fill: () => "rgba(7,18,36,0.72)", stroke: "rgba(244,241,234,0.3)", text: "#B3AE9F" },
};

/* ------------------------------------------------------------------ */
/* Floor plate (Aaroha flow)                                           */
/* ------------------------------------------------------------------ */

interface PlatePlanProps {
  levelId: LevelId;
  selected?: string | null;
  hovered?: string | null;
  onHover?: (unitId: string | null) => void;
  onPick: (unit: Unit) => void;
  title: string;
}

export function PlatePlan({ levelId, selected, hovered, onHover, onPick, title }: PlatePlanProps) {
  const ids = patternIds(useId());
  const plate = plateForLevel(levelId);
  if (!plate) return null;
  const list = unitsOnLevel(levelId);
  return (
    <svg viewBox={`-0.6 -1.4 ${plate.width + 1.2} ${plate.depth + 2.0}`} role="group" aria-label={title} className="block h-auto w-full select-none">
      <Patterns ids={ids} />
      <rect x={0} y={0} width={plate.width} height={plate.depth} fill="none" stroke="rgba(244,241,234,0.25)" strokeWidth={1} style={HAIR} />
      {plate.features.map((f) => (
        <g key={f.label} aria-hidden="true">
          <rect
            x={f.rect.x}
            y={f.rect.y}
            width={f.rect.w}
            height={f.rect.d}
            fill={f.kind === "core" ? `url(#${ids.core})` : f.kind === "garden" ? "rgba(47,62,53,0.65)" : "rgba(244,241,234,0.03)"}
            stroke="rgba(244,241,234,0.35)"
            strokeWidth={1}
            strokeDasharray={f.kind === "corridor" ? "3 3" : undefined}
            style={HAIR}
          />
          {f.rect.w > 3 && f.rect.d > 1.4 && (
            <text x={f.rect.x + f.rect.w / 2} y={f.rect.y + f.rect.d / 2 + 0.2} textAnchor="middle" fontSize={0.62} fill="#B3AE9F" style={{ fontFamily: "var(--font-sans)" }}>
              {f.label}
            </text>
          )}
        </g>
      ))}
      {plate.slots.map((slot) => {
        const unit = list.find((u) => u.slot === slot.slot);
        if (!unit) return null;
        const fp = slotFootprint(slot);
        const t = getTypology(slot.typology);
        const plan = t.plans[0];
        const style = PLATE_STYLE[unit.status];
        const active = selected === unit.id || hovered === unit.id;
        const label = `Residence ${unit.code}, ${t.name} ${t.bhkLabel}, ${UNIT_STATUS_LABELS[unit.status]}`;
        return (
          <g
            key={slot.slot}
            role="button"
            tabIndex={0}
            aria-label={label}
            aria-current={selected === unit.id ? "true" : undefined}
            className="plan-room cursor-pointer outline-none"
            onClick={() => onPick(unit)}
            onKeyDown={(e) => activate(e, () => onPick(unit))}
            onPointerEnter={() => onHover?.(unit.id)}
            onPointerLeave={() => onHover?.(null)}
            onFocus={() => onHover?.(unit.id)}
            onBlur={() => onHover?.(null)}
          >
            <rect x={fp.x} y={fp.y} width={fp.w} height={fp.d} fill={style.fill(ids)} stroke={active ? "#F4F1EA" : style.stroke} strokeWidth={active ? 2 : 1} strokeDasharray={style.dash} style={HAIR} />
            {plan.rooms.map((room) => {
              const r = rotateRect(room.rect, plan, slot.rotation);
              return <rect key={room.id} x={fp.x + r.x} y={fp.y + r.y} width={r.w} height={r.d} fill="none" stroke="rgba(244,241,234,0.16)" strokeWidth={1} style={HAIR} aria-hidden="true" />;
            })}
            <text x={fp.x + fp.w / 2} y={fp.y + fp.d / 2 - 0.25} textAnchor="middle" fontSize={1.25} fill={style.text} style={{ fontFamily: "var(--font-mono)" }}>
              {unit.code}
            </text>
            <text x={fp.x + fp.w / 2} y={fp.y + fp.d / 2 + 0.95} textAnchor="middle" fontSize={0.58} fill={style.text} style={{ fontFamily: "var(--font-sans)", letterSpacing: "0.08em" }}>
              {`${t.bhkLabel.toUpperCase()} · ${UNIT_STATUS_LABELS[unit.status].toUpperCase()}`}
            </text>
          </g>
        );
      })}
      <g transform={`translate(${plate.width - 0.4} -0.75)`} aria-hidden="true">
        <path d="M0 -0.45 L0.26 0.3 L0 0.15 L-0.26 0.3 Z" fill={BRONZE} />
      </g>
      <text x={plate.width - 1.0} y={-0.5} textAnchor="end" fontSize={0.5} fill={BRONZE} style={{ fontFamily: "var(--font-mono)" }} aria-hidden="true">
        N
      </text>
    </svg>
  );
}
