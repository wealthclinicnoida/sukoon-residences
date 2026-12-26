/**
 * /residences view state: the filters, the chosen residence and what the drafting bay
 * shows. The address bar is the source of truth on arrival (ResidencesAddress reads it);
 * every change made on the page is written back with history.replaceState, which
 * Next.js mirrors into useSearchParams, so the address is always shareable and reload-safe.
 */
import { create } from "zustand";
import type { TypologyId } from "@/data/ids";
import { getTypology, getUnit, typologies, type TypologyFilter, type Unit, type UnitStatus } from "@/data/residences";
import type { ResidencesAddress, ResidentialLevelId } from "@/lib/route-params";
import { residencesHref } from "@/lib/routes";

export type Filters = Omit<ResidencesAddress, "unit">;

/** True when a residence passes every active filter. */
export function matchesFilters(unit: Unit, f: Partial<Filters>): boolean {
  if (f.type && getTypology(unit.typologyId).filter !== f.type) return false;
  if (f.level && unit.levelId !== f.level) return false;
  if (f.status && unit.status !== f.status) return false;
  return true;
}

const typologyFor = (filter: TypologyFilter): TypologyId => typologies.find((t) => t.filter === filter)?.id ?? "riverfront-sanctuary";

/** Floor the key plan opens on when no level or residence is chosen. */
export const defaultLevelFor = (t: TypologyId): ResidentialLevelId => (t === "sky-villa" ? "F5" : "F3");

interface ResidencesState extends ResidencesAddress {
  /** Typology drawn in the drafting bay when no residence is chosen. */
  focus: TypologyId;
  /** Sky Villa: 0 main level, 1 mezzanine loft. */
  planIndex: number;
  /** Room picked on the unit plan. */
  room: string | null;
  compareOpen: boolean;
  applyAddress: (address: ResidencesAddress) => void;
  setType: (type: TypologyFilter | null) => void;
  setLevel: (level: ResidentialLevelId | null) => void;
  setStatus: (status: UnitStatus | null) => void;
  selectUnit: (unitId: string | null) => void;
  focusTypology: (id: TypologyId) => void;
  setPlanIndex: (index: number) => void;
  pickRoom: (roomId: string | null) => void;
  setCompareOpen: (open: boolean) => void;
  resetFilters: () => void;
}

/** Writes the current filters and residence into the address bar (only while on /residences). */
function writeAddress(s: ResidencesAddress) {
  if (typeof window === "undefined" || window.location.pathname !== "/residences") return;
  const href = residencesHref({ filter: s.type ?? undefined, level: s.level ?? undefined, status: s.status ?? undefined, unit: s.unit ?? undefined });
  const next = `${href}${window.location.hash}`;
  if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== next) window.history.replaceState(window.history.state, "", next);
}

/** A residence stays chosen only while it passes the filters. */
function keepUnit(unit: string | null, f: Filters): string | null {
  const u = unit ? getUnit(unit) : undefined;
  return u && matchesFilters(u, f) ? u.id : null;
}

export const useResidences = create<ResidencesState>()((set, get) => {
  const commit = (patch: Partial<ResidencesState>) => {
    set(patch);
    writeAddress(get());
  };
  const filters = (): Filters => ({ type: get().type, level: get().level, status: get().status });

  return {
    type: null,
    level: null,
    status: null,
    unit: null,
    focus: "riverfront-sanctuary",
    planIndex: 0,
    room: null,
    compareOpen: false,

    applyAddress: (a) => {
      const s = get();
      let { type, level, status } = a;
      const unit = a.unit ? getUnit(a.unit) : undefined;
      // A residence named in the address wins over filters that would hide it.
      if (unit) {
        if (type && !matchesFilters(unit, { type })) type = null;
        if (level && unit.levelId !== level) level = null;
        if (status && unit.status !== status) status = null;
      }
      const focus = unit ? unit.typologyId : type ? typologyFor(type) : s.focus;
      const unitId = unit?.id ?? null;
      if (s.type === type && s.level === level && s.status === status && s.unit === unitId && s.focus === focus) return;
      const reframe = focus !== s.focus || unitId !== s.unit;
      commit({ type, level, status, unit: unitId, focus, ...(reframe ? { planIndex: 0, room: null } : {}) });
    },

    setType: (type) => {
      const f = { ...filters(), type };
      const unit = keepUnit(get().unit, f);
      commit({ type, unit, ...(type && !unit ? { focus: typologyFor(type), planIndex: 0, room: null } : {}) });
    },

    setLevel: (level) => {
      const f = { ...filters(), level };
      commit({ level, unit: keepUnit(get().unit, f) });
    },

    setStatus: (status) => {
      const f = { ...filters(), status };
      commit({ status, unit: keepUnit(get().unit, f) });
    },

    selectUnit: (unitId) => {
      const unit = unitId ? getUnit(unitId) : undefined;
      if (!unit) {
        commit({ unit: null, room: null });
        return;
      }
      const s = get();
      // As with a link: filters that would hide the chosen residence are cleared.
      const type = s.type && !matchesFilters(unit, { type: s.type }) ? null : s.type;
      const level = s.level && s.level !== unit.levelId ? null : s.level;
      const status = s.status && unit.status !== s.status ? null : s.status;
      const keepPlan = unit.typologyId === s.focus;
      commit({ unit: unit.id, type, level, status, focus: unit.typologyId, ...(keepPlan ? {} : { planIndex: 0, room: null }) });
    },

    focusTypology: (id) => {
      const s = get();
      const unit = s.unit && getUnit(s.unit)?.typologyId === id ? s.unit : null;
      if (id === s.focus && unit === s.unit) return;
      commit({ focus: id, unit, ...(id === s.focus ? {} : { planIndex: 0, room: null }) });
    },

    setPlanIndex: (planIndex) => set({ planIndex, room: null }),
    pickRoom: (room) => set((s) => ({ room: s.room === room ? null : room })),
    setCompareOpen: (compareOpen) => set({ compareOpen }),
    resetFilters: () => commit({ type: null, level: null, status: null }),
  };
});
