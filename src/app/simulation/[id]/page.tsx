import type { Metadata } from "next";
import { Simulation } from "@/features/simulation/Simulation";

export const metadata: Metadata = { title: "Conversation" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <Simulation id={(await params).id} />; }
