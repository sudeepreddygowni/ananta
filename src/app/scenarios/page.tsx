import type { Metadata } from "next";
import { Setup } from "@/features/scenarios/Setup";

export const metadata: Metadata = { title: "Practise" };
export default async function Page({ searchParams }: { searchParams: Promise<{ scenario?: string | string[] }> }) {
  return <Setup initial={(await searchParams).scenario === "offer" ? "offer" : "interview"} />;
}
