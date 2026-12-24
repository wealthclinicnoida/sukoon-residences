import type { Metadata, Viewport } from "next";
import { StoreHydration } from "@/components/providers/StoreHydration";
import { CommandPalette } from "@/components/shell/CommandPalette";
import { CustomCursor } from "@/components/shell/CustomCursor";
import { FooterGate } from "@/components/shell/FooterGate";
import { MotionProvider } from "@/components/shell/MotionProvider";
import { Preloader } from "@/components/shell/Preloader";
import { SavedDrawer } from "@/components/shell/SavedDrawer";
import { SiteFooter } from "@/components/shell/SiteFooter";
import { SiteHeader } from "@/components/shell/SiteHeader";
import { SmoothScroll } from "@/components/shell/SmoothScroll";
import { project, siteUrl } from "@/data/project";
import { getAsset } from "@/lib/assets";
import { buildCommandItems } from "@/lib/command-items";
import { fontVariables } from "@/lib/fonts";
import { palette } from "@/lib/tokens";
import "./globals.css";

const description = `${project.lines.hero} ${project.positioning} in ${project.locality}, ${project.city}: ${project.configuration.value} residences facing a panoramic valley, river and Himalayan ridge view, with a 360° tour of the show villa and a live decor studio.`;
const og = getAsset("og-default");

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: {
    default: `${project.plainName} · ${project.positioning}, ${project.locality} · ${project.city}`,
    template: `%s · ${project.plainName}`,
  },
  description,
  applicationName: project.plainName,
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: project.plainName,
    title: `${project.plainName} · ${project.lines.hero}`,
    description,
    // Picked up automatically once the og-default slot has a file (src/lib/assets.ts).
    ...(og.src ? { images: [{ url: og.src, width: 1200, height: 630, alt: og.alt }] } : {}),
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: palette.navyDeep,
  colorScheme: "light",
};

/**
 * Runs before first paint (Next guide: "Preventing flash before hydration"). It marks
 * JS as available and records whether this tab has already seen the intro, so the
 * preloader plays once per session and never flashes on reload. All content is in the
 * HTML regardless, and the preloader is a fixed overlay, so there is no layout shift.
 */
const introScript = `(function(){try{var d=document.documentElement;d.setAttribute('data-js','');var k='sukoon:intro';if(sessionStorage.getItem(k)){d.setAttribute('data-intro','seen')}else{sessionStorage.setItem(k,'1')}}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${fontVariables} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: introScript }} />
      </head>
      <body className="mineral-grain min-h-full">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Preloader />
        <StoreHydration />
        <SmoothScroll />
        <MotionProvider>
          <SiteHeader />
          <main id="main" tabIndex={-1}>
            {children}
          </main>
          <FooterGate>
            <SiteFooter />
          </FooterGate>
          <CommandPalette items={buildCommandItems()} />
          <SavedDrawer />
        </MotionProvider>
        <CustomCursor />
      </body>
    </html>
  );
}
