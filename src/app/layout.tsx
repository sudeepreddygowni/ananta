import type { Metadata, Viewport } from "next";
import { Anek_Devanagari, Inter_Tight, JetBrains_Mono } from "next/font/google";
import { Header } from "@/components/Header";
import "./globals.css";

const sans = Inter_Tight({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });
const deva = Anek_Devanagari({ subsets: ["devanagari"], variable: "--font-deva", display: "swap", preload: false });

export const metadata: Metadata = {
  title: { default: "Ananta: experience the conversation before it happens", template: "%s · Ananta" },
  description: "Practise a hard conversation in English or Hindi, go back to any turn, answer differently, and compare what happens.",
};
export const viewport: Viewport = { themeColor: "#f2f1eb" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${deva.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <Header />
        {children}
      </body>
    </html>
  );
}
