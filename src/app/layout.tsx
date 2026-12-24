import type { Metadata, Viewport } from "next";
import { StoreHydration } from "@/components/providers/StoreHydration";
import { project, siteUrl } from "@/data/project";
import { fontVariables } from "@/lib/fonts";
import { palette } from "@/lib/tokens";
import "./globals.css";

const description = `${project.lines.hero} ${project.positioning} in ${project.city}: residences, a 360° tour of the show villa and a live decor studio.`;

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: {
    default: `${project.plainName} · ${project.positioning}, ${project.city}`,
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
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: palette.navyDeep,
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${fontVariables} h-full`}>
      <body className="mineral-grain min-h-full">
        <StoreHydration />
        {children}
      </body>
    </html>
  );
}
