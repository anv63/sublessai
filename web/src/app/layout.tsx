import type { Metadata, Viewport } from "next";
import { Inter_Tight, IBM_Plex_Sans, JetBrains_Mono } from "next/font/google";
import "lenis/dist/lenis.css";
import "./globals.css";
import { Providers } from "@/components/providers";

const interTight = Inter_Tight({
  variable: "--font-inter-tight",
  subsets: ["latin"],
  weight: ["500", "600"],
  display: "swap",
});

const plex = IBM_Plex_Sans({
  variable: "--font-plex",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://sublessai.tech"),
  title: "SublessAI — Pre-flight quota guard for Claude Code & Codex CLI",
  description:
    "Zero-subscription, local-first AI quota guard. Predict 5-hour and weekly burn before you hit Enter, match tasks to the best model you already own, and kill runaway agent loops via native hooks. No API key required.",
  openGraph: {
    title: "SublessAI — Stop bleeding quota & subscriptions",
    description:
      "Local circuit breaker + pre-flight predictor for Claude Code, Codex CLI and raw API scripts. $0 core. $29 lifetime Pro.",
    url: "https://sublessai.tech",
    siteName: "SublessAI",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#0b0b0c",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${interTight.variable} ${plex.variable} ${jetbrains.variable} antialiased`}
    >
      <body className="min-h-dvh">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
