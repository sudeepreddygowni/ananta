import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Discover } from "@/features/scenarios/Discover";
import { SCENARIOS } from "@/features/scenarios/data";
import { ScenarioId } from "@/schemas";

export const metadata: Metadata = { title: "Conversations" };
export default async function Page({ searchParams }: { searchParams: Promise<{ scenario?: string | string[] }> }) {
  const asked = ScenarioId.safeParse((await searchParams).scenario); // older links carried the scenario in the query
  if (asked.success && !SCENARIOS[asked.data].hidden) redirect(`/scenarios/${asked.data}`);
  return <Discover />;
}
