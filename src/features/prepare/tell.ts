import type { CallError } from "@/lib/api";

/** What somebody was doing when a live step failed. */
export type Step = "lines" | "hear" | "speak" | "notes" | "help" | "translate" | "talk";
/** What still works without it. Every step has another way on, so nobody is stuck. */
const INSTEAD: Record<Step, string> = {
  lines: "You can write your own below, or pick common ones.", hear: "Read the line aloud the way they would.", speak: "You can type your answer.", notes: "Your answer is saved.",
  help: "What you wrote is still here.", translate: "What you wrote is still here. You can put it in your own words.", talk: "Your preparation is saved.",
};
const WHY: Partial<Record<CallError["code"], string>> = {
  offline: "There was no answer in time. It may still have used credits.", unauthorised: "Live AI has closed. Enter your code to open it again.", budget: "This is as much live AI as one visit gets.",
  live_off: "Live AI is switched off.", no_credits: "Live AI isn't available right now.", rate_limited: "That was a lot at once. Wait a few seconds, then try again.", busy: "The last request is still running. Wait for it to finish.",
  timeout: "It took too long, so we stopped waiting. It may still have used credits.", model_invalid: "What came back wasn't good enough to show.", provider_down: "The AI service didn't answer.",
  refused: "This isn't something we can help you rehearse.", unsupported_language: "This doesn't work in that language yet.", too_large: "That is too long to send. Shorten it a little.",
};
export const tell = (e: Pick<CallError, "code" | "message">, step: Step) => `${WHY[e.code] ?? "That didn't work."} ${INSTEAD[step]}`;
