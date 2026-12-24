"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "@/lib/cx";
import type { MassingData, PortalHotspot } from "./PortalMassing";

// WebGL is client-only and heavy: load the chunk only when the frame nears the viewport.
const PortalMassing = dynamic(() => import("./PortalMassing").then((m) => m.PortalMassing), { ssr: false, loading: () => null });

interface PortalTeaserProps {
  massing: MassingData;
  hotspots: PortalHotspot[];
  /** Server-rendered SVG elevation, shown until (or instead of) WebGL. */
  poster: ReactNode;
}

export function PortalTeaser({ massing, hotspots, poster }: PortalTeaserProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        io.disconnect();
      },
      { rootMargin: "600px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={frameRef} className="relative aspect-[4/3] w-full overflow-hidden border border-hairline-dark bg-navy-panel md:aspect-[16/11]">
      <div aria-hidden={ready} className={cx("absolute inset-0 transition-opacity duration-1000 ease-architectural", ready && "opacity-0")}>
        {poster}
      </div>
      {near && <PortalMassing massing={massing} hotspots={hotspots} onReady={setReady} />}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-4 border-t border-hairline-dark bg-navy-deep/70 px-4 py-3 backdrop-blur-sm">
        <span className="spec text-[10px] uppercase tracking-[0.2em] text-stone-muted">Massing study · North-west elevation</span>
        <span className="spec text-[10px] uppercase tracking-[0.2em] text-stone-muted">{ready ? "Live model" : "Elevation"}</span>
      </div>
    </div>
  );
}
