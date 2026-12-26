/**
 * /inquire attachments and intent. Links into the page (?intent, ?design or ?d, ?unit)
 * are applied by InquireAddress; choices made on the page are written back to the
 * address with history.replaceState, so a reload or a shared link keeps them.
 * A bare /inquire (the header link) keeps whatever is already attached.
 *
 * The contact details themselves are never stored here or in the address: they live in
 * the form's React state only (kept across route switches by <Activity>).
 */
import { create } from "zustand";
import type { DesignConfig } from "@/data/customizer";
import { getUnit } from "@/data/residences";
import { encodeDesign } from "@/lib/design-code";
import type { InquireAddress } from "@/lib/route-params";
import { inquireHref, type InquiryIntent } from "@/lib/routes";

export interface AttachedDesign {
  config: DesignConfig;
  /** Where it came from: a link, or the visitor's saved designs (with its name). */
  source: "link" | "saved";
  savedId?: string;
  name?: string;
}

export type InquiryNotice = { kind: "design" | "unit"; text: string } | null;

interface InquiryState {
  intent: InquiryIntent;
  design: AttachedDesign | null;
  unitId: string | null;
  notice: InquiryNotice;
  applyAddress: (a: InquireAddress, hasParams: boolean) => void;
  setIntent: (intent: InquiryIntent) => void;
  attachDesign: (design: AttachedDesign | null) => void;
  attachUnit: (unitId: string | null) => void;
  dismissNotice: () => void;
  reset: () => void;
}

function writeAddress(s: Pick<InquiryState, "intent" | "design" | "unitId">) {
  if (typeof window === "undefined" || window.location.pathname !== "/inquire") return;
  const href = inquireHref({ intent: s.intent, design: s.design ? encodeDesign(s.design.config) : undefined, unit: s.unitId ?? undefined });
  if (`${window.location.pathname}${window.location.search}` !== href) window.history.replaceState(window.history.state, "", `${href}${window.location.hash}`);
}

export const useInquiry = create<InquiryState>()((set, get) => {
  const commit = (patch: Partial<InquiryState>) => {
    set(patch);
    writeAddress(get());
  };

  return {
    intent: "on-site",
    design: null,
    unitId: null,
    notice: null,

    applyAddress: (a, hasParams) => {
      if (!hasParams) {
        // Bare /inquire: keep the current attachments and show them in the address.
        writeAddress(get());
        return;
      }
      const s = get();
      const patch: Partial<InquiryState> = {};
      if (a.intent && a.intent !== s.intent) patch.intent = a.intent;
      if (a.design) {
        const code = encodeDesign(a.design);
        if (!s.design || encodeDesign(s.design.config) !== code) patch.design = { config: a.design, source: "link" };
        // A design priced against a residence brings that residence, unless the link names one.
        const designUnit = a.design.unitId ? getUnit(a.design.unitId) : undefined;
        if (!a.unit && designUnit && !s.unitId) patch.unitId = designUnit.id;
      }
      if (a.unit && a.unit !== s.unitId) patch.unitId = a.unit;
      if (a.designInvalid) patch.notice = { kind: "design", text: "That design link couldn't be read, so no design is attached. Attach a saved design below, or open the Decor Studio to make one." };
      else if (a.unitInvalid) patch.notice = { kind: "unit", text: "That residence couldn't be found in the current inventory, so none is attached. Choose one below." };
      else if ((s.notice?.kind === "design" && a.design) || (s.notice?.kind === "unit" && a.unit)) patch.notice = null;
      commit(patch);
    },

    setIntent: (intent) => commit({ intent }),
    attachDesign: (design) => commit({ design, notice: get().notice?.kind === "design" ? null : get().notice }),
    attachUnit: (unitId) => commit({ unitId: unitId ? (getUnit(unitId)?.id ?? null) : null, notice: get().notice?.kind === "unit" ? null : get().notice }),
    dismissNotice: () => set({ notice: null }),
    reset: () => commit({ design: null, unitId: null, notice: null }),
  };
});
