import { Barlow, JetBrains_Mono, Manrope } from "next/font/google";

/** Public site: Barlow for text, JetBrains Mono for buttons and technical labels. */
const barlow = Barlow({
  subsets: ["latin"],
  variable: "--font-barlow",
  display: "swap",
  weight: ["500", "600", "700"],
});
const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono-site",
  display: "swap",
  weight: ["500"],
});
export const siteFonts = `${barlow.variable} ${mono.variable}`;

/** Admin panel. Not preloaded: public pages never use it. */
const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
  weight: ["400", "500", "600", "700"],
  preload: false,
});
export const adminFont = manrope.variable;
