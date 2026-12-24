import type { Metadata } from "next";
import { PauseDivider } from "@/components/brand/PauseBrackets";
import { ClosingBand } from "@/components/home/ClosingBand";
import { Hero } from "@/components/home/Hero";
import { LocationBand } from "@/components/home/LocationBand";
import { Manifesto } from "@/components/home/Manifesto";
import { PauseBand } from "@/components/home/PauseBand";
import { Portal } from "@/components/home/Portal";
import { StudioShowcase } from "@/components/home/StudioShowcase";
import { TypologyLedger } from "@/components/home/TypologyLedger";
import { WellnessBand } from "@/components/home/WellnessBand";
import { Reveal } from "@/components/shell/Reveal";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

/** The flagship landing page: nine bands, each a self-contained section. */
export default function Home() {
  return (
    <>
      <Hero />
      <Manifesto />
      <Portal />
      <PauseBand />
      <TypologyLedger />
      <StudioShowcase />
      <WellnessBand />
      <LocationBand />
      <Reveal className="-mt-12 bg-alabaster px-5 pb-24 md:-mt-20 md:px-10">
        <PauseDivider className="mx-auto max-w-[1600px]" />
      </Reveal>
      <ClosingBand />
    </>
  );
}
