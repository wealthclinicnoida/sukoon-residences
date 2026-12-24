"use client";

import { CornerDownLeft, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { toggleAmbient } from "@/lib/ambient-controller";
import type { CommandGroup, CommandItem } from "@/lib/command-items";
import { cx } from "@/lib/cx";
import { useModalDialog } from "@/lib/hooks";
import { useSanctuaryStore } from "@/store/useSanctuaryStore";

const GROUP_ORDER: CommandGroup[] = ["Pages", "360° Rooms", "Residences", "Decor Themes", "Actions"];

function search(items: CommandItem[], query: string): CommandItem[] {
  const tokens = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return items;
  return items
    .map((item) => {
      const label = item.label.toLowerCase();
      const hay = `${label} ${item.hint.toLowerCase()} ${item.keywords} ${item.group.toLowerCase()}`;
      if (!tokens.every((t) => hay.includes(t))) return null;
      const score = (label.startsWith(tokens[0]) ? 0 : 2) + (label.includes(tokens[0]) ? 0 : 1);
      return { item, score };
    })
    .filter((r): r is { item: CommandItem; score: number } => r !== null)
    .sort((a, b) => a.score - b.score)
    .map((r) => r.item);
}

/**
 * Cmd/Ctrl + K: jump to any route, 360° room, residence or decor theme.
 * Native <dialog> (focus trap, Escape, inert page) with the ARIA combobox pattern.
 */
export function CommandPalette({ items }: { items: CommandItem[] }) {
  const open = useSanctuaryStore((s) => s.commandPaletteOpen);
  const setOpen = useSanctuaryStore((s) => s.setCommandPaletteOpen);
  const setSavedOpen = useSanctuaryStore((s) => s.setSavedDrawerOpen);
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const optionId = (i: number) => `${listId}-o${i}`;

  const dialogRef = useModalDialog(open, () => {
    setOpen(false);
    setQuery("");
    setActive(0);
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        const s = useSanctuaryStore.getState();
        s.setCommandPaletteOpen(!s.commandPaletteOpen);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const results = useMemo(() => search(items, query), [items, query]);
  const current = Math.min(active, results.length - 1);
  const { ordered, flat } = useMemo(() => {
    const groups: { group: CommandGroup | null; items: CommandItem[] }[] = query.trim()
      ? [{ group: null, items: results }]
      : GROUP_ORDER.map((group) => ({ group, items: results.filter((r) => r.group === group) })).filter((g) => g.items.length);
    const list: CommandItem[] = [];
    const withIndex = groups.map((g) => ({ group: g.group, entries: g.items.map((item) => ({ item, i: list.push(item) - 1 })) }));
    return { ordered: withIndex, flat: list };
  }, [results, query]);

  useEffect(() => {
    if (!open || current < 0) return;
    document.getElementById(`${listId}-o${current}`)?.scrollIntoView({ block: "nearest" });
  }, [current, open, listId]);

  const run = (item: CommandItem | undefined) => {
    if (!item) return;
    setOpen(false);
    if (item.href) router.push(item.href);
    else if (item.action === "open-saved") setSavedOpen(true);
    else if (item.action === "toggle-sound") toggleAmbient();
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((current + 1) % Math.max(flat.length, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((current - 1 + flat.length) % Math.max(flat.length, 1));
    } else if (e.key === "Home") {
      setActive(0);
    } else if (e.key === "End") {
      setActive(flat.length - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      run(flat[current]);
    }
  };

  return (
    <dialog ref={dialogRef} className="palette" aria-label="Search the site" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
      <div className="flex max-h-[70vh] flex-col">
        <div className="flex items-center gap-3 border-b border-hairline-dark px-5">
          <Search aria-hidden="true" className="size-4 shrink-0 text-stone-muted" strokeWidth={1.25} />
          <input
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={current >= 0 ? optionId(current) : undefined}
            aria-label="Search pages, rooms, residences and themes"
            placeholder="Search rooms, residences, themes…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            className="h-16 w-full bg-transparent text-base text-alabaster outline-none placeholder:text-stone-muted/70"
          />
          <kbd className="spec shrink-0 border border-hairline-dark px-1.5 py-0.5 text-[10px] text-stone-muted">Esc</kbd>
        </div>
        <ul id={listId} role="listbox" aria-label="Results" className="flex-1 overflow-y-auto py-2" data-lenis-prevent="">
          {flat.length === 0 && <li className="px-5 py-8 text-sm text-stone-muted">Nothing matches “{query}”.</li>}
          {ordered.map(({ group, entries }) => (
            <li key={group ?? "results"} role="presentation">
              {group && <p className="px-5 pb-1.5 pt-4 text-label uppercase tracking-label text-stone-muted">{group}</p>}
              <ul role="presentation">
                {entries.map(({ item, i }) => {
                  const selected = i === current;
                  return (
                    <li
                      key={item.id}
                      id={optionId(i)}
                      role="option"
                      aria-selected={selected}
                      onMouseMove={() => active !== i && setActive(i)}
                      onClick={() => run(item)}
                      className={cx("flex cursor-pointer items-center justify-between gap-6 px-5 py-2.5 transition-colors", selected && "bg-navy-raised")}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <span className={cx("h-4 w-px shrink-0 bg-bronze transition-opacity", selected ? "opacity-100" : "opacity-0")} />
                        <span className="truncate text-[15px]">{item.label}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-3 text-xs text-stone-muted">
                        <span className="hidden sm:inline">{item.hint}</span>
                        {selected && <CornerDownLeft aria-hidden="true" className="size-3.5" strokeWidth={1.25} />}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
        <div className="spec flex gap-5 border-t border-hairline-dark px-5 py-2.5 text-[10px] uppercase tracking-[0.18em] text-stone-muted">
          <span>↑ ↓ Navigate</span>
          <span>↵ Open</span>
          <span>Esc Close</span>
        </div>
      </div>
    </dialog>
  );
}
