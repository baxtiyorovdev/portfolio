import { Barlow, JetBrains_Mono } from "next/font/google";

/** Barlow for text, JetBrains Mono for buttons and technical labels. */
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
