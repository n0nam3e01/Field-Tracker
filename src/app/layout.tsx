import type { Metadata, Viewport } from "next";
import { Onest } from "next/font/google";
import "./globals.css";
import { THEME_BOOT_SCRIPT } from "@/lib/theme";
import { LANG_BOOT_SCRIPT } from "@/lib/i18n/boot";

/** One typeface with Russian and Kazakh letters, downloaded at build time and served from our own address. */
const text = Onest({ subsets: ["latin", "cyrillic", "cyrillic-ext"], variable: "--font-text", display: "swap" });

/**
 * Marks a visit that opens on a place (a link, or the last place on this device), so the place form is not drawn and
 * removed again under the reader's finger (page.module.css .picker).
 */
const HAS_PLACE_SCRIPT = `try{var q=location.search||localStorage.getItem("ft:last")||"";if(/(^|[?&])(place|lat)=/.test(q))document.documentElement.setAttribute("data-has-place","")}catch(e){}`;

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
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT + LANG_BOOT_SCRIPT + ";" + HAS_PLACE_SCRIPT }} />
        <link rel="preload" href="/data/points.json" as="fetch" crossOrigin="anonymous" />
      </head>
      <body>{children}</body>
    </html>
  );
}
