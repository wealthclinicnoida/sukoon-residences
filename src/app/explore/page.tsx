import type { Metadata } from "next";
import { Suspense } from "react";
import { PauseBrackets } from "@/components/brand/PauseBrackets";
import { ExploreApp } from "@/components/explore/ExploreApp";
import { ScrollLock } from "@/components/shell/ScrollLock";

export const metadata: Metadata = {
  title: "360° Tour",
  description: "Orbit Sukoon Residences, isolate a floor, open live floor plates and walk the Sky Villa show residence room by room in 360°.",
  // Noindex until launch: see the SEO / launch checklist in ASSET_REPLACEMENT_GUIDE.md.
  robots: { index: false, follow: true },
};

/** Prerendered shell: identical to the stage loader, so the hand-over is seamless. */
function ExploreShell() {
  return (
    <div data-tone="navy" className="relative grid h-svh place-items-center overflow-hidden bg-navy-deep text-alabaster">
      <h1 className="sr-only">Explore Sukoon Residences in 3D</h1>
      <div aria-hidden="true" className="flex flex-col items-center gap-5 text-center">
        <PauseBrackets className="text-[1.75rem] text-bronze motion-safe:animate-pulse" gap="1.6em" />
        <p className="spec text-[10px] uppercase tracking-[0.24em] text-stone-muted">Preparing the residence</p>
        <p className="spec h-4 text-[10px] text-stone-muted">Raising the building</p>
      </div>
    </div>
  );
}

export default function ExplorePage() {
  return (
    <>
      <ScrollLock reason="explore" />
      {/* useSearchParams() inside ExploreApp: the boundary keeps the rest of the route prerendered. */}
      <Suspense fallback={<ExploreShell />}>
        <ExploreApp />
      </Suspense>
    </>
  );
}
