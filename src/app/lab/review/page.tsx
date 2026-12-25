import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Frame } from "@/features/lab/Frame";
import { OwnerReviewPage } from "@/features/lab/OwnerReview";

export const metadata: Metadata = { title: "Private review", robots: { index: false } };
/** Only for the owner's own machine. A deployed site has no such page, and its server would refuse the answers too. */
export default function Page() {
  if (process.env.VERCEL) notFound();
  return <Frame plain><Suspense><OwnerReviewPage /></Suspense></Frame>;
}
