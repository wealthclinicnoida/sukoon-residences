"use client";

/**
 * Furniture and feature cladding for the show residence, in plan metres relative
 * to each level's finished floor (x east, z = plan y south). Pieces are sized from
 * the plan rectangles and the info-pin positions in src/data/tours.ts, so the pins
 * land on the objects they describe.
 */
import { Bx, Cyl, Foliage, Rod, firelight, lampGlow, mirror, sheer, shadowGap } from "./parts";

/* ------------------------------------------------------------------ */
/* Lower level                                                         */
/* ------------------------------------------------------------------ */

function LivingPavilion() {
  return (
    <group>
      {/* Basalt hearth: chimney breast rising the full six metres, linear firebox, honed plinth */}
      <Bx x={[0.12, 0.74]} y={[0.42, 6.2]} z={[5.6, 8.4]} m="wall-limewash" />
      <Bx x={[0.12, 1.0]} y={[0, 0.42]} z={[5.4, 8.6]} m="stone-basalt" />
      <Bx x={[0.73, 0.75]} y={[0.55, 1.05]} z={[6.1, 7.9]} m={shadowGap()} cast={false} />
      <Bx x={[0.745, 0.77]} y={[0.6, 0.76]} z={[6.3, 7.7]} m={firelight()} cast={false} />

      {/* Hand-knotted jute rug */}
      <Bx x={[1.0, 5.7]} y={[0, 0.014]} z={[5.8, 9.9]} m="rug-jute" cast={false} />

      {/* Low modular lounge: an L facing the hearth and the view */}
      <Bx x={[1.45, 4.95]} y={[0, 0.1]} z={[8.9, 9.9]} m="fabric-charcoal-linen" />
      <Bx x={[1.4, 5.0]} y={[0.1, 0.38]} z={[8.8, 10.0]} m="fabric-boucle" />
      <Bx x={[1.4, 5.0]} y={[0.38, 0.72]} z={[9.74, 10.0]} m="fabric-boucle" />
      <Bx x={[5.05, 6.15]} y={[0, 0.1]} z={[6.25, 9.9]} m="fabric-charcoal-linen" />
      <Bx x={[5.0, 6.2]} y={[0.1, 0.38]} z={[6.2, 10.0]} m="fabric-boucle" />
      <Bx x={[5.94, 6.2]} y={[0.38, 0.72]} z={[6.2, 10.0]} m="fabric-boucle" />
      <Bx x={[1.7, 2.3]} y={[0.38, 0.82]} z={[9.55, 9.74]} m="fabric-linen" />
      <Bx x={[3.4, 4.0]} y={[0.38, 0.8]} z={[9.55, 9.74]} m="fabric-saddle-leather" />
      <Bx x={[5.75, 5.94]} y={[0.38, 0.82]} z={[6.6, 7.2]} m="fabric-linen" />

      {/* Monolithic travertine coffee table */}
      <Bx x={[2.4, 3.8]} y={[0, 0.34]} z={[6.9, 8.0]} m="stone-travertine-block" />
      <Cyl at={[2.75, 7.25]} y={[0.34, 0.5]} r={0.07} m="stone-basalt" />

      {/* Walnut and leather reading chair by the view wall */}
      <Bx x={[5.8, 6.6]} y={[0, 0.2]} z={[3.9, 4.7]} m="wood-walnut" />
      <Bx x={[5.82, 6.58]} y={[0.2, 0.42]} z={[3.92, 4.68]} m="fabric-saddle-leather" />
      <Bx x={[5.8, 6.6]} y={[0.42, 0.85]} z={[4.55, 4.7]} m="fabric-saddle-leather" />

      {/* Olive tree in a concrete planter */}
      <Cyl at={[7.3, 3.8]} y={[0, 0.55]} r={0.38} m="concrete-board" />
      <Cyl at={[7.3, 3.8]} y={[0.55, 1.7]} r={0.05} rTop={0.035} m="wood-walnut" />
      <Foliage at={[7.25, 2.05, 3.8]} r={0.62} />
      <Foliage at={[7.0, 2.5, 3.95]} r={0.42} />

      {/* Brass floor lamp at the sofa corner */}
      <Cyl at={[1.0, 9.7]} y={[0, 1.55]} r={0.012} m="metal-brushed-brass" />
      <Cyl at={[1.0, 9.7]} y={[1.45, 1.75]} r={0.2} rTop={0.14} m="fabric-linen" />
    </group>
  );
}

const DINING_CHAIRS = [8.75, 9.4, 10.05, 10.7];

