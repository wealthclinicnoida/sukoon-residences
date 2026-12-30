import type { Metadata } from "next";
import { PauseDivider } from "@/components/brand/PauseBrackets";
import { ClosingBand } from "@/components/home/ClosingBand";
import { Hero } from "@/components/home/Hero";
import { LocationBand } from "@/components/home/LocationBand";
import { Manifesto } from "@/components/home/Manifesto";
import { PauseBand } from "@/components/home/PauseBand";
import { Portal } from "@/components/home/Portal";
import { StudioShowcase } from "@/components/home/StudioShowcase";
import { TheView } from "@/components/home/TheView";
import { TypologyLedger } from "@/components/home/TypologyLedger";
import { WellnessBand } from "@/components/home/WellnessBand";
import { EditorialTicker, type TickerItem } from "@/components/motion/EditorialTicker";
import { ScrollChapterRail, type Chapter } from "@/components/motion/ScrollChapterRail";
import { Reveal } from "@/components/shell/Reveal";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const ticker: TickerItem[] = [
  { text: "SUKOON RES(I)DENCES", spoken: "Sukoon Residences" },
  { text: "NARENDRA NAGAR" },
  { text: "RISHIKESH" },
  { text: "2B + 5F", spoken: "Two basements and five floors" },
  { text: "PANORAMIC VALLEY VIEW" },
  { text: "BOUNDLESS SPACE. GROUNDED SOUL." },
];

/** Element ids match each band's section; tone keeps the fixed rail legible over its ground. */
const chapters: Chapter[] = [
  { id: "hero", index: "00", label: "Hero", tone: "dark" },
  { id: "the-view", index: "01", label: "The View", tone: "dark" },
  { id: "manifesto", index: "02", label: "Manifesto", tone: "light" },
  { id: "portal", index: "03", label: "360° Tour", tone: "dark" },
  { id: "pause", index: "04", label: "Pause", tone: "dark" },
  { id: "residences", index: "05", label: "Residences", tone: "dark" },
  { id: "studio", index: "06", label: "Studio", tone: "light" },
  { id: "wellness", index: "07", label: "Wellness", tone: "dark" },
  { id: "location", index: "08", label: "Location", tone: "dark" },
  { id: "visit", index: "09", label: "Visit", tone: "dark" },
];

/**
 * The flagship landing page: the hero, an editorial ticker, the view (band 1.5), then the
 * original nine-band flow, each a self-contained section, with a chapter rail on wide
 * screens.
 */
export default function Home() {
  return (
    <>
      <ScrollChapterRail chapters={chapters} />
      <Hero />
      <EditorialTicker items={ticker} label="Sukoon Residences at a glance" />
      <TheView />
      <Manifesto />
      <Portal />
      <PauseBand />
      <TypologyLedger />
      <StudioShowcase />
      <WellnessBand />
      <LocationBand />
      <div data-tone="navy" className="bg-navy-deep">
        <Reveal className="-mt-12 px-5 pb-20 md:-mt-20 md:px-10">
          <PauseDivider className="mx-auto max-w-[1600px]" />
        </Reveal>
      </div>
      <ClosingBand />
    </>
  );
}
