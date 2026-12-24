/**
 * Texture synthesis off the main thread.
 *
 * texture-synth.ts is pure pixel maths with no DOM or Three.js imports, so it runs
 * unchanged here. The pixel buffers are transferred back (zero-copy), and the main
 * thread wraps them as Three.js DataTextures with `textureSetFromMaps()`.
 *
 * Bundled by Turbopack from `new Worker(new URL("./texture-worker.ts", import.meta.url))`.
 */
import { synthesize, type SynthOptions, type TextureKind } from "../lib/texture-synth";

export interface TextureJob {
  id: number;
  kind: TextureKind;
  options: SynthOptions;
}

self.onmessage = (event: MessageEvent<TextureJob>) => {
  const { id, kind, options } = event.data;
  try {
    const maps = synthesize(kind, options);
    const transfer: Transferable[] = [maps.albedo.buffer, maps.height.buffer, maps.roughness.buffer];
    if (maps.normal) transfer.push(maps.normal.buffer);
    self.postMessage({ id, maps }, { transfer });
  } catch (error) {
    self.postMessage({ id, error: error instanceof Error ? error.message : String(error) });
  }
};
