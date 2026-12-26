import type { Metadata } from "next";
import { Start } from "@/features/prepare/Start";

export const metadata: Metadata = { title: "Prepare", description: "Hear what they might say. Find your answer. Take it with you on one page." };
export default function Page() { return <Start />; }
