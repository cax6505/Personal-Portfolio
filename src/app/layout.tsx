import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { CommandMenu } from "@/components/command-menu";
import { SiteHeader, StopRail } from "@/components/site-header";
import { WorldStage } from "@/components/world-stage";
import "./globals.css";

const display = localFont({
  src: "../fonts/RobotoSerif-ExtraCondensed.woff2",
  weight: "560",
  variable: "--font-display",
  fallback: ["Georgia", "serif"],
});
const text = localFont({
  src: "../fonts/InstrumentSans-Variable.woff2",
  weight: "400 700",
  variable: "--font-text",
  fallback: ["system-ui", "sans-serif"],
});

const SITE = "https://personal-portfolio-charanadithya.vercel.app";
const title = "Charan Adithya, product engineer and AI/ML developer";
const description =
  "The work of Charan Adithya, a CS and AI student building real-time web apps, natural language search, computer vision and LLM infrastructure. Each project has a 3D world of its own.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: title, template: "%s, Charan Adithya" },
  description,
  authors: [{ name: "Charan Adithya" }],
  creator: "Charan Adithya",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE,
    title,
    description,
    siteName: "Charan Adithya",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "The name Charan Adithya in giant letters standing in a mountain lake" }],
  },
  twitter: { card: "summary_large_image", title, description, images: ["/og.jpg"] },
};

export const viewport: Viewport = {
  themeColor: "#2f7f98",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable}`} data-scroll-behavior="smooth" suppressHydrationWarning>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <noscript>
          <style>{`.loader{display:none!important}.stop{--v:1!important}.world-title{position:static!important;width:auto!important;height:auto!important;clip-path:none!important}`}</style>
        </noscript>
        <WorldStage />
        <SiteHeader />
        <StopRail />
        <main id="main">{children}</main>
        <CommandMenu />
      </body>
    </html>
  );
}
