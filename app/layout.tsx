import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Cormorant_Garamond } from "next/font/google";
import { loadSettings } from "@/lib/data";
import "./globals.css";

// Both fonts ship full Vietnamese coverage (the `vietnamese` subset holds the
// precomposed letters with stacked diacritics such as ặ, ữ, ố; `latin-ext` holds đ, ơ, ư).
const serif = Cormorant_Garamond({
  subsets: ["latin", "latin-ext", "vietnamese"],
  weight: ["500", "600"],
  display: "swap",
  variable: "--font-serif",
});

const sans = Be_Vietnam_Pro({
  subsets: ["latin", "latin-ext", "vietnamese"],
  weight: ["300", "400", "500"],
  display: "swap",
  variable: "--font-sans",
});

/** Title of pages that don't set their own, such as the 404 page. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await loadSettings()).settings.page_title };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
  colorScheme: "light",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" data-scroll-behavior="smooth" className={`${serif.variable} ${sans.variable}`}>
      <body>{children}</body>
    </html>
  );
}
