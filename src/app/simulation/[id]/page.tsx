import type { Metadata } from "next";
import { Suspense } from "react";
import { Simulation } from "@/features/simulation/Simulation";

export const metadata: Metadata = { title: "Conversation" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <Suspense><Simulation id={(await params).id} /></Suspense>; }
