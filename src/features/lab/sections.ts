import type { IconName } from "@/components/icons";

/** The parts of the Voice Lab. `tab` is the address people already have; the Studio is what /lab opens. */
export const LAB_SECTIONS = [
  { tab: null, href: "/lab", label: "Speech Studio", short: "Studio", icon: "sound" },
  { tab: "compare", href: "/lab?tab=compare", label: "Compare Voices", short: "Compare", icon: "compare" },
  { tab: "listen", href: "/lab?tab=listen", label: "Blind Listening", short: "Blind", icon: "blind" },
  { tab: "study", href: "/lab/study", label: "Listening Study", short: "Study", icon: "headphones" },
  { tab: "results", href: "/lab?tab=results", label: "Results", short: "Results", icon: "results" },
] as const satisfies readonly { tab: string | null; href: string; label: string; short: string; icon: IconName }[];

/** Which section an address opens. Anything unknown opens the Studio. The owner's review belongs to none of them. */
export const sectionOf = (path: string, tab: string | null) => (path === "/lab" ? (LAB_SECTIONS.find((x) => x.tab !== null && x.tab !== "study" && x.tab === tab) ?? LAB_SECTIONS[0]) : null);
