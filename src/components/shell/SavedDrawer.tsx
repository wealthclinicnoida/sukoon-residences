"use client";

import { ArrowUpRight, Check, Pencil, RotateCcw, Send, Trash, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getOption, getStudioRoom, getTheme, upgradeTotal, type LayerKey } from "@/data/customizer";
import { cx } from "@/lib/cx";
import { designReference, encodeDesign } from "@/lib/design-code";
import { formatDelta } from "@/lib/format";
import { useModalDialog } from "@/lib/hooks";
import { inquireHref, studioHref } from "@/lib/routes";
import { useSanctuaryStore, type SavedDesign } from "@/store/useSanctuaryStore";

const LAYERS: LayerKey[] = ["flooring", "wall", "ceiling", "seating", "table", "rug"];
const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });

/**
 * Saved Sanctuaries: designs saved from the Decor Studio, kept on this device
 * (localStorage). Restore, rename, delete, open in the Studio or attach to an inquiry.
 * The list only renders after the store has rehydrated, so it never mismatches SSR.
 */
export function SavedDrawer() {
  const open = useSanctuaryStore((s) => s.savedDrawerOpen);
  const setOpen = useSanctuaryStore((s) => s.setSavedDrawerOpen);
  const hydrated = useSanctuaryStore((s) => s.hasHydrated);
  const saved = useSanctuaryStore((s) => s.savedDesigns);
  const dialogRef = useModalDialog(open, () => setOpen(false));

  return (
    <dialog ref={dialogRef} className="sheet" aria-labelledby="saved-drawer-title" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
      <div className="flex h-full flex-col">
        <header className="flex items-start justify-between gap-6 border-b border-hairline px-7 pb-6 pt-8">
          <div>
            <p className="text-label uppercase tracking-label text-taupe-text">Decor Studio</p>
            <h2 id="saved-drawer-title" className="mt-3 font-display text-4xl font-light">
              Saved Sanctuaries
            </h2>
          </div>
          <button type="button" onClick={() => setOpen(false)} className="-mr-2 inline-flex size-10 items-center justify-center hover:bg-ink/5" aria-label="Close saved designs">
            <X className="size-5" strokeWidth={1.25} aria-hidden="true" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto" data-lenis-prevent="">
          {!hydrated ? null : saved.length === 0 ? (
            <div className="px-7 py-12">
              <p className="font-display text-2xl font-light italic text-ink-muted">Nothing saved yet.</p>
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink-muted">Compose a room in the Decor Studio and save it here. Designs stay on this device until you attach one to an inquiry.</p>
              <Link href={studioHref()} onNavigate={() => setOpen(false)} className="mt-8 inline-flex h-12 items-center gap-3 bg-navy-deep px-6 text-[11px] font-medium uppercase tracking-[0.22em] text-alabaster">
                Open the Decor Studio <ArrowUpRight className="size-4" strokeWidth={1.25} aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-hairline">
              {saved.map((d) => (
                <SavedRow key={d.id} design={d} onDone={() => setOpen(false)} />
              ))}
            </ul>
          )}
        </div>

        <p className="border-t border-hairline px-7 py-4 text-xs leading-relaxed text-taupe-text">Saved in this browser only. Upgrade figures are indicative and exclude GST and stamp duty.</p>
      </div>
    </dialog>
  );
}

function SavedRow({ design, onDone }: { design: SavedDesign; onDone: () => void }) {
  const router = useRouter();
  const renameDesign = useSanctuaryStore((s) => s.renameDesign);
  const deleteDesign = useSanctuaryStore((s) => s.deleteDesign);
  const restoreDesign = useSanctuaryStore((s) => s.restoreDesign);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(design.name);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { config } = design;
  const code = encodeDesign(config);
  const room = getStudioRoom(config.room);
  const theme = config.theme ? getTheme(config.theme).name : "Custom mix";
  const swatches = LAYERS.map((layer) => getOption(layer, config[layer]).swatch);

  const commitName = () => {
    renameDesign(design.id, name);
    setEditing(false);
  };

  const action = "inline-flex h-9 items-center gap-2 border border-hairline px-3 text-[10px] font-medium uppercase tracking-[0.18em] transition-colors hover:border-ink";

  return (
    <li className="px-7 py-6">
      <div className="flex items-start gap-4">
        <div className="grid shrink-0 grid-cols-3 gap-px border border-hairline bg-hairline" aria-hidden="true">
          {swatches.map((c, i) => (
            <span key={`${LAYERS[i]}-${c}`} className="size-4" style={{ backgroundColor: c }} />
          ))}
        </div>
        <div className="min-w-0 flex-1">
          {editing ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                commitName();
              }}
              className="flex items-center gap-2"
            >
              <label className="sr-only" htmlFor={`name-${design.id}`}>
                Design name
              </label>
              <input id={`name-${design.id}`} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="h-9 min-w-0 flex-1 border border-ink/30 bg-transparent px-2 text-sm outline-none focus:border-ink" />
              <button type="submit" className="inline-flex size-9 items-center justify-center border border-ink/30" aria-label="Save name">
                <Check className="size-4" strokeWidth={1.25} aria-hidden="true" />
              </button>
            </form>
          ) : (
            <p className="truncate font-display text-xl">{design.name}</p>
          )}
          <p className="mt-1 text-xs text-taupe-text">
            {room.name} · {theme} · {dateFormat.format(design.updatedAt)}
          </p>
          <p className="spec mt-2 text-[11px] text-ink-muted">
            {designReference(config)} · {formatDelta(upgradeTotal(config))}
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <Link href={studioHref({ room: config.room, design: code })} onNavigate={onDone} className={action}>
          Open in Studio <ArrowUpRight className="size-3.5" strokeWidth={1.25} aria-hidden="true" />
        </Link>
        <button
          type="button"
          className={action}
          onClick={() => {
            restoreDesign(design.id);
            onDone();
            router.push(studioHref({ room: config.room }));
          }}
        >
          <RotateCcw className="size-3.5" strokeWidth={1.25} aria-hidden="true" /> Restore
        </button>
        <Link href={inquireHref({ design: code, unit: config.unitId ?? undefined })} onNavigate={onDone} className={action}>
          <Send className="size-3.5" strokeWidth={1.25} aria-hidden="true" /> Attach to Inquiry
        </Link>
        <button type="button" className={action} onClick={() => setEditing((v) => !v)} aria-expanded={editing}>
          <Pencil className="size-3.5" strokeWidth={1.25} aria-hidden="true" /> Rename
        </button>
        {confirmDelete ? (
          <span className="inline-flex items-center gap-2">
            <button type="button" className={cx(action, "border-ink bg-ink text-alabaster hover:bg-ink/85")} onClick={() => deleteDesign(design.id)}>
              Confirm delete
            </button>
            <button type="button" className={action} onClick={() => setConfirmDelete(false)}>
              Keep
            </button>
          </span>
        ) : (
          <button type="button" className={action} onClick={() => setConfirmDelete(true)} aria-label={`Delete ${design.name}`}>
            <Trash className="size-3.5" strokeWidth={1.25} aria-hidden="true" /> Delete
          </button>
        )}
      </div>
    </li>
  );
}
