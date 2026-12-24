"use client";

/**
 * Decor Studio ceiling treatments over one room, in world coordinates:
 * - beams: 140 × 300 mm deodar cedar at 900 mm centres, spanning the room's short side
 * - cove:  a dropped perimeter soffit with an LED slot that washes the ceiling,
 *          following the room's colour temperature and dimming
 * A flat ceiling needs nothing beyond its finish, so it renders nothing here.
 */
import type { PlanRect } from "@/data/types";
import type { CeilingForm } from "./overrides";
import { Bx, GlowBox, GlowWash } from "./parts";

const BEAM_STEP = 0.9;
const BEAM_W = 0.14;
const BEAM_D = 0.3;

function Beams({ rect, top }: { rect: PlanRect; top: number }) {
  const { x, y, w, d } = rect;
  const alongX = w >= d;
  const long = alongX ? w : d;
  const count = Math.max(1, Math.floor((long - 0.3) / BEAM_STEP) + 1);
  const start = (long - (count - 1) * BEAM_STEP) / 2;
  return (
    <group>
      {Array.from({ length: count }, (_, i) => {
        const u = start + i * BEAM_STEP;
        return alongX ? (
          <Bx key={i} x={[x + u - BEAM_W / 2, x + u + BEAM_W / 2]} y={[top - BEAM_D, top - 0.002]} z={[y + 0.06, y + d - 0.06]} m="ceiling-cedar" />
        ) : (
          <Bx key={i} x={[x + 0.06, x + w - 0.06]} y={[top - BEAM_D, top - 0.002]} z={[y + u - BEAM_W / 2, y + u + BEAM_W / 2]} m="ceiling-cedar" />
        );
      })}
      {/* Ledgers along the two bearing walls */}
      {alongX ? (
        <>
          <Bx x={[x + 0.06, x + w - 0.06]} y={[top - 0.18, top - 0.002]} z={[y + 0.06, y + 0.16]} m="ceiling-cedar" />
          <Bx x={[x + 0.06, x + w - 0.06]} y={[top - 0.18, top - 0.002]} z={[y + d - 0.16, y + d - 0.06]} m="ceiling-cedar" />
        </>
      ) : (
        <>
          <Bx x={[x + 0.06, x + 0.16]} y={[top - 0.18, top - 0.002]} z={[y + 0.06, y + d - 0.06]} m="ceiling-cedar" />
          <Bx x={[x + w - 0.16, x + w - 0.06]} y={[top - 0.18, top - 0.002]} z={[y + 0.06, y + d - 0.06]} m="ceiling-cedar" />
        </>
      )}
    </group>
  );
}

const COVE_BAND = 0.5;
const COVE_DROP = 0.34;
const SOFFIT = 0.12;

function Cove({ rect, top }: { rect: PlanRect; top: number }) {
  const x0 = rect.x + 0.06;
  const x1 = rect.x + rect.w - 0.06;
  const z0 = rect.y + 0.06;
  const z1 = rect.y + rect.d - 0.06;
  const b = COVE_BAND;
  const y0 = top - COVE_DROP;
  const y1 = y0 + SOFFIT;
  // Inner opening of the soffit band.
  const ix0 = x0 + b;
  const ix1 = x1 - b;
  const iz0 = z0 + b;
  const iz1 = z1 - b;
  const lip = 0.03;
  const lipTop = y1 + 0.07;
  return (
    <group>
      {/* Soffit band on all four sides */}
      <Bx x={[x0, x1]} y={[y0, y1]} z={[z0, iz0]} m="ceiling-plaster" />
      <Bx x={[x0, x1]} y={[y0, y1]} z={[iz1, z1]} m="ceiling-plaster" />
      <Bx x={[x0, ix0]} y={[y0, y1]} z={[iz0, iz1]} m="ceiling-plaster" />
      <Bx x={[ix1, x1]} y={[y0, y1]} z={[iz0, iz1]} m="ceiling-plaster" />
      {/* Upturned fascia at the inner edge, hiding the LED strip */}
      <Bx x={[ix0, ix1]} y={[y1, lipTop]} z={[iz0, iz0 + lip]} m="ceiling-plaster" cast={false} />
      <Bx x={[ix0, ix1]} y={[y1, lipTop]} z={[iz1 - lip, iz1]} m="ceiling-plaster" cast={false} />
      <Bx x={[ix0, ix0 + lip]} y={[y1, lipTop]} z={[iz0, iz1]} m="ceiling-plaster" cast={false} />
      <Bx x={[ix1 - lip, ix1]} y={[y1, lipTop]} z={[iz0, iz1]} m="ceiling-plaster" cast={false} />
      {/* LED strip on the soffit, just behind the fascia */}
      <GlowBox x={[ix0 - 0.05, ix1 + 0.05]} y={[y1, y1 + 0.012]} z={[iz0 - 0.05, iz0 - 0.03]} gain={1.6} base={0.45} />
      <GlowBox x={[ix0 - 0.05, ix1 + 0.05]} y={[y1, y1 + 0.012]} z={[iz1 + 0.03, iz1 + 0.05]} gain={1.6} base={0.45} />
      <GlowBox x={[ix0 - 0.05, ix0 - 0.03]} y={[y1, y1 + 0.012]} z={[iz0 - 0.03, iz1 + 0.03]} gain={1.6} base={0.45} />
      <GlowBox x={[ix1 + 0.03, ix1 + 0.05]} y={[y1, y1 + 0.012]} z={[iz0 - 0.03, iz1 + 0.03]} gain={1.6} base={0.45} />
      {/* The wash: a soft band of light on the ceiling just inside the cove */}
      <GlowWash x={[ix0, ix1]} z={[iz0, iz0 + 0.55]} y={top - 0.004} gain={0.22} />
      <GlowWash x={[ix0, ix1]} z={[iz1 - 0.55, iz1]} y={top - 0.004} gain={0.22} />
      <GlowWash x={[ix0, ix0 + 0.55]} z={[iz0 + 0.55, iz1 - 0.55]} y={top - 0.004} gain={0.22} />
      <GlowWash x={[ix1 - 0.55, ix1]} z={[iz0 + 0.55, iz1 - 0.55]} y={top - 0.004} gain={0.22} />
      <GlowWash x={[ix0 + 0.55, ix1 - 0.55]} z={[iz0 + 0.55, iz1 - 0.55]} y={top - 0.005} gain={0.07} />
    </group>
  );
}

export function CeilingFeature({ rect, top, form }: { rect: PlanRect; top: number; form: CeilingForm }) {
  if (form === "beams") return <Beams rect={rect} top={top} />;
  if (form === "cove") return <Cove rect={rect} top={top} />;
  return null;
}
