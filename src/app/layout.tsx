import type { Metadata, Viewport } from "next";
import { Inter_Tight, JetBrains_Mono } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import "./globals.css";

const sans = Inter_Tight({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://ananta-two.vercel.app"),
  title: { default: "Ananta: experience the conversation before it happens", template: "%s · Ananta" },
  description: "Practise the conversations that matter: interviews, negotiations, vivas, pitches and hard talks. Go back to any turn, answer differently, and compare what happens.",
  openGraph: { siteName: "Ananta", type: "website" },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#f2f1eb" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
