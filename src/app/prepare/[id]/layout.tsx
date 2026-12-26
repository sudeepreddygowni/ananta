import type { ReactNode } from "react";
import { Shell } from "@/features/prepare/Shell";

export default async function Layout({ params, children }: { params: Promise<{ id: string }>; children: ReactNode }) { const { id } = await params; return <Shell key={id} id={id}>{children}</Shell>; }
