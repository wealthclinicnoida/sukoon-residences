import type { AreaUnit } from "@/lib/format";
import { useSanctuaryStore } from "@/store/useSanctuaryStore";

export { chipDark, chipLight, monoLabel } from "@/components/ui/chips";

export const AREA_UNITS: { id: AreaUnit; label: string }[] = [
  { id: "sqft", label: "sq.ft." },
  { id: "sqm", label: "sq.m." },
];

/** The visitor's area unit (persisted), read only after the store has rehydrated so SSR always matches. */
export function useAreaUnit(): AreaUnit {
  const hydrated = useSanctuaryStore((s) => s.hasHydrated);
  const stored = useSanctuaryStore((s) => s.preferences.areaUnit);
  return hydrated ? stored : "sqft";
}
