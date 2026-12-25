// The owner's private review, on this machine only. Reads files: sends nothing and costs nothing.
//   npm run review              says what is still missing, and gives nothing away
//   npm run review -- --open    after both blind parts are handed in: joins the answers to the keys, and applies the rule for the two planners
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { root } from "./ts-loader.mjs";

const { notReady, openPlans, openVoices } = await import("../src/features/lab/review.ts"), { experimental } = await import("../src/features/lab/corpus.ts");
const { OwnerReview } = await import("../src/schemas/review.ts"), { CorpusKey } = await import("../src/schemas/study.ts"), { verdict } = await import("../src/server/planTrial.ts");
const file = resolve(root, "private/review/owner.json"), json = (f) => JSON.parse(readFileSync(resolve(root, f), "utf8")), review = existsSync(file) ? OwnerReview.parse(json(file)) : null;
const waiting = notReady(experimental("exp-1"), review);
if (!process.argv.includes("--open")) { console.log(JSON.stringify({ recordings: `${review?.voices.answers.length ?? 0} answered${review?.voices.submittedAt ? ", handed in" : ""}`, interviewQuestions: `${review?.plans.answers.length ?? 0} answered${review?.plans.submittedAt ? ", handed in" : ""}`, otherClipsWaitFor: waiting }, null, 1)); process.exit(); }
if (!review?.voices.submittedAt || !review.plans.submittedAt) { console.error("Refused. Both blind parts have to be handed in first, so that neither gives the other away."); process.exit(1); }
const voices = openVoices(review, CorpusKey.parse(json("private/corpora/pilot-1/key.json"))), { rows, key } = json(`private/plans/${review.run}/rows.json`), of = (e) => rows.filter((r) => r.engine === e).map((r) => ({ ms: r.ms ?? Infinity, score: r.score ?? { valid: false, invented: 0, forTheJob: 0, detailsUsed: 0 } }));
const decision = verdict(of("105B"), of("GLM"), openPlans(review, key, "GLM"));
writeFileSync(resolve(root, "private/review/opened.json"), `${JSON.stringify({ voices, plans: review.plans.answers.map((a) => ({ ...a, model: key[a.person][a.chose] })), decision }, null, 1)}\n`);
console.log(JSON.stringify({ preferred: voices?.map((v) => `${v.scriptId}: ${v.preferred}`) ?? "The recordings are not the ones reviewed.", planner: decision, saved: "private/review/opened.json", note: "One person who built this. Not a finding, and never counted in the study." }, null, 1));