function DiningAtelier() {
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
      <Bx x={[9.65, 11.95]} y={[2.414, 2.42]} z={[5.575, 5.625]} m={lampGlow()} cast={false} />
      <Cyl at={[9.8, 5.6]} y={[2.5, 3.2]} r={0.004} m="metal-brushed-brass" cast={false} />
      <Cyl at={[11.8, 5.6]} y={[2.5, 3.2]} r={0.004} m="metal-brushed-brass" cast={false} />

      {/* Table for eight: walnut top on travertine pedestals */}
      <Bx x={[8.4, 11.0]} y={[0.71, 0.76]} z={[6.95, 7.85]} m="wood-walnut" />
      <Bx x={[8.95, 9.35]} y={[0, 0.71]} z={[7.2, 7.6]} m="stone-travertine-block" />
      <Bx x={[10.05, 10.45]} y={[0, 0.71]} z={[7.2, 7.6]} m="stone-travertine-block" />
      {DINING_CHAIRS.map((x) => (
        <group key={x}>
          <Bx x={[x - 0.2, x + 0.2]} y={[0, 0.42]} z={[6.42, 6.82]} m="wood-ash" />
          <Bx x={[x - 0.23, x + 0.23]} y={[0.42, 0.47]} z={[6.4, 6.85]} m="fabric-linen" />
          <Bx x={[x - 0.23, x + 0.23]} y={[0.47, 0.86]} z={[6.38, 6.43]} m="wood-ash" />
          <Bx x={[x - 0.2, x + 0.2]} y={[0, 0.42]} z={[7.98, 8.38]} m="wood-ash" />
          <Bx x={[x - 0.23, x + 0.23]} y={[0.42, 0.47]} z={[7.95, 8.38]} m="fabric-linen" />
          <Bx x={[x - 0.23, x + 0.23]} y={[0.47, 0.86]} z={[8.33, 8.38]} m="wood-ash" />
        </group>
      ))}

      {/* Full-height fluted cabinetry along the east wall */}
      <Bx x={[13.02, 13.58]} y={[0, 3.0]} z={[5.95, 8.32]} m="wall-fluted-timber" />
      <Bx x={[13.02, 13.58]} y={[3.0, 3.2]} z={[5.95, 8.32]} m="wall-limewash" />
    </group>
  );
}

function RidgeDeck() {
  return (
    <group>
      {/* Daybed in solution-dyed linen beneath the cedar pergola */}
      <Bx x={[1.6, 4.4]} y={[0, 0.34]} z={[0.9, 2.3]} m="wood-walnut" />
      <Bx x={[1.7, 4.3]} y={[0.34, 0.56]} z={[1.0, 2.2]} m="fabric-linen" />
      {[1.85, 2.55, 3.25].map((x) => (
        <Bx key={x} x={[x, x + 0.6]} y={[0.56, 0.95]} z={[1.98, 2.18]} m="fabric-boucle" />
      ))}
      <Rod from={[1.75, 1.15]} to={[4.25, 1.15]} y={0.66} r={0.1} m="fabric-charcoal-linen" />
      <Cyl at={[5.0, 1.6]} y={[0, 0.42]} r={0.24} m="stone-travertine-block" />

      {/* Deck chairs facing the ridge */}
      {[12.8, 14.4].map((x) => (
        <group key={x}>
          <Bx x={[x, x + 0.75]} y={[0, 0.25]} z={[0.9, 2.0]} m="wood-walnut" />
          <Bx x={[x + 0.03, x + 0.72]} y={[0.25, 0.36]} z={[0.95, 1.95]} m="fabric-linen" />
          <Bx x={[x, x + 0.75]} y={[0.36, 0.8]} z={[1.85, 2.0]} m="wood-walnut" />
        </group>
      ))}

      {/* Planted trough with ornamental grasses */}
      <Bx x={[7.0, 11.5]} y={[0, 0.55]} z={[2.25, 2.85]} m="concrete-board" />
      {[7.5, 8.4, 9.3, 10.2, 11.0].map((x) => (
        <Foliage key={x} at={[x, 0.72, 2.55]} r={0.34} tone="grass" />
      ))}
    </group>
  );
}

