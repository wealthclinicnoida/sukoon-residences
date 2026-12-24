"use client";

/**
 * Decor Studio furniture for the four studio rooms. Each room keeps its fixtures
 * (Fixtures.tsx) and swaps the loose pieces for the visitor's choices: the seating
 * silhouette and upholstery, the table form and material, the rug, and four
 * optional accents. Plan metres relative to the room's floor (x east, z south).
 */
import * as THREE from "three";
import type { MaterialPresetId } from "@/data/materials";
import { cachedGeometry } from "@/components/three/geometry";
import { AlcoveFixtures, BEDSIDE_Z, DiningFixtures, LivingFixtures, MasterFixtures } from "./Fixtures";
import type { FurnishingConfig, SeatingForm, TableForm } from "./overrides";
import { ArcBand, Bx, Cyl, Foliage, Oval, Rod, resolve, sheer, terracotta } from "./parts";

type P = readonly [number, number];

interface VariantProps {
  config: FurnishingConfig;
}

/* ------------------------------------------------------------------ */
/* Shared pieces                                                       */
/* ------------------------------------------------------------------ */

function Rug({ x, z, m }: { x: P; z: P; m: MaterialPresetId | null }) {
  if (!m) return null;
  return <Bx x={x} y={[0, 0.014]} z={z} m={m} cast={false} />;
}

/** Low lounge chair facing +z before rotation (its back on the −z side). */
function LoungeChair({ at, rot, fabric }: { at: P; rot: number; fabric: MaterialPresetId }) {
  return (
    <group position={[at[0], 0, at[1]]} rotation-y={rot}>
      <Bx x={[-0.38, 0.38]} y={[0, 0.18]} z={[-0.38, 0.38]} m="wood-walnut" />
      <Bx x={[-0.3, 0.3]} y={[0.18, 0.4]} z={[-0.26, 0.38]} m={fabric} />
      <Bx x={[-0.38, 0.38]} y={[0.18, 0.82]} z={[-0.38, -0.24]} m={fabric} />
      <Bx x={[-0.38, -0.3]} y={[0.18, 0.56]} z={[-0.26, 0.34]} m="wood-walnut" />
      <Bx x={[0.3, 0.38]} y={[0.18, 0.56]} z={[-0.26, 0.34]} m="wood-walnut" />
    </group>
  );
}

/** Indoor olive in a terracotta urn. */
function Planter({ at }: { at: P }) {
  return (
    <group>
      <Cyl at={at} y={[0, 0.62]} r={0.28} rTop={0.36} m={terracotta()} />
      <Cyl at={at} y={[0.58, 0.62]} r={0.33} m="concrete-board" cast={false} />
      <Cyl at={at} y={[0.62, 1.55]} r={0.045} rTop={0.03} m="wood-walnut" />
      <Foliage at={[at[0] - 0.05, 1.85, at[1]]} r={0.5} />
      <Foliage at={[at[0] + 0.18, 2.2, at[1] + 0.1]} r={0.34} />
    </group>
  );
}

/** Basalt plinth carrying a travertine ring, turned by `rot` about the vertical. */
function Sculpture({ x, z, rot = 0 }: { x: P; z: P; rot?: number }) {
  const ring = cachedGeometry("art-ring", () => new THREE.TorusGeometry(0.2, 0.065, 18, 48));
  const cx = (x[0] + x[1]) / 2;
  const cz = (z[0] + z[1]) / 2;
  return (
    <group>
      <Bx x={x} y={[0, 0.95]} z={z} m="stone-basalt" />
      <mesh position={[cx, 0.95 + 0.265, cz]} rotation-y={rot} geometry={ring} material={resolve("stone-travertine-block")} castShadow receiveShadow />
      <Bx x={[cx - 0.08, cx + 0.08]} y={[0.95, 0.99]} z={[cz - 0.05, cz + 0.05]} m="stone-travertine-block" />
    </group>
  );
}

/** Pleated sheer linen on a bronze rail, hanging along x at depth z. */
function Sheers({ x, z, top }: { x: P; z: number; top: number }) {
  const pleat = 0.16;
  const count = Math.max(2, Math.round((x[1] - x[0]) / pleat));
  const w = (x[1] - x[0]) / count;
  return (
    <group>
      {Array.from({ length: count }, (_, i) => {
        const off = i % 2 === 0 ? 0 : 0.035;
        return <Bx key={i} x={[x[0] + i * w, x[0] + (i + 1) * w + 0.01]} y={[0.02, top - 0.06]} z={[z + off, z + off + 0.006]} m={sheer()} cast={false} />;
      })}
      <Bx x={[x[0] - 0.05, x[1] + 0.05]} y={[top - 0.05, top - 0.02]} z={[z + 0.005, z + 0.03]} m="metal-matte-bronze" cast={false} />
    </group>
  );
}

