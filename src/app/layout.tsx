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
import { getAsset, introCrest } from "@/lib/assets";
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
 * Runs before first paint (Next guide: "Preventing flash before hydration"). It marks JS as
 * available and arms the preloader on the first view of a tab's session (sessionStorage),
 * or on every load with `?preloader=1` for reviews and demos (a preview: the overture always
 * plays in full, however slowly the page hydrates); under reduced motion it never arms. When
 * armed it notes the start time, warms the two crest textures, and sets a failsafe: if React
 * has not taken over by 4.2 s (9 s in a preview), the velvet parts on its own (the parting
 * is pure CSS, and so is the crest reveal that starts by itself at 1.2 s on a slow start).
 * All content is in the HTML regardless, and the preloader is a fixed overlay, so there is
 * no layout shift; without JS it never shows.
 */
const introScript = `(function(){try{var d=document.documentElement;d.setAttribute('data-js','');var k='sukoon:intro';var force=/[?&]preloader=1(?:&|$)/.test(location.search);var calm=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;if(calm||(!force&&sessionStorage.getItem(k))){d.setAttribute('data-intro','seen');return}sessionStorage.setItem(k,'1');d.setAttribute('data-intro','pending');window.__sukoonIntroT0=performance.now();window.__sukoonIntroPreview=force;if(force)d.setAttribute('data-intro-preview','');[${JSON.stringify(introCrest.crest)},${JSON.stringify(introCrest.draw)}].forEach(function(s){var i=new Image();i.decoding='async';i.src=s});setTimeout(function(){if(d.getAttribute('data-intro')==='pending'){d.setAttribute('data-intro-fast','');d.setAttribute('data-intro-played','');d.setAttribute('data-intro','exit');setTimeout(function(){d.removeAttribute('data-intro-fast');d.setAttribute('data-intro','done')},800)}},force?9000:4200)}catch(e){d&&d.setAttribute('data-intro','seen')}})()`;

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
