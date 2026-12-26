import type { Metadata } from "next";
import type { ReactNode } from "react";
import { siteFonts } from "@/lib/fonts";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return <div className={`admin ${siteFonts}`}>{children}</div>;
}
