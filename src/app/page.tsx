import { Fork } from "@/features/landing/Fork";
import { Hero } from "@/features/landing/Hero";
import { Close, LabBand, MapDemo } from "@/features/landing/Sections";

export default function Home() { return <main id="main" tabIndex={-1}><Hero /><Fork /><MapDemo /><LabBand /><Close /></main>; }
