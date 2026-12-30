"use client";

/**
 * Built-in pieces of the four studio rooms: architecture-like joinery and lights
 * that stay put whatever the visitor chooses in the Decor Studio. The show
 * furniture (Furnishings.tsx) and the studio variants (Variants.tsx) both build on
 * these, so the two can never drift apart. Plan metres, relative to the floor.
 */
import { Bx, Cyl, Foliage, GlowBox, RBx, firelight, lampGlow, sheer, shadowGap } from "./parts";

/** Basalt hearth and the brass floor lamp at the sofa corner. */
export function LivingFixtures() {
  return (
    <group>
      {/* Basalt hearth: chimney breast rising the full six metres, linear firebox, honed plinth */}
      <Bx x={[0.12, 0.74]} y={[0.42, 6.2]} z={[5.6, 8.4]} m="wall-limewash" />
      <Bx x={[0.12, 1.0]} y={[0, 0.42]} z={[5.4, 8.6]} m="stone-basalt" />
      <Bx x={[0.73, 0.75]} y={[0.55, 1.05]} z={[6.1, 7.9]} m={shadowGap()} cast={false} />
      <Bx x={[0.745, 0.77]} y={[0.6, 0.76]} z={[6.3, 7.7]} m={firelight()} cast={false} />

      {/* Brass floor lamp at the sofa corner */}
      <Cyl at={[1.0, 9.7]} y={[0, 1.55]} r={0.012} m="metal-brushed-brass" />
      <Cyl at={[1.0, 9.7]} y={[1.45, 1.75]} r={0.2} rTop={0.14} m="fabric-linen" />
    </group>
  );
}

/**
 * Island, stools, linear pendant and cabinetry. `live`: the pendant's diffuser
 * follows the room's colour temperature (studio) instead of a fixed warm white.
 */
export function DiningFixtures({ live = false }: { live?: boolean }) {
  return (
    <group>
      {/* Monolithic travertine island on a recessed walnut plinth */}
      <Bx x={[9.35, 12.25]} y={[0, 0.1]} z={[5.15, 6.05]} m={shadowGap()} />
      <Bx x={[9.2, 12.4]} y={[0.1, 0.95]} z={[5.05, 6.15]} m="stone-travertine-block" />
      <Cyl at={[11.6, 5.35]} y={[0.95, 1.28]} r={0.016} m="metal-brushed-brass" />
      {[10.0, 10.8, 11.6].map((x) => (
        <Cyl key={x} at={[x, 4.62]} y={[0, 0.74]} r={0.19} rTop={0.2} m="wood-ash" />
      ))}

      {/* 2.4 m linear brass pendant over the island */}
      <Bx x={[9.6, 12.0]} y={[2.42, 2.5]} z={[5.56, 5.64]} m="metal-brushed-brass" />
      {live ? (
        <GlowBox x={[9.65, 11.95]} y={[2.414, 2.42]} z={[5.575, 5.625]} gain={1.5} base={0.55} />
      ) : (
        <Bx x={[9.65, 11.95]} y={[2.414, 2.42]} z={[5.575, 5.625]} m={lampGlow()} cast={false} />
      )}
      <Cyl at={[9.8, 5.6]} y={[2.5, 3.2]} r={0.004} m="metal-brushed-brass" cast={false} />
      <Cyl at={[11.8, 5.6]} y={[2.5, 3.2]} r={0.004} m="metal-brushed-brass" cast={false} />

      {/* Full-height fluted cabinetry along the east wall */}
      <Bx x={[13.02, 13.58]} y={[0, 3.0]} z={[5.95, 8.32]} m="wall-fluted-timber" />
      <Bx x={[13.02, 13.58]} y={[3.0, 3.2]} z={[5.95, 8.32]} m="wall-limewash" />
    </group>
  );
}

const CANOPY_POSTS: [number, number][] = [
  [8.25, 4.45],
  [8.25, 6.75],
  [10.35, 4.45],
  [10.35, 6.75],
];

/** North edge of each bedside table (they are 0.5 m square, 0.5 m high). */
export const BEDSIDE_Z = [3.85, 6.9] as const;

