import type { Metadata } from "next";
import Image from "next/image";
import { StoreProbe } from "@/components/smoke/StoreProbe";
import { TextureSwatches } from "@/components/smoke/TextureSwatches";
import { standardConfig, studioRooms, themes, upgradeTotal } from "@/data/customizer";
import { locationNodes } from "@/data/location";
import { project } from "@/data/project";
import { availabilityOf, residentialLevels, typologies, typologyLevelRange, typologyPriceRange, units, levelAvailability } from "@/data/residences";
import { exteriorHotspots, exteriorMoods, tourScenes, viewAnglesTo } from "@/data/tours";
import { wellnessPillars } from "@/data/wellness";
import { logo } from "@/lib/assets";
import { decodeDesign, encodeDesign } from "@/lib/design-code";
import { formatArea, formatBearing, formatCrore, formatDelta, formatLevel } from "@/lib/format";
import { palette } from "@/lib/tokens";

export const metadata: Metadata = {
  title: "Foundation check",
  robots: { index: false, follow: false },
};

const label = "text-label uppercase tracking-label text-taupe-text";

/**
 * Phase 1 smoke test: tokens, fonts, logo, typed data, store and textures.
 * Replaced by the flagship landing page in Phase 2.
 */
export default function FoundationCheck() {
  const inventory = availabilityOf(units);
  const sampleCode = encodeDesign({ ...standardConfig, theme: "japandi-teak", ...themes[0].layers, unitId: "402" });
  const roundTrip = decodeDesign(sampleCode);

  return (
    <main className="mx-auto max-w-[1440px] px-6 py-16 md:px-12">
      <header className="grid gap-10 border-b border-hairline pb-14 md:grid-cols-[1fr_auto] md:items-end">
        <div className="space-y-6">
          <p className={label}>Phase 1 · Foundation check</p>
          <p className="wordmark text-sm">
            {project.wordmark.primary} {project.wordmark.secondary}
          </p>
          <h1 className="font-display text-display font-light tracking-display">{project.lines.hero}</h1>
          <p className="max-w-xl text-ink-muted">{project.disclaimer}</p>
        </div>
        <Image src={logo.navy.src} width={logo.navy.width} height={logo.navy.height} alt={logo.navy.alt} className="h-auto w-44" priority />
      </header>

      <section className="grid gap-10 border-b border-hairline py-14 md:grid-cols-2">
        <div className="space-y-4">
          <h2 className={label}>Palette</h2>
          <ul className="grid grid-cols-2 gap-px border border-hairline bg-hairline sm:grid-cols-3">
            {Object.entries(palette).map(([name, hex]) => (
              <li key={name} className="bg-alabaster p-3">
                <span className="mb-2 block h-10 border border-hairline" style={{ backgroundColor: hex }} />
                <span className="block text-xs">{name}</span>
                <span className="spec block text-[11px] text-taupe-text">{hex}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-6">
          <h2 className={label}>Typography</h2>
          <p className="font-display text-headline font-light italic">{project.lines.manifesto}</p>
          <p className="wordmark text-lg">
            {project.lines.tourInvite.lead} <span className="tracking-label text-sm text-taupe-text">{project.lines.tourInvite.sub}</span>
          </p>
          <p className="max-w-md text-sm leading-relaxed">Inter for interface and body copy: crisp, quiet and readable at small sizes on limestone and navy grounds.</p>
          <p className="spec text-sm">1,447 sq.ft. · L04 · 2700K · {formatBearing(20)} · {formatCrore(21200000)}</p>
        </div>
      </section>

      <section className="grid gap-10 border-b border-hairline py-14 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-4">
          <h2 className={label}>Typologies (computed from plans)</h2>
          <table className="w-full text-left text-sm">
            <thead className="text-taupe-text">
              <tr className="border-b border-hairline">
                <th className="py-2 font-normal">Residence</th>
                <th className="py-2 font-normal">Carpet</th>
                <th className="py-2 font-normal">Deck</th>
                <th className="py-2 font-normal">Levels</th>
                <th className="py-2 font-normal">Indicative</th>
              </tr>
            </thead>
            <tbody>
              {typologies.map((t) => {
                const [lo, hi] = typologyPriceRange(t.id);
                const [l0, l1] = typologyLevelRange(t.id);
                return (
                  <tr key={t.id} className="border-b border-hairline">
                    <td className="py-2">
                      {t.bhkLabel} · <span className="font-display text-lg">{t.name}</span>
                    </td>
                    <td className="spec py-2">{formatArea(t.carpetSqft)}</td>
                    <td className="spec py-2">{formatArea(t.deckSqft)}</td>
                    <td className="spec py-2">
                      L{formatLevel(l0)}–L{formatLevel(l1)}
                    </td>
                    <td className="spec py-2">
                      {formatCrore(lo)} – {formatCrore(hi)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="space-y-4">
          <h2 className={label}>Inventory</h2>
          <p className="spec text-sm">
            {inventory.total} homes · {inventory.available} available · {inventory.reserved} reserved · {inventory.privateRelease} private · {inventory.sold} sold
          </p>
          <ul className="spec space-y-1 text-xs">
            {residentialLevels.map((l) => {
              const a = levelAvailability(l.id);
              return (
                <li key={l.id} className="flex justify-between border-b border-hairline py-1">
                  <span>{l.label}</span>
                  <span className="text-taupe-text">{a.available ? `${a.available} free` : "Sold out"}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="grid gap-10 border-b border-hairline py-14 md:grid-cols-3">
        <div className="space-y-3">
          <h2 className={label}>Tour scenes</h2>
          <ul className="space-y-2 text-sm">
            {tourScenes.map((s) => (
              <li key={s.id}>
                {s.name}
                <span className="spec block text-[11px] text-taupe-text">
                  {s.portals.map((p) => `${p.to} ${formatBearing(viewAnglesTo(s, p.door).yaw)}`).join(" · ")}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-3">
          <h2 className={label}>Studio rooms & themes</h2>
          <ul className="spec space-y-1 text-xs">
            {studioRooms.map((r) => (
              <li key={r.id}>
                {r.name}: floor {r.floorAreaSqft} · wall {r.wallAreaSqft} sq.ft.
              </li>
            ))}
          </ul>
          <ul className="spec space-y-1 text-xs text-taupe-text">
            {themes.map((t) => (
              <li key={t.id}>
                {t.name}: {formatDelta(upgradeTotal({ ...standardConfig, ...t.layers, theme: t.id }))}
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-3">
          <h2 className={label}>Exterior, wellness, location</h2>
          <p className="spec text-xs">
            {exteriorMoods.length} moods · {exteriorHotspots.length} hotspots · {wellnessPillars.length} pillars · {locationNodes.length} nodes
          </p>
          <p className="spec text-xs break-all">
            Share code {sampleCode} → {roundTrip ? "decodes" : "FAILS"}
          </p>
        </div>
      </section>

      <section className="border-b border-hairline py-14">
        <h2 className={`${label} mb-6`}>Procedural materials (live in this browser)</h2>
        <TextureSwatches />
      </section>

      <section data-tone="navy" className="-mx-6 grid gap-10 px-6 py-16 md:-mx-12 md:grid-cols-[auto_1fr] md:px-12">
        <Image src={logo.gold.src} width={logo.gold.width} height={logo.gold.height} alt={logo.gold.alt} className="h-auto w-44" />
        <div className="space-y-4">
          <h2 className="text-label uppercase tracking-label text-stone-muted">Store probe (navy band)</h2>
          <StoreProbe />
        </div>
      </section>
    </main>
  );
}
