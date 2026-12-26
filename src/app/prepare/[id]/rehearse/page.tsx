import type { Metadata } from "next";
import { Suspense } from "react";
import { Rehearse } from "@/features/prepare/Rehearse";

export const metadata: Metadata = { title: "Rehearse" };
export default function Page() { return <Suspense><Rehearse /></Suspense>; }
