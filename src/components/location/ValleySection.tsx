import { project } from "@/data/project";

/**
 * Schematic cross-section of the outlook, drawn on navy: the Narendra Nagar ridge with
 * the site on it (right), the slope falling to the Ganga valley and the town, and ridge
 * lines beyond (left), with sight lines from the site. No heights are drawn to scale;
 * the only figure is the town-average elevation, labelled as such.
 */
export function ValleySection() {
  const site = { x: 664, y: 118 };
  const river = { x: 352, y: 306 };
  const mono = { fontFamily: "var(--font-mono), ui-monospace, monospace" };
  const serif = { fontFamily: "var(--font-cormorant), Georgia, serif" };

  return (
    <figure>
      <svg
        viewBox="0 0 800 380"
        role="img"
        aria-label={`Schematic section of the outlook: the site on the ${project.locality} ridge, the slope falling to the Ganga valley and ${project.city}, and ridge lines beyond. Not to scale.`}
        className="block h-auto w-full"
      >
        {/* Ridges beyond */}
        <path d="M0 196 L60 170 L120 182 L190 140 L250 166 L300 150 L350 188 L420 176 L470 214 L470 380 L0 380 Z" fill="rgba(244,241,234,0.035)" stroke="rgba(244,241,234,0.3)" strokeWidth={1} strokeDasharray="3 5" />
        <path d="M0 236 L80 210 L150 228 L230 204 L300 236 L380 262 L380 380 L0 380 Z" fill="rgba(244,241,234,0.05)" stroke="rgba(244,241,234,0.4)" strokeWidth={1} />

        {/* Valley floor, river and the ridge with the site */}
        <path
          d={`M0 300 L250 296 L320 300 L${river.x - 18} ${river.y} L${river.x - 10} ${river.y + 9} L${river.x + 10} ${river.y + 9} L${river.x + 18} ${river.y} L430 296 L500 270 L560 214 L610 160 L${site.x - 20} ${site.y + 6} L${site.x + 30} ${site.y - 2} L740 110 L800 104 L800 380 L0 380 Z`}
          fill="rgba(244,241,234,0.07)"
          stroke="rgba(244,241,234,0.75)"
          strokeWidth={1}
        />
        <path d={`M${river.x - 10} ${river.y + 9} L${river.x + 10} ${river.y + 9} L${river.x + 18} ${river.y} L${river.x - 18} ${river.y} Z`} fill="#2F3E35" stroke="#8FA394" strokeWidth={1} />

        {/* Sight lines from the site */}
        {[
          { x: 190, y: 140 },
          { x: 300, y: 150 },
          { x: river.x, y: river.y },
        ].map((p, i) => (
          <line key={i} x1={site.x} y1={site.y - 4} x2={p.x} y2={p.y} stroke="#A88B5D" strokeOpacity={i === 2 ? 0.75 : 0.45} strokeDasharray="4 5" />
        ))}

        {/* Site */}
        <rect x={site.x - 6} y={site.y - 16} width={12} height={12} fill="#A88B5D" />
        <line x1={site.x} y1={site.y - 16} x2={site.x} y2={site.y - 52} stroke="#A88B5D" />

        <g fontSize={11} fill="#F4F1EA" style={mono}>
          <text x={site.x + 10} y={site.y - 58} textAnchor="end">
            SUKOON · {project.locality.toUpperCase()}
          </text>
          <text x={site.x + 10} y={site.y - 42} textAnchor="end" fill="#B3AE9F" fontSize={10}>
            {project.elevation.value} {project.elevation.unit}*
          </text>
          <text x={river.x} y={river.y + 30} textAnchor="middle" fill="#B3AE9F">
            Ganga · {project.city}
          </text>
        </g>
        <g fontSize={14} fontStyle="italic" fill="#B3AE9F" style={serif}>
          <text x={24} y={128}>
            Ridges beyond
          </text>
          <text x={470} y={240}>
            The valley
          </text>
          <text x={712} y={92}>
            The ridge
          </text>
        </g>
      </svg>
      <figcaption className="spec mt-4 flex flex-wrap justify-between gap-4 text-[11px] text-stone-muted">
        <span>Schematic section · not to scale</span>
        <span>
          *{project.elevation.qualifier}
        </span>
      </figcaption>
    </figure>
  );
}
