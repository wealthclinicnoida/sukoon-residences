import { building } from "@/data/residences";

/**
 * Schematic section through the hillside building, valley to the left: the two
 * basements set into the slope, B1 opening to daylight on its valley face with the
 * hydrotherapy terrace cantilevered out, and the grounds terracing down below it.
 * Level heights follow the indicative floor-to-floor figures in residences.ts.
 * Not to scale in plan; for orientation only.
 */
const SCALE = 7.4; // px per metre of height
const BASE = 392; // bottom of B2
const LEFT = 300;
const RIGHT = 590;

const levels = (() => {
  let y = BASE;
  return building.levels.map((l) => {
    const h = l.floorToFloorM * SCALE;
    const box = { id: l.id, use: l.use, top: y - h, bottom: y, h };
    y -= h;
    return box;
  });
})();
const at = (id: string) => levels.find((l) => l.id === id)!;

const LABELS: Record<string, string> = {
  B2: "B2 · Parking, plant, rainwater",
  B1: "B1 · Wellness & Spa Club",
  F1: "F1–F4 · Residences",
  F5: "F5 · Sky Villa penthouses",
};

export function ClubSection() {
  const b1 = at("B1");
  const b2 = at("B2");
  const f1 = at("F1");
  const top = levels[levels.length - 1].top;
  const valleyGround = b1.bottom; // B1 floor meets the valley-side terrace
  const hillGround = f1.bottom; // uphill, the slope reaches F1
  const terraceEnd = LEFT - 92;
  /** Terrace treads stepping down to the valley: [x from, x to, y]. */
  const treads: [number, number, number][] = [
    [170, 232, 410],
    [110, 170, 424],
    [50, 110, 438],
    [0, 50, 452],
  ];
  const mono = { fontFamily: "var(--font-mono), ui-monospace, monospace" };

  return (
    <figure>
      <svg viewBox="0 0 800 470" role="img" aria-label="Schematic section: the building steps into the hillside. Two basements sit in the slope; B1, the Wellness and Spa Club, opens to daylight on its valley side, where the hydrotherapy terrace cantilevers out above the terraced grounds. Five residential floors rise above, with the Sky Villa penthouses on F5." className="block h-auto w-full">
        {/* Slope: hillside to the right, terraced grounds stepping down to the valley on the left */}
        <path
          d={`M${RIGHT} ${hillGround} L800 ${hillGround - 70} L800 470 L0 470 ${treads
            .slice()
            .reverse()
            .map(([x0, x1, y]) => `L${x0} ${y} L${x1} ${y}`)
            .join(" ")} L${LEFT} ${valleyGround} L${LEFT} ${b2.bottom} L${RIGHT} ${b2.bottom} Z`}
          fill="#E8E2D6"
          stroke="#807A64"
          strokeWidth={1}
        />
        {/* Earth hatching against the buried faces */}
        <path d={`M${RIGHT} ${hillGround} L${RIGHT} ${b2.bottom}`} stroke="#807A64" strokeDasharray="2 4" />

        {/* Levels */}
        {levels.map((l) => (
          <g key={l.id}>
            <rect x={LEFT} y={l.top} width={RIGHT - LEFT} height={l.h} fill={l.id === "B1" ? "rgba(47,62,53,0.14)" : l.use === "basement" ? "rgba(128,122,100,0.12)" : "#F4F1EA"} stroke="#161513" strokeOpacity={0.55} strokeWidth={1} />
            <text x={LEFT + 10} y={l.top + l.h / 2 + 4} fontSize={10} fill="#3D3A33" style={mono}>
              {l.id}
            </text>
          </g>
        ))}
        {/* F5 mezzanine line */}
        <line x1={LEFT + 120} y1={top + (at("F5").h * 0.5)} x2={RIGHT} y2={top + at("F5").h * 0.5} stroke="#161513" strokeOpacity={0.35} strokeDasharray="3 3" />

        {/* Hydrotherapy terrace: a slab and water line cantilevered toward the valley */}
        <rect x={terraceEnd} y={valleyGround - 3} width={LEFT - terraceEnd} height={6} fill="#2F3E35" />
        <rect x={terraceEnd + 6} y={valleyGround - 13} width={LEFT - terraceEnd - 16} height={10} fill="rgba(47,62,53,0.28)" stroke="#2F3E35" strokeWidth={1} />
        <line x1={terraceEnd} y1={valleyGround - 13} x2={terraceEnd} y2={valleyGround - 3} stroke="#A88B5D" strokeWidth={2} />

        {/* Daylight into B1 from the valley side */}
        {[0, 1, 2].map((i) => (
          <line key={i} x1={150 + i * 30} y1={b1.top - 80 - i * 12} x2={LEFT - 4} y2={b1.top + 8 + i * 9} stroke="#A88B5D" strokeOpacity={0.55} strokeDasharray="4 5" />
        ))}

        {/* Grounds: orchard trees on the terraces */}
        {treads.map(([x0, x1, y]) => {
          const x = (x0 + x1) / 2;
          return (
            <g key={x0} stroke="#2F3E35" strokeWidth={1} fill="rgba(47,62,53,0.2)">
              <line x1={x} y1={y} x2={x} y2={y - 10} />
              <path d={`M${x - 8} ${y - 8} L${x} ${y - 28} L${x + 8} ${y - 8} Z`} />
            </g>
          );
        })}

        {/* Labels */}
        <g fontSize={10.5} fill="#161513" style={mono}>
          {Object.entries(LABELS).map(([id, label]) => {
            const l = at(id);
            const y = id === "F1" ? (at("F1").bottom + at("F4").top) / 2 : l.top + l.h / 2;
            return (
              <g key={id}>
                <line x1={RIGHT} y1={y} x2={RIGHT + 28} y2={y} stroke="#A88B5D" />
                <text x={RIGHT + 34} y={y + 4}>
                  {label}
                </text>
              </g>
            );
          })}
          <text x={terraceEnd - 4} y={valleyGround - 22} textAnchor="start">
            Hydrotherapy terrace
          </text>
          <text x={14} y={464} fill="#3D3A33">
            Terraced grounds · orchard trail · forest dining
          </text>
          <text x={40} y={b1.top - 112} fill="#8C7148">
            Daylight from the valley
          </text>
        </g>
        <g fontSize={13} fontStyle="italic" fill="#807A64" style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}>
          <text x={20} y={40}>
            Valley
          </text>
          <text x={780} y={40} textAnchor="end">
            Hillside
          </text>
        </g>
      </svg>
      <figcaption className="spec mt-4 flex flex-wrap justify-between gap-4 text-[11px] text-taupe-text">
        <span>Schematic section · not to scale</span>
        <span>Indicative, pending the architect&rsquo;s sections</span>
      </figcaption>
    </figure>
  );
}
