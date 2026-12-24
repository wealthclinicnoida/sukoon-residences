"use client";

import { useEffect, useRef } from "react";
import { synthesize, TEXTURE_KINDS, type TextureKind } from "@/lib/texture-synth";

const SIZE = 128;

function Swatch({ kind }: { kind: TextureKind }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const { albedo } = synthesize(kind, { size: SIZE });
    ctx.putImageData(new ImageData(albedo, SIZE, SIZE), 0, 0);
  }, [kind]);

  return (
    <figure className="border border-hairline">
      <canvas ref={ref} width={SIZE} height={SIZE} className="block aspect-square w-full" aria-label={`${kind} procedural texture`} />
      <figcaption className="spec border-t border-hairline px-2 py-1.5 text-[10px] text-taupe-text">{kind}</figcaption>
    </figure>
  );
}

/** Live check that the procedural material synthesiser runs in the browser. */
export function TextureSwatches() {
  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-6 lg:grid-cols-9">
      {TEXTURE_KINDS.map((kind) => (
        <Swatch key={kind} kind={kind} />
      ))}
    </div>
  );
}