function LowerSupporting() {
  return (
    <group>
      {/* Scullery counters */}
      <Bx x={[13.7, 16.9]} y={[0, 0.9]} z={[3.1, 3.7]} m="wood-walnut" />
      <Bx x={[13.7, 16.9]} y={[0.9, 0.94]} z={[3.08, 3.72]} m="stone-travertine-block" />
      {/* Powder room vanity */}
      <Bx x={[15.6, 16.9]} y={[0.7, 0.86]} z={[6.2, 6.7]} m="stone-basalt" />
      {/* Foyer console and bench */}
      <Bx x={[16.4, 16.9]} y={[0, 0.8]} z={[8.7, 10.6]} m="wood-walnut" />
      <Bx x={[12.6, 14.0]} y={[0, 0.42]} z={[10.5, 10.9]} m="fabric-saddle-leather" />
      {/* Lift doors */}
      <Bx x={[13.95, 15.05]} y={[0, 2.4]} z={[11.06, 11.1]} m="metal-matte-bronze" />
      {/* Guest suite */}
      <Bx x={[1.2, 3.4]} y={[0, 0.3]} z={[11.8, 13.9]} m="fabric-charcoal-linen" />
      <Bx x={[1.25, 3.35]} y={[0.3, 0.52]} z={[11.85, 13.85]} m="fabric-linen" />
      <Bx x={[1.15, 3.45]} y={[0.3, 1.2]} z={[13.85, 13.96]} m="wall-fluted-timber" />
      {/* Guest bath vanity */}
      <Bx x={[5.1, 5.6]} y={[0.72, 0.88]} z={[11.4, 12.9]} m="stone-travertine-block" />
      <Stair />
    </group>
  );
}

const RISERS = 18;
const RISE = 3.4 / RISERS;
const TREAD = 0.255;

