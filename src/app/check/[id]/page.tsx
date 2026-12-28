import type { Metadata } from "next";
import { CheckPage } from "@/features/check/CheckPage";

export const metadata: Metadata = { title: "Say it back" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <CheckPage id={(await params).id} />; }
