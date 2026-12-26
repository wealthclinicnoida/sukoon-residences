import type { Metadata } from "next";
import { Suspense } from "react";
import { PauseBrackets } from "@/components/brand/PauseBrackets";
import { ScrollLock } from "@/components/shell/ScrollLock";
import { StudioApp } from "@/components/studio/StudioApp";

export const metadata: Metadata = {
  title: "Decor Studio",
  description: "Finish the show residence your way: floors, walls, ceilings, furniture and light, with an indicative upgrade estimate.",
  // Noindex until launch: see the SEO / launch checklist in ASSET_REPLACEMENT_GUIDE.md.
  robots: { index: false, follow: true },
};

/** Prerendered shell: identical to the stage loader, so the hand-over is seamless. */
function StudioShell() {
  return (
    <div data-tone="navy" className="relative h-svh overflow-hidden bg-navy-deep text-alabaster">
      <h1 className="sr-only">Decor Studio</h1>
      <div className="absolute inset-x-0 top-[72px] bottom-0 lg:grid lg:grid-cols-[minmax(0,1fr)_25rem]">
        <div aria-hidden="true" className="grid h-full place-items-center">
          <div className="flex flex-col items-center gap-5 text-center">
            <PauseBrackets className="text-[1.75rem] text-bronze motion-safe:animate-pulse" gap="1.6em" />
            <p className="spec text-[10px] uppercase tracking-[0.24em] text-stone-muted">Dressing the residence</p>
            <p className="spec h-4 text-[10px] text-stone-muted">Laying the floors</p>
          </div>
        </div>
        <div aria-hidden="true" className="border-l border-hairline-dark bg-navy-panel max-lg:hidden" />
      </div>
    </div>
  );
}

export default function StudioPage() {
  return (
    <>
      <ScrollLock reason="studio" />
      {/* useSearchParams() inside StudioApp: the boundary keeps the rest of the route prerendered. */}
      <Suspense fallback={<StudioShell />}>
        <StudioApp />
      </Suspense>
    </>
  );
}