/** Floating walnut stair rising north from the stair hall to the upper gallery. */
function Stair() {
  return (
    <group>
      {Array.from({ length: RISERS }, (_, i) => {
        const top = (i + 1) * RISE;
        const z1 = 13.7 - i * TREAD;
        return <Bx key={i} x={[8.25, 10.35]} y={[top - 0.06, top]} z={[z1 - TREAD - 0.02, z1]} m="wood-walnut" />;
      })}
      <Bx x={[10.33, 10.36]} y={[0, 3.4]} z={[9.0, 13.7]} m="glass-clear" cast={false} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Upper level                                                         */
/* ------------------------------------------------------------------ */

const CANOPY_POSTS: [number, number][] = [
  [8.25, 4.45],
  [8.25, 6.75],
  [10.35, 4.45],
  [10.35, 6.75],
];

function MasterSanctuary() {
  return (
    <group>
      {/* Smoked walnut fluted wall, floor to ceiling */}
      <Bx x={[8.06, 8.14]} y={[0, 3.2]} z={[3.3, 8.25]} m="wall-fluted-timber" />
      <Bx x={[9.0, 12.6]} y={[0, 0.014]} z={[3.9, 7.7]} m="rug-wool-abstract" cast={false} />

      {/* Upholstered platform, leather headboard */}
      <Bx x={[8.2, 10.4]} y={[0, 0.3]} z={[4.5, 6.7]} m="fabric-charcoal-linen" />
      <Bx x={[8.25, 10.35]} y={[0.3, 0.55]} z={[4.55, 6.65]} m="fabric-linen" />
      <Bx x={[8.95, 10.4]} y={[0.55, 0.6]} z={[4.5, 6.7]} m="fabric-boucle" />
      <Bx x={[8.32, 8.78]} y={[0.55, 0.78]} z={[4.7, 5.5]} m="fabric-linen" />
      <Bx x={[8.32, 8.78]} y={[0.55, 0.78]} z={[5.7, 6.5]} m="fabric-linen" />
      <Bx x={[8.15, 8.3]} y={[0.3, 1.25]} z={[4.4, 6.8]} m="fabric-saddle-leather" />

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

      {/* Leather bench at the foot of the bed */}
      <Bx x={[10.5, 10.95]} y={[0, 0.45]} z={[4.8, 6.4]} m="fabric-saddle-leather" />

      {/* Walnut bedside tables and linen lamps */}
      {[3.85, 6.9].map((z) => (
        <group key={z}>
          <Bx x={[8.2, 8.7]} y={[0, 0.5]} z={[z, z + 0.5]} m="wood-walnut" />
          <Cyl at={[8.45, z + 0.25]} y={[0.5, 0.62]} r={0.05} m="metal-brushed-brass" />
          <Cyl at={[8.45, z + 0.25]} y={[0.62, 0.9]} r={0.15} rTop={0.12} m="fabric-linen" />
        </group>
      ))}

      {/* Reading chair by the terrace slider */}
      <Bx x={[12.3, 13.1]} y={[0, 0.2]} z={[3.5, 4.3]} m="wood-walnut" />
      <Bx x={[12.32, 13.08]} y={[0.2, 0.42]} z={[3.52, 4.28]} m="fabric-saddle-leather" />
      <Bx x={[12.95, 13.1]} y={[0.42, 0.86]} z={[3.5, 4.3]} m="fabric-saddle-leather" />
    </group>
  );
}

function SpaBath() {
  return (
    <group>
      {/* Freestanding travertine tub under the clerestory */}
      <Bx x={[14.9, 15.7]} y={[0, 0.55]} z={[6.15, 7.85]} m="stone-travertine-block" />
      <Bx x={[15.0, 15.6]} y={[0.46, 0.48]} z={[6.27, 7.73]} m="pool-water" cast={false} />
      <Cyl at={[15.82, 7.0]} y={[0, 0.92]} r={0.018} m="metal-brushed-brass" />
      <Bx x={[15.62, 15.83]} y={[0.88, 0.91]} z={[6.985, 7.015]} m="metal-brushed-brass" />

      {/* Stepless rain shower behind a single glass screen */}
      <Bx x={[14.9, 15.7]} y={[3.13, 3.17]} z={[10.2, 10.9]} m="metal-brushed-brass" cast={false} />
      <Bx x={[14.4, 16.95]} y={[0, 2.2]} z={[9.88, 9.9]} m="glass-clear" cast={false} />
      <Bx x={[14.5, 16.9]} y={[0, 0.006]} z={[10.05, 10.1]} m="metal-matte-bronze" cast={false} />

      {/* Floating vanity and mirror */}
      <Bx x={[13.7, 14.25]} y={[0.72, 0.88]} z={[8.2, 9.6]} m="stone-travertine-block" />
      <Bx x={[13.67, 13.69]} y={[1.1, 2.0]} z={[8.3, 9.5]} m={mirror()} cast={false} />
      <Cyl at={[13.78, 8.9]} y={[0.88, 1.12]} r={0.014} m="metal-brushed-brass" />

      <Cyl at={[16.4, 8.4]} y={[0, 0.45]} r={0.18} m="wood-ash" />
      <Cyl at={[16.6, 6.4]} y={[0, 0.4]} r={0.2} m="concrete-board" />
      <Foliage at={[16.6, 0.72, 6.4]} r={0.32} />
    </group>
  );
}

const SLATS = Array.from({ length: 25 }, (_, i) => 10.6 + i * 0.13);

function MeditationAlcove() {
  return (
    <group>
      {/* Acoustic cedar slats on the west wall */}
      {SLATS.map((z) => (
        <Bx key={z} x={[0.13, 0.19]} y={[0, 2.98]} z={[z, z + 0.06]} m="ceiling-cedar" />
      ))}

      {/* Low ash platform, linen cushion and bolsters */}
      <Bx x={[0.8, 3.6]} y={[0, 0.22]} z={[11.9, 13.75]} m="wood-ash" />
      <Bx x={[1.7, 2.7]} y={[0.22, 0.32]} z={[12.35, 13.25]} m="fabric-linen" />
      <Rod from={[1.6, 13.5]} to={[2.8, 13.5]} y={0.34} r={0.11} m="fabric-charcoal-linen" />
      <Rod from={[1.6, 12.15]} to={[2.8, 12.15]} y={0.3} r={0.08} m="fabric-linen" />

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

function UpperSupporting() {
  return (
    <group>
      {/* Reading loft: walnut library wall and a lounge chair */}
      <Bx x={[4.6, 7.8]} y={[0, 2.5]} z={[13.6, 13.95]} m="wood-walnut" />
      <Bx x={[5.6, 6.5]} y={[0, 0.42]} z={[11.6, 12.5]} m="fabric-boucle" />
      <Bx x={[5.6, 6.5]} y={[0.42, 0.85]} z={[12.35, 12.5]} m="fabric-boucle" />
      {/* Dressing room island */}
      <Bx x={[14.6, 16.0]} y={[0, 0.9]} z={[4.0, 5.0]} m="wood-walnut" />
      <Bx x={[16.4, 16.95]} y={[0, 2.6]} z={[3.1, 5.9]} m="wall-fluted-timber" />
      {/* Sunrise terrace: two loungers */}
      {[11.0, 12.6].map((x) => (
        <group key={x}>
          <Bx x={[x, x + 0.75]} y={[0, 0.28]} z={[0.6, 2.4]} m="wood-ash" />
          <Bx x={[x + 0.04, x + 0.71]} y={[0.28, 0.38]} z={[0.65, 2.35]} m="fabric-linen" />
        </group>
      ))}
      <Bx x={[12.35, 13.25]} y={[0, 2.4]} z={[11.04, 11.1]} m="metal-matte-bronze" />
    </group>
  );
}

export function LowerFurnishings() {
  return (
    <>
      <LivingPavilion />
      <DiningAtelier />
      <RidgeDeck />
      <LowerSupporting />
    </>
  );
}

export function UpperFurnishings() {
  return (
    <>
      <MasterSanctuary />
      <SpaBath />
      <MeditationAlcove />
      <UpperSupporting />
    </>
  );
}
