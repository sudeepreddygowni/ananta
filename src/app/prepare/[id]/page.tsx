import type { Metadata } from "next";
import { Prepare } from "@/features/prepare/Prepare";

export const metadata: Metadata = { title: "Prepare" };
export default function Page() { return <Prepare />; }
