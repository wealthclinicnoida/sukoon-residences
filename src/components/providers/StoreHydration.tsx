"use client";

import { useEffect } from "react";
import { useSanctuaryStore } from "@/store/useSanctuaryStore";

/** Loads persisted designs and preferences after mount, keeping SSR and first render identical. */
export function StoreHydration() {
  useEffect(() => {
    void useSanctuaryStore.persist.rehydrate();
  }, []);
  return null;
}
