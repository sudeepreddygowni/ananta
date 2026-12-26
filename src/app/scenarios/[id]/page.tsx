import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CATALOGUE, SCENARIOS } from "@/features/scenarios/data";
import { Setup } from "@/features/scenarios/Setup";
import { ScenarioId } from "@/schemas";

type Props = { params: Promise<{ id: string }> };
/** The ones in the list. A conversation of your own opens from a preparation, so it has no page here. */
const listed = (id: string) => { const x = ScenarioId.safeParse(id); return x.success && !SCENARIOS[x.data].hidden ? x.data : null; };
export const generateStaticParams = () => CATALOGUE.flatMap((c) => c.scenarios.map(({ id }) => ({ id })));
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = listed((await params).id);
  return id ? { title: SCENARIOS[id].title, description: SCENARIOS[id].summary } : {};
}
export default async function Page({ params }: Props) {
  const id = listed((await params).id);
  if (!id) notFound();
  return <Setup key={id} scenarioId={id} />;
}
