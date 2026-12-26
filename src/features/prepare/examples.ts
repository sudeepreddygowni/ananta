import type { Language } from "@/schemas";
import type { Situation, Topic } from "@/schemas/prepare";
import { addTopic, start } from "./preparation";

/** Invented situations, so that somebody can try the whole thing before they write about their own. */
type Example = { id: Exclude<Topic, "other" | "late">; title: string; note: string; days: number } & Pick<Situation, "who" | "want" | "enough" | "facts">;
export const EXAMPLES: Example[] = [
  { id: "raise", title: "A raise you were promised", note: "Your manager, in three days", days: 3, who: "My manager", want: "The raise we agreed on in April", enough: "A fixed date for the decision", facts: ["We agreed in April to look at my pay", "I led the March launch", "Two people joined my team since then"] },
  { id: "leaving", title: "Leaving early", note: "HR, about your notice period", days: 5, who: "HR", want: "To leave after thirty days instead of ninety", enough: "A last day in writing", facts: ["My new job starts on the first of the month", "Asha already knows my two projects", "I have eleven days of leave left"] },
  { id: "more-work", title: "Saying no to more work", note: "A senior colleague, tomorrow", days: 1, who: "A senior colleague", want: "To not take on the second report", enough: "To move the deadline by a week", facts: ["I already have two deadlines this week", "The first report took nine evenings"] },
];

const day = (now: Date, add: number) => { const d = new Date(now); d.setDate(d.getDate() + add); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export const situationOf = (id: Example["id"], language: Language, now = new Date()): Situation => {
  const { who, want, enough, facts, days } = EXAMPLES.find((e) => e.id === id)!;
  return { who, want, enough, facts, dread: null, date: day(now, days), language, topic: id };
};
export const fromExample = (id: Example["id"], language: Language, now = new Date()) => addTopic(start(situationOf(id, language, now), id, now), id);
