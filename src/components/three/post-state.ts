/**
 * Tiny shared flags between the post pipeline and the scene rigs, kept apart from
 * post-pipeline.ts so lights and fog can read them without pulling in the passes.
 */
export const postState = {
  /** True while a post pipeline renders the frame (tone mapping happens once, at its end). */
  active: false,
  /** True while that pipeline's atmosphere pass carries the fog (scene FogExp2 thins out). */
  fog: false,
};

/**
 * Rendering quality tier, lowered by the stages' PerformanceMonitor (and the homepage
 * massing's frame timer) on a struggling GPU. Low tier: device pixel ratio 1, no MSAA
 * on the post targets, half-resolution bloom, 512² mirrors, half the rain and grass.
 * Change it through `setQualityHigh` so long-lived passes (post pipelines) can follow
 * `version` without React state.
 */
export const quality = {
  high: true,
  version: 0,
};

export function setQualityHigh(high: boolean): void {
  if (quality.high === high) return;
  quality.high = high;
  quality.version += 1;
}

/** Post-target MSAA samples and bloom resolution scale for the current tier. */
export function postTier(): { samples: number; bloom: number } {
  return quality.high ? { samples: 4, bloom: 1 } : { samples: 0, bloom: 0.5 };
}

/** Objects on this layer only (not layer 0) are drawn by the main camera but skipped by mirrors and shadows. */
export const NO_REFLECT_LAYER = 4;
