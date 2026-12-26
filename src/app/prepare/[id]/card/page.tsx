import type { Metadata } from "next";
import { CardSheet } from "@/features/prepare/CardSheet";

export const metadata: Metadata = { title: "Your card" };
export default function Page() { return <CardSheet />; }
