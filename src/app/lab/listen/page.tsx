import type { Metadata } from "next";
import { Suspense } from "react";
import { Sheet } from "@/features/lab/Sheet";
import { Listen } from "@/features/lab/Listen";

export const metadata: Metadata = { title: "Listening test", robots: { index: false } };
export default function Page() { return <Sheet><Suspense><Listen /></Suspense></Sheet>; }
