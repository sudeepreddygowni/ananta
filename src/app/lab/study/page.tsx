import type { Metadata } from "next";
import { Suspense } from "react";
import { Sheet } from "@/features/lab/Sheet";
import { Study } from "@/features/lab/StudyRun";

export const metadata: Metadata = { title: "Listening study", robots: { index: false } };
export default function Page() { return <Sheet><Suspense><Study /></Suspense></Sheet>; }