/** A table body in one of the three forms, centred on `at`, `top` high. */
function TableBody({ form, material, at, w, d, top, slab = 0.06 }: { form: TableForm; material: MaterialPresetId; at: P; w: number; d: number; top: number; slab?: number }) {
  const [cx, cz] = at;
  const x: P = [cx - w / 2, cx + w / 2];
  const z: P = [cz - d / 2, cz + d / 2];
  if (form === "sculpted") {
    return (
      <group>
        <Oval at={at} y={[top - slab, top]} rx={w / 2} rz={d / 2} m={material} />
        <Oval at={at} y={[0, top - slab]} rx={w * 0.3} rz={d * 0.28} m={material} />
      </group>
    );
  }
  if (form === "monolith") return <Bx x={x} y={[0, top]} z={z} m={material} />;
  // Travertine top, brass inlay down its length, brass plate legs.
  const inset = Math.min(0.12, w * 0.08);
  return (
    <group>
      <Bx x={x} y={[top - slab, top]} z={z} m={material} />
      <Bx x={[x[0] + 0.04, x[1] - 0.04]} y={[top, top + 0.003]} z={[cz - 0.02, cz + 0.02]} m="metal-brushed-brass" cast={false} />
      <Bx x={[x[0] + inset, x[0] + inset + 0.03]} y={[0, top - slab]} z={[z[0] + 0.06, z[1] - 0.06]} m="metal-brushed-brass" />
      <Bx x={[x[1] - inset - 0.03, x[1] - inset]} y={[0, top - slab]} z={[z[0] + 0.06, z[1] - 0.06]} m="metal-brushed-brass" />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Living pavilion                                                     */
/* ------------------------------------------------------------------ */

function LivingSeating({ form, fabric }: { form: SeatingForm; fabric: MaterialPresetId }) {
  if (form === "curved") {
    // A sweeping crescent facing the hearth and the view.
    const at: P = [3.3, 7.35];
    return (
      <group>
        <ArcBand at={at} r={[1.62, 2.32]} y={[0, 0.1]} deg={[25, 155]} m="fabric-charcoal-linen" />
        <ArcBand at={at} r={[1.55, 2.4]} y={[0.1, 0.4]} deg={[25, 155]} m={fabric} />
        <ArcBand at={at} r={[2.16, 2.45]} y={[0.4, 0.8]} deg={[25, 155]} m={fabric} />
        <Bx x={[2.7, 3.2]} y={[0.4, 0.78]} z={[9.3, 9.48]} m="fabric-linen" />
        <Bx x={[3.5, 4.0]} y={[0.4, 0.76]} z={[9.28, 9.46]} m="fabric-charcoal-linen" />
      </group>
    );
  }
  if (form === "structured") {
    // Straight tailored sofa with arms, on a walnut plinth.
    const seats = [1.58, 2.66, 3.74, 4.82];
    return (
      <group>
        <Bx x={[1.45, 4.95]} y={[0, 0.12]} z={[9.08, 10.0]} m="wood-walnut" />
        {seats.slice(0, -1).map((x0, i) => (
          <Bx key={x0} x={[x0 + (i === 0 ? 0 : 0.005), seats[i + 1] - 0.005]} y={[0.12, 0.42]} z={[9.1, 9.86]} m={fabric} />
        ))}
        <Bx x={[1.4, 5.0]} y={[0.12, 0.8]} z={[9.86, 10.05]} m={fabric} />
        <Bx x={[1.4, 1.58]} y={[0.12, 0.6]} z={[9.05, 10.05]} m={fabric} />
        <Bx x={[4.82, 5.0]} y={[0.12, 0.6]} z={[9.05, 10.05]} m={fabric} />
        <Bx x={[2.0, 2.5]} y={[0.42, 0.8]} z={[9.66, 9.86]} m="fabric-linen" />
        <Bx x={[3.9, 4.4]} y={[0.42, 0.78]} z={[9.66, 9.86]} m="fabric-charcoal-linen" />
      </group>
    );
  }
  // Low modular L, as in the show residence, upholstered in the chosen fabric.
  return (
    <group>
      <Bx x={[1.45, 4.95]} y={[0, 0.1]} z={[8.9, 9.9]} m="fabric-charcoal-linen" />
      <Bx x={[1.4, 5.0]} y={[0.1, 0.38]} z={[8.8, 10.0]} m={fabric} />
      <Bx x={[1.4, 5.0]} y={[0.38, 0.72]} z={[9.74, 10.0]} m={fabric} />
      <Bx x={[5.05, 6.15]} y={[0, 0.1]} z={[6.25, 9.9]} m="fabric-charcoal-linen" />
      <Bx x={[5.0, 6.2]} y={[0.1, 0.38]} z={[6.2, 10.0]} m={fabric} />
      <Bx x={[5.94, 6.2]} y={[0.38, 0.72]} z={[6.2, 10.0]} m={fabric} />
      <Bx x={[1.7, 2.3]} y={[0.38, 0.82]} z={[9.55, 9.74]} m="fabric-linen" />
      <Bx x={[3.4, 4.0]} y={[0.38, 0.8]} z={[9.55, 9.74]} m="fabric-charcoal-linen" />
      <Bx x={[5.75, 5.94]} y={[0.38, 0.82]} z={[6.6, 7.2]} m="fabric-linen" />
    </group>
  );
}

export function LivingVariant({ config }: VariantProps) {
  const { seating, table, rug, accents } = config;
  return (
    <group>
      <LivingFixtures />
      <Rug x={[1.0, 5.7]} z={[5.8, 9.9]} m={rug} />
      <LivingSeating form={seating.form} fabric={seating.fabric} />
      <TableBody form={table.form} material={table.material} at={[3.1, 7.45]} w={1.4} d={table.form === "sculpted" ? 0.95 : 1.1} top={0.36} />
      {accents.accentChair && <LoungeChair at={[6.2, 4.3]} rot={Math.PI} fabric={seating.fabric} />}
      {accents.planter && <Planter at={[7.3, 3.8]} />}
      {accents.art && <Sculpture x={[0.35, 0.85]} z={[3.6, 4.1]} rot={Math.PI / 2} />}
      {accents.curtains && (
        <>
          <Sheers x={[0.2, 1.8]} z={3.14} top={6.1} />
          <Sheers x={[6.2, 7.8]} z={3.14} top={6.1} />
        </>
      )}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Dining atelier                                                      */
/* ------------------------------------------------------------------ */

const DINING_CHAIRS = [8.75, 9.4, 10.05, 10.7];

/** Dining chair facing +z before rotation (its back on the −z side). */
function DiningChair({ at, rot, form, fabric }: { at: P; rot: number; form: SeatingForm; fabric: MaterialPresetId }) {
  let body;
  if (form === "curved") {
    body = (
      <>
        <Cyl at={[0, 0]} y={[0, 0.4]} r={0.17} rTop={0.2} m="wood-walnut" />
        <Cyl at={[0, 0]} y={[0.4, 0.47]} r={0.24} m={fabric} />
        <ArcBand at={[0, 0]} r={[0.19, 0.25]} y={[0.47, 0.8]} deg={[200, 340]} m={fabric} />
      </>
    );
  } else if (form === "structured") {
    const legs: P[] = [
      [-0.19, -0.19],
      [0.19, -0.19],
      [-0.19, 0.19],
      [0.19, 0.19],
    ];
    body = (
      <>
        {legs.map(([lx, lz]) => (
          <Bx key={`${lx}-${lz}`} x={[lx - 0.02, lx + 0.02]} y={[0, 0.42]} z={[lz - 0.02, lz + 0.02]} m="wood-walnut" />
        ))}
        <Bx x={[-0.23, 0.23]} y={[0.42, 0.5]} z={[-0.22, 0.23]} m={fabric} />
        <Bx x={[-0.23, 0.23]} y={[0.5, 0.92]} z={[-0.24, -0.16]} m={fabric} />
      </>
    );
  } else {
    body = (
      <>
        <Bx x={[-0.2, 0.2]} y={[0, 0.42]} z={[-0.2, 0.2]} m="wood-ash" />
        <Bx x={[-0.23, 0.23]} y={[0.42, 0.47]} z={[-0.22, 0.23]} m={fabric} />
        <Bx x={[-0.23, 0.23]} y={[0.47, 0.86]} z={[-0.24, -0.19]} m="wood-ash" />
      </>
    );
  }
  return (
    <group position={[at[0], 0, at[1]]} rotation-y={rot}>
      {body}
    </group>
  );
}

function DiningTable({ form, material }: { form: TableForm; material: MaterialPresetId }) {
  const x: P = [8.4, 11.0];
  const z: P = [6.95, 7.85];
  if (form === "sculpted") {
    return (
      <group>
        <Bx x={x} y={[0.71, 0.76]} z={z} m={material} />
        <Oval at={[9.15, 7.4]} y={[0, 0.71]} rx={0.22} rz={0.17} m={material} />
        <Oval at={[10.25, 7.4]} y={[0, 0.71]} rx={0.22} rz={0.17} m={material} />
      </group>
    );
  }
  if (form === "monolith") {
    return (
      <group>
        <Bx x={x} y={[0.68, 0.76]} z={z} m={material} />
        <Bx x={[8.7, 8.86]} y={[0, 0.68]} z={[7.05, 7.75]} m={material} />
        <Bx x={[10.54, 10.7]} y={[0, 0.68]} z={[7.05, 7.75]} m={material} />
      </group>
    );
  }
  return <TableBody form="inlay" material={material} at={[9.7, 7.4]} w={2.6} d={0.9} top={0.76} slab={0.05} />;
}

export function DiningVariant({ config }: VariantProps) {
  const { seating, table, rug, accents } = config;
  return (
    <group>
      <DiningFixtures live />
      <Rug x={[8.1, 11.3]} z={[6.1, 8.3]} m={rug} />
      <DiningTable form={table.form} material={table.material} />
      {DINING_CHAIRS.map((x) => (
        <group key={x}>
          <DiningChair at={[x, 6.62]} rot={0} form={seating.form} fabric={seating.fabric} />
          <DiningChair at={[x, 8.16]} rot={Math.PI} form={seating.form} fabric={seating.fabric} />
        </group>
      ))}
      {accents.accentChair && <LoungeChair at={[12.9, 3.8]} rot={-Math.PI / 4} fabric={seating.fabric} />}
      {accents.planter && <Planter at={[8.5, 3.55]} />}
      {accents.art && <Sculpture x={[8.25, 8.65]} z={[4.3, 4.7]} rot={Math.PI / 2} />}
      {accents.curtains && (
        <>
          <Sheers x={[8.15, 9.35]} z={3.1} top={3.16} />
          <Sheers x={[12.25, 13.45]} z={3.1} top={3.16} />
        </>
      )}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Master sanctuary                                                    */
/* ------------------------------------------------------------------ */

function MasterUpholstery({ form, fabric }: { form: SeatingForm; fabric: MaterialPresetId }) {
  if (form === "curved") {
    return (
      <group>
        <Bx x={[8.15, 8.3]} y={[0.3, 1.1]} z={[4.4, 6.8]} m={fabric} />
        <Rod from={[8.225, 4.4]} to={[8.225, 6.8]} y={1.1} r={0.085} m={fabric} />
        <Oval at={[10.72, 5.6]} y={[0, 0.44]} rx={0.24} rz={0.78} m={fabric} />
        <Bx x={[9.7, 10.15]} y={[0.6, 0.63]} z={[4.48, 6.72]} m={fabric} cast={false} />
      </group>
    );
  }
  if (form === "structured") {
    // Channel-quilted headboard in four panels; bench on a walnut base.
    const panel = 0.6;
    return (
      <group>
        {[0, 1, 2, 3].map((i) => (
          <Bx key={i} x={[8.15, 8.32]} y={[0.3, 1.45]} z={[4.4 + i * panel + 0.01, 4.4 + (i + 1) * panel - 0.01]} m={fabric} />
        ))}
        <Bx x={[8.14, 8.16]} y={[0.3, 1.45]} z={[4.4, 6.8]} m="wood-walnut" />
        <Bx x={[10.53, 10.92]} y={[0, 0.12]} z={[4.86, 6.34]} m="wood-walnut" />
        <Bx x={[10.5, 10.95]} y={[0.12, 0.45]} z={[4.8, 6.4]} m={fabric} />
        <Bx x={[9.7, 10.15]} y={[0.6, 0.63]} z={[4.48, 6.72]} m={fabric} cast={false} />
      </group>
    );
  }
  return (
    <group>
      <Bx x={[8.15, 8.3]} y={[0.3, 1.0]} z={[4.4, 6.8]} m={fabric} />
      <Bx x={[10.5, 10.95]} y={[0, 0.42]} z={[4.8, 6.4]} m={fabric} />
      <Bx x={[9.7, 10.15]} y={[0.6, 0.63]} z={[4.48, 6.72]} m={fabric} cast={false} />
    </group>
  );
}

function BedsideTable({ form, material, z }: { form: TableForm; material: MaterialPresetId; z: number }) {
  const at: P = [8.45, z + 0.25];
  if (form === "sculpted") return <Oval at={at} y={[0, 0.5]} rx={0.24} rz={0.24} m={material} />;
  if (form === "monolith") return <Bx x={[8.2, 8.7]} y={[0, 0.5]} z={[z, z + 0.5]} m={material} />;
  const corners: P[] = [
    [8.23, z + 0.03],
    [8.67, z + 0.03],
    [8.23, z + 0.47],
    [8.67, z + 0.47],
  ];
  return (
    <group>
      <Bx x={[8.2, 8.7]} y={[0.46, 0.5]} z={[z, z + 0.5]} m={material} />
      <Bx x={[8.22, 8.68]} y={[0.14, 0.17]} z={[z + 0.02, z + 0.48]} m={material} />
      {corners.map(([cx, cz]) => (
        <Cyl key={`${cx}-${cz}`} at={[cx, cz]} y={[0, 0.46]} r={0.012} m="metal-brushed-brass" segments={10} />
      ))}
    </group>
  );
}

export function MasterVariant({ config }: VariantProps) {
  const { seating, table, rug, accents } = config;
  return (
    <group>
      <MasterFixtures />
      <Rug x={[9.0, 12.6]} z={[3.9, 7.7]} m={rug} />
      <MasterUpholstery form={seating.form} fabric={seating.fabric} />
      {BEDSIDE_Z.map((z) => (
        <BedsideTable key={z} form={table.form} material={table.material} z={z} />
      ))}
      {accents.accentChair && <LoungeChair at={[12.7, 3.9]} rot={-Math.PI / 2} fabric={seating.fabric} />}
      {accents.planter && <Planter at={[8.62, 7.92]} />}
      {accents.art && <Sculpture x={[13.05, 13.45]} z={[5.4, 5.8]} rot={Math.PI / 2} />}
      {accents.curtains && (
        <>
          <Sheers x={[8.25, 9.45]} z={3.1} top={3.16} />
          <Sheers x={[12.15, 13.35]} z={3.1} top={3.16} />
        </>
      )}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Meditation alcove (studio: Wellness Deck)                           */
/* ------------------------------------------------------------------ */

function Daybed({ form, fabric }: { form: SeatingForm; fabric: MaterialPresetId }) {
  if (form === "curved") {
    const at: P = [2.2, 12.8];
    return (
      <group>
        <Cyl at={at} y={[0, 0.2]} r={0.95} m="wood-ash" segments={48} />
        <Cyl at={at} y={[0.2, 0.34]} r={0.9} m={fabric} segments={48} />
        <ArcBand at={at} r={[0.7, 0.95]} y={[0.34, 0.7]} deg={[20, 160]} m={fabric} />
      </group>
    );
  }
  if (form === "structured") {
    return (
      <group>
        <Bx x={[0.9, 3.3]} y={[0, 0.14]} z={[12.6, 13.6]} m="wood-walnut" />
        <Bx x={[0.92, 3.28]} y={[0.14, 0.38]} z={[12.62, 13.44]} m={fabric} />
        <Bx x={[0.9, 3.3]} y={[0.14, 0.72]} z={[13.44, 13.6]} m={fabric} />
        <Rod from={[1.05, 12.62]} to={[1.05, 13.44]} y={0.47} r={0.09} m={fabric} />
      </group>
    );
  }
  return (
    <group>
      <Bx x={[0.8, 3.6]} y={[0, 0.22]} z={[11.9, 13.75]} m="wood-ash" />
      <Bx x={[1.7, 2.7]} y={[0.22, 0.32]} z={[12.35, 13.25]} m={fabric} />
      <Rod from={[1.6, 13.5]} to={[2.8, 13.5]} y={0.34} r={0.11} m="fabric-charcoal-linen" />
      <Rod from={[1.6, 12.15]} to={[2.8, 12.15]} y={0.3} r={0.08} m={fabric} />
    </group>
  );
}

export function AlcoveVariant({ config }: VariantProps) {
  const { seating, table, rug, accents } = config;
  return (
    <group>
      <AlcoveFixtures />
      <Rug x={[0.6, 3.7]} z={[11.15, 13.85]} m={rug} />
      <Daybed form={seating.form} fabric={seating.fabric} />
      <TableBody form={table.form} material={table.material} at={[2.2, 11.45]} w={0.7} d={0.5} top={0.3} slab={0.04} />
      {accents.accentChair && <LoungeChair at={[3.8, 11.0]} rot={-Math.PI / 2} fabric={seating.fabric} />}
      {accents.planter && <Planter at={[0.62, 10.8]} />}
      {accents.art && <Sculpture x={[3.85, 4.25]} z={[12.1, 12.5]} rot={Math.PI / 2} />}
      {accents.curtains && (
        <>
          <Sheers x={[0.25, 1.05]} z={10.56} top={2.96} />
          <Sheers x={[3.35, 4.15]} z={10.56} top={2.96} />
        </>
      )}
    </group>
  );
}
