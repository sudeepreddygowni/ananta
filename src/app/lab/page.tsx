import type { Metadata } from "next";
import { Suspense } from "react";
import { Frame } from "@/features/lab/Frame";
import { Lab } from "@/features/lab/Lab";

export const metadata: Metadata = { title: "Voice Lab" };
export default function Page() { return <Frame><Suspense><Lab /></Suspense></Frame>; }
