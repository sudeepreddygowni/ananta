import { plainText } from "@/lib/markup";
import type { DetailKind } from "@/schemas";
import { MAX_DETAILS, type Found } from "@/schemas/profile";

/** What an interview needs to know about someone, and nothing else. */
export const KINDS: { id: DetailKind; label: string; many: string; example: string }[] = [
  { id: "role", label: "Role", many: "Roles", example: "Support engineer, Chandpur Telecom" }, { id: "project", label: "Project", many: "Projects", example: "Complaints dashboard for the night shift" },
  { id: "result", label: "Result", many: "Results", example: "Cut the weekly report from 6 hours to 20 minutes" }, { id: "skill", label: "Skill", many: "Skills", example: "SQL and spreadsheets" }, { id: "education", label: "Education", many: "Education", example: "BSc Statistics" },
];
/** Below this the reader was not sure, so the page asks the person to look. */
export const SURE = 0.8;

/** Contact details, birth dates and family details have no place in an interview, so they are dropped even when a reader returns them. */
const PRIVATE = /\S+@\S+\.\S+|\+\d[\d\s()-]{8,}\d|(?<!\d)[6-9]\d{4}[\s-]?\d{5}(?!\d)|\d{10,}|\b(?:born|d\.?o\.?b|date of birth|marital status|religion|caste|passport|aadhaar)\b|(?:father|mother|husband|wife)['’]?s name/i;

export const isPrivate = (text: string) => PRIVATE.test(text);
/** A pasted job description often ends with a recruiter's address and number. */
export const withoutContacts = (text: string) => text.replace(/\S+@\S+\.\S+|(?:\+\d{1,3}[\s-]?)?\d[\d\s()-]{8,}\d/g, "").trim();

/** Cleans what a reader found: one plain line each, nothing private. The same words are kept once, under the first heading, even when a reader puts them in another order. */
export function tidy(found: Found[]): Found[] {
  const seen = new Set<string>();
  return found.flatMap((f) => {
    const text = plainText(f.text).slice(0, 200).trim(), key = /\d/.test(text) ? text.toLowerCase() : (text.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? [text]).sort().join(" ");
    if (!text || PRIVATE.test(text) || seen.has(key)) return [];
    seen.add(key);
    return [{ ...f, text }];
  }).slice(0, MAX_DETAILS);
}
