import type { Metadata, Viewport } from "next";
import { Onest } from "next/font/google";
import "./globals.css";
import { THEME_BOOT_SCRIPT } from "@/lib/theme";
import { LANG_BOOT_SCRIPT } from "@/lib/i18n/boot";

/** One typeface with Russian and Kazakh letters, downloaded at build time and served from our own address. */
const text = Onest({ subsets: ["latin", "cyrillic", "cyrillic-ext"], variable: "--font-text", display: "swap" });

export const metadata: Metadata = {
  title: "Field Tracker",
  description: "Каким был сезон у вашего села, что там успевает вырасти и когда сеять. По данным NASA с 1981 года, север Казахстана.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: the boot scripts set lang and data-theme before React hydrates.
    <html lang="ru" className={text.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT + LANG_BOOT_SCRIPT }} />
        <link rel="preload" href="/data/points.json" as="fetch" crossOrigin="anonymous" />
      </head>
      <body>{children}</body>
    </html>
  );
}
