import type { Metadata } from "next";
import { Setup } from "@/features/scenarios/Setup";

export const metadata: Metadata = { title: "Practise" };
export default function Page() { return <Setup />; }
