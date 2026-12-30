"use client";

/**
 * The quality tier for the R3F stages (Explore, Studio): drei's PerformanceMonitor
 * steps the tier down when the frame rate stays under the display's lower bound, and
 * back up when it stays at the top. After three flips it settles on the low tier, so a
 * GPU on the edge never oscillates (every flip re-allocates the canvas and its targets).
 *
 * The tier itself lives in post-state.ts (`quality`), read by the post pipelines,
 * mirrors, rain and grass; the stage owns only the device-pixel-ratio cap.
 */
import { PerformanceMonitor } from "@react-three/drei";
import { setQualityHigh, quality } from "./post-state";

/** Device-pixel-ratio cap on the high tier (the low tier renders at 1). */
export const HIGH_DPR = 1.5;

/** The cap a stage starts with: the tier is shared, so a later stage starts where the last one settled. */
export function initialDpr(): number {
  return quality.high ? HIGH_DPR : 1;
}

export function AdaptiveQuality({ onDpr }: { onDpr: (dpr: number) => void }) {
  const low = () => {
    setQualityHigh(false);
    onDpr(1);
  };
  return (
    <PerformanceMonitor
      flipflops={3}
      onDecline={low}
      onIncline={() => {
        setQualityHigh(true);
        onDpr(HIGH_DPR);
      }}
      onFallback={low}
    />
  );
}
