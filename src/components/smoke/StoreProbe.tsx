"use client";

import { themes, upgradeTotal } from "@/data/customizer";
import { encodeDesign, designReference } from "@/lib/design-code";
import { formatDelta } from "@/lib/format";
import { useCanRedo, useCanUndo, useSanctuaryStore, useSavedCount } from "@/store/useSanctuaryStore";

const button =
  "border border-hairline-dark px-3 py-2 text-xs tracking-wide transition-colors duration-300 ease-architectural hover:border-bronze disabled:opacity-35";

/** Live check of the store: themes, undo/redo, persistence and share codes. */
export function StoreProbe() {
  const design = useSanctuaryStore((s) => s.design);
  const hydrated = useSanctuaryStore((s) => s.hasHydrated);
  const applyTheme = useSanctuaryStore((s) => s.applyTheme);
  const resetToStandard = useSanctuaryStore((s) => s.resetToStandard);
  const undo = useSanctuaryStore((s) => s.undo);
  const redo = useSanctuaryStore((s) => s.redo);
  const saveDesign = useSanctuaryStore((s) => s.saveDesign);
  const savedCount = useSavedCount();
  const canUndo = useCanUndo();
  const canRedo = useCanRedo();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {themes.map((t) => (
          <button key={t.id} type="button" className={`${button} ${design.theme === t.id ? "border-bronze text-alabaster" : "text-stone-muted"}`} onClick={() => applyTheme(t.id)}>
            {t.name}
          </button>
        ))}
        <button type="button" className={`${button} text-stone-muted`} onClick={resetToStandard}>
          Reset to Standard
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={`${button} text-stone-muted`} onClick={undo} disabled={!canUndo}>
          Undo
        </button>
        <button type="button" className={`${button} text-stone-muted`} onClick={redo} disabled={!canRedo}>
          Redo
        </button>
        <button type="button" className={`${button} text-stone-muted`} onClick={() => saveDesign(`Probe ${new Date().toLocaleTimeString("en-IN")}`)}>
          Save design
        </button>
      </div>
      <dl className="spec grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-xs">
        <dt className="text-stone-muted">Hydrated</dt>
        <dd>{hydrated ? "yes" : "no"}</dd>
        <dt className="text-stone-muted">Saved designs</dt>
        <dd>{savedCount}</dd>
        <dt className="text-stone-muted">Share code</dt>
        <dd>{encodeDesign(design)}</dd>
        <dt className="text-stone-muted">Reference</dt>
        <dd>{designReference(design)}</dd>
        <dt className="text-stone-muted">Upgrade (room)</dt>
        <dd>{formatDelta(upgradeTotal(design))}</dd>
      </dl>
    </div>
  );
}
