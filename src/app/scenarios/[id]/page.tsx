import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SCENARIOS } from "@/features/scenarios/data";
import { Setup } from "@/features/scenarios/Setup";
import { ScenarioId } from "@/schemas";

type Props = { params: Promise<{ id: string }> };
export const generateStaticParams = () => ScenarioId.options.map((id) => ({ id }));
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = ScenarioId.safeParse((await params).id);
  return id.success ? { title: SCENARIOS[id.data].title, description: SCENARIOS[id.data].summary } : {};
}
export default async function Page({ params }: Props) {
  const id = ScenarioId.safeParse((await params).id);
  if (!id.success) notFound();
  return <Setup key={id.data} scenarioId={id.data} />;
}
