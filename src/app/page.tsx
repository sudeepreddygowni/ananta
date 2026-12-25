import { Atlas } from "@/features/landing/Atlas";
import { Fork } from "@/features/landing/Fork";
import { Hero } from "@/features/landing/Hero";
import { Close, LabBand } from "@/features/landing/Sections";

export default function Home() { return <main id="main" tabIndex={-1}><Hero /><Fork /><Atlas /><LabBand /><Close /></main>; }
