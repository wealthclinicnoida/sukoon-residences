import { Cormorant_Garamond, Inter, JetBrains_Mono, Montserrat } from "next/font/google";

/** Display serif: editorial headlines and poetic quotes. */
export const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

/** Wide-tracked geometric sans for the SUKOON / RES(I)DENCES / RECLA(I)M lockups (deck-faithful). */
export const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
  display: "swap",
});

/** UI body. */
export const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

/** Specs only: areas, levels, dimensions, Kelvin, bearings, INR. */
export const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-jetbrains",
  display: "swap",
});

export const fontVariables = [cormorant.variable, montserrat.variable, inter.variable, jetbrainsMono.variable].join(" ");
