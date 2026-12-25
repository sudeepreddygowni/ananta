import type { Metadata } from "next";
import { Sessions } from "@/features/sessions/Sessions";

export const metadata: Metadata = { title: "Your sessions" };
export default function Page() { return <Sessions />; }
