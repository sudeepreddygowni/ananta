import type { Metadata } from "next";
import { Suspense } from "react";
import { Lab } from "@/features/lab/Lab";

export const metadata: Metadata = { title: "Voice Lab" };
export default function Page() { return <Suspense><Lab /></Suspense>; }
