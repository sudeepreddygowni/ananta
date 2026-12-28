import type { Metadata } from "next";
import { Start } from "@/features/check/Start";

export const metadata: Metadata = { title: "Say it back", description: "Say what needs to be done. They say it back in their own language. You both see what differs before the work starts." };
export default function Page() { return <Start />; }
