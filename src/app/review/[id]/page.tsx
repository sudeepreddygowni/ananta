import type { Metadata } from "next";
import { Review } from "@/features/review/Review";

export const metadata: Metadata = { title: "Review" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <Review id={(await params).id} />; }