/** Fluted wall, the bed itself, the bronze canopy and the bedside lamps. */
export function MasterFixtures() {
  return (
    <group>
      {/* Smoked walnut fluted wall, floor to ceiling */}
      <Bx x={[8.06, 8.14]} y={[0, 3.2]} z={[3.3, 8.25]} m="wall-fluted-timber" />

      {/* Upholstered platform and bedding */}
      <RBx x={[8.2, 10.4]} y={[0, 0.3]} z={[4.5, 6.7]} m="fabric-charcoal-linen" r={0.04} />
      <RBx x={[8.25, 10.35]} y={[0.28, 0.55]} z={[4.55, 6.65]} m="fabric-linen" r={0.08} />
      <RBx x={[8.95, 10.42]} y={[0.53, 0.6]} z={[4.48, 6.72]} m="fabric-boucle" r={0.03} />
      <RBx x={[8.32, 8.8]} y={[0.53, 0.78]} z={[4.7, 5.5]} m="fabric-linen" r={0.1} />
      <RBx x={[8.32, 8.8]} y={[0.53, 0.78]} z={[5.7, 6.5]} m="fabric-linen" r={0.1} />
      <RBx x={[8.8, 9.02]} y={[0.55, 0.72]} z={[5.15, 6.05]} m="fabric-saddle-leather" r={0.07} />

      {/* Blackened-bronze canopy with sheer linen */}
      {CANOPY_POSTS.map(([x, z]) => (
        <Cyl key={`${x}-${z}`} at={[x, z]} y={[0, 2.36]} r={0.022} m="metal-matte-bronze" segments={10} />
      ))}
      <Bx x={[8.23, 10.37]} y={[2.33, 2.37]} z={[4.43, 4.47]} m="metal-matte-bronze" />
      <Bx x={[8.23, 10.37]} y={[2.33, 2.37]} z={[6.73, 6.77]} m="metal-matte-bronze" />
      <Bx x={[8.23, 8.27]} y={[2.33, 2.37]} z={[4.45, 6.75]} m="metal-matte-bronze" />
      <Bx x={[10.33, 10.37]} y={[2.33, 2.37]} z={[4.45, 6.75]} m="metal-matte-bronze" />
      <Bx x={[8.27, 10.33]} y={[2.36, 2.365]} z={[4.47, 6.73]} m={sheer()} cast={false} />
      <Bx x={[10.34, 10.36]} y={[0.25, 2.33]} z={[4.48, 4.95]} m={sheer()} cast={false} />
      <Bx x={[10.34, 10.36]} y={[0.25, 2.33]} z={[6.25, 6.72]} m={sheer()} cast={false} />

      {/* Linen lamps on the bedside tables */}
      {BEDSIDE_Z.map((z) => (
        <group key={z}>
          <Cyl at={[8.45, z + 0.25]} y={[0.5, 0.62]} r={0.05} m="metal-brushed-brass" />
          <Cyl at={[8.45, z + 0.25]} y={[0.62, 0.9]} r={0.15} rTop={0.12} m="fabric-linen" />
        </group>
      ))}
    </group>
  );
}

const SLATS = Array.from({ length: 25 }, (_, i) => 10.6 + i * 0.13);

/** Acoustic cedar slats and the juniper bonsai. */
export function AlcoveFixtures() {
  return (
    <group>
      {/* Acoustic cedar slats on the west wall */}
      {SLATS.map((z) => (
        <Bx key={z} x={[0.13, 0.19]} y={[0, 2.98]} z={[z, z + 0.06]} m="ceiling-cedar" />
      ))}

      {/* Juniper bonsai on a basalt plinth */}
      <Bx x={[3.5, 4.1]} y={[0, 0.45]} z={[13.3, 13.9]} m="stone-basalt" />
      <Bx x={[3.62, 3.98]} y={[0.45, 0.55]} z={[13.42, 13.78]} m="concrete-board" />
      <Cyl at={[3.8, 13.6]} y={[0.55, 0.82]} r={0.03} rTop={0.015} m="wood-walnut" segments={8} />
      <Foliage at={[3.72, 0.86, 13.55]} r={0.13} tone="pine" />
      <Foliage at={[3.92, 0.8, 13.66]} r={0.1} tone="pine" />
      <Foliage at={[3.8, 0.95, 13.62]} r={0.08} tone="pine" />
    </group>
  );
}
