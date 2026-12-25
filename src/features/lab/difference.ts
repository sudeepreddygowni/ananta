import type { Condition } from "@/schemas";
import { compare } from "./plan";

const list = (x: string[]) => (x.length < 2 ? (x[0] ?? "") : `${x.slice(0, -1).join(", ")} and ${x.at(-1)}`);

/**
 * What a comparison really compares, in words. `fair` is true only when one thing changes, so a difference people hear can be traced to it.
 * Two models are a fair pair only when the same person's voice speaks in both.
 */
export function difference(a: Condition, b: Condition, samePerson = false): { fair: boolean; text: string } {
  const changed = compare(a, b);
  if (!changed.length) return { fair: false, text: "A and B are the same. Change one of them to compare." };
  if (changed.includes("voice")) {
    const others = changed.filter((x) => x !== "voice" && x !== "speaker");
    if (!samePerson) return { fair: false, text: `These are two different speakers, so you are comparing the ${list(["speaker", ...others])} as well as the model.` };
    return others.length ? { fair: false, text: `More than one thing is different: ${list(["the model", ...others.map((x) => `the ${x}`)])}. What you hear could come from any of them.` } : { fair: true, text: "Only the model is different. The same person's voice speaks in both." };
  }
  if (changed.length > 1) return { fair: false, text: `More than one thing is different: ${list(changed.map((x) => `the ${x}`))}. What you hear could come from any of them.` };
  if (changed[0] === "speaker") return { fair: true, text: "Only the speaker is different. Both use the same model, so this compares two people's voices, not two models." };
  return { fair: true, text: `Only the ${changed[0]} is different.` };
}
