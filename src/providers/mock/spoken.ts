import { SCRIPTS } from "@/features/lab/scripts";
import { SAMPLE_PAIR } from "@/features/landing/pair";
import { INTERVIEW_KINDS, openingLine, SCENARIOS } from "@/features/scenarios/data";
import type { Language, Speaker } from "@/schemas";
import { sampleOffers } from "./character";
import { INTERVIEW, OFFER } from "./lines";

const flat = (x: unknown): string[] => (typeof x === "string" ? [x] : Object.values(x as object).flatMap(flat));

/** Everything the sample version can say aloud. The recorder makes these, and a test checks that none is missing. */
export function everythingSpoken(): { text: string; language: Language; speaker: Speaker }[] {
  const out: { text: string; language: Language; speaker: Speaker }[] = [];
  for (const language of Object.keys(INTERVIEW) as (keyof typeof INTERVIEW)[]) for (const speaker of ["one", "two"] as const) {
    // Only the character each scenario starts with has a recorded voice. For the other one, the page says so.
    if (speaker === "one") {
      const who = (id: "interview" | "offer") => SCENARIOS[id].characters.find((c) => c.speaker === speaker)!.id;
      const lines = [...flat(INTERVIEW[language]), ...flat(OFFER[language]).flatMap((t) => (t.includes("{o}") ? sampleOffers().map((o) => t.replace("{o}", String(o))) : [t])),
        ...INTERVIEW_KINDS.map(({ id: kind }) => openingLine({ characterId: who("interview"), language, kind })), openingLine({ characterId: who("offer"), language })];
      out.push(...lines.map((text) => ({ text, language, speaker })));
    }
    out.push(...SCRIPTS.filter((s) => s.language === language).map(({ text }) => ({ text, language, speaker })));
  }
  out.push(...(["one", "two"] as const).map((speaker) => ({ text: SAMPLE_PAIR, language: "en-IN" as const, speaker })));
  return [...new Map(out.map((x) => [JSON.stringify(x), x])).values()];
}
