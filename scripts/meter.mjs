// Permission to spend. Every script that sends a paid request takes it from here, so scripts and the app share one counter, one set of limits and one off switch.
import "./ts-loader.mjs";

const { budgets } = await import("../src/server/config.ts"), { connectStore } = await import("../src/server/deps.ts"), { openMeter } = await import("../src/server/usage/metered.ts");
const stop = (why) => { console.error(`Refused. ${why}`); process.exit(1); };
/** `kind` is "research" for the latest checkpoint of Sarvam's TTS model and the study's clips, and "demo" for development. `runCredits` is what the owner approved for this run. */
export async function meter(name, kind, runCredits) {
  const shares = budgets(process.env) ?? stop("The budget settings are missing or do not fit together. See .env.example.");
  if (!(runCredits > 0)) stop("Give the approved limit, as --max-credits=NUMBER.");
  if (kind === "research" && !shares.researchMilli) stop("Research has no budget yet. The owner approves one, and it goes into ANANTA_RESEARCH_BUDGET_CREDITS.");
  const store = await connectStore(process.env).catch(() => null) ?? stop("The shared counter is not set up, so nothing can be sent.");
  return openMeter({ store, kind, name, budgets: shares, runCredits }).catch(() => stop("The shared counter did not answer, so nothing was sent."));
}
