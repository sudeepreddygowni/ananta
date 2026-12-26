import { translateSample } from "@/features/check/samples";
import { CheckLanguage } from "@/schemas/check";
import { explainQuestion } from "@/features/scenarios/explanations";
import { SCENARIOS } from "@/features/scenarios/data";
import { OPENING_SETS } from "@/features/scenarios/openings";
import { EXPLAINED_IN, PLAYABLE } from "@/features/languages/registry";
import { ProviderError } from "@/lib/http";
import type { Language } from "@/schemas";
import type { Translator } from "../types";
import { INTERVIEW, OFFER } from "./lines";

type Langs = Partial<Record<Language, string>>;
/** Every string in a set of lines, with the place it stands in. */
const places = (x: unknown, at = ""): [string, string][] => (typeof x === "string" ? [[at, x]] : x && typeof x === "object" ? Object.entries(x).flatMap(([k, v]) => places(v, `${at}/${k}`)) : []);
/** The same line in each language it was written in. */
export const SAME_LINE: [string, Langs][] = (() => {
  const out = new Map<string, Langs>(), add = (key: string, l: Language, text: string) => out.set(key, { ...out.get(key), [l]: text });
  for (const l of PLAYABLE) for (const [name, lines] of [["interview", INTERVIEW[l]], ["offer", OFFER[l]]] as const) for (const [at, text] of places(lines)) add(`${name}${at}`, l, text);
  OPENING_SETS.forEach((set, n) => { for (const [l, text] of Object.entries(set)) add(`opening/${n}`, l as Language, text); });
  for (const s of [SCENARIOS.interview, SCENARIOS.offer]) for (const q of s.questions) for (const l of EXPLAINED_IN) { const { label, tip } = explainQuestion(q, l); add(`label/${s.id}/${q.id}`, l, label); add(`tip/${s.id}/${q.id}`, l, tip); }
  return [...out].filter(([, langs]) => Object.keys(langs).length > 1);
})();

const pattern = (line: string) => line.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replaceAll("{o}", "([\\d.]+)");
/** A line the sample says is one or two written lines side by side. */
function find(text: string, from: Language, to: Language, depth = 0): string | null {
  for (const [, l] of SAME_LINE) {
    const said = l[from], other = l[to], m = said && other ? new RegExp(`^${pattern(said)}(?:\\s+|$)`).exec(text) : null;
    if (!m) continue;
    const here = other!.replaceAll("{o}", m[1] ?? "{o}"), rest = text.slice(m[0].length);
    if (!rest) return here;
    const more = depth < 2 ? find(rest, from, to, depth + 1) : null;
    if (more) return `${here} ${more}`;
  }
  return null;
}

/** No model translates anything here. It looks up lines that were written in both languages, and says so when there is none. */
export const mockTranslator: Translator = {
  translate: async ({ text, from, to, latin }) => {
    const a = CheckLanguage.safeParse(from), b = CheckLanguage.safeParse(to), found = latin ? null : (find(text.trim(), from, to) ?? (a.success && b.success ? translateSample(text, a.data, b.data) : null));
    if (!found) throw new ProviderError("no_translation", "no");
    return found;
  },
};
