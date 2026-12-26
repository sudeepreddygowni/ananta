# ANANTA: project instructions

ANANTA is a voice simulator for rehearsing important conversations, plus a Voice Lab for controlled TTS experiments. It is an entry in the Sarvam AI Year-End Hackathon 2026, Beta Testers track.

**Resume here:** read `docs/29-HANDOFF.md` first, then only the documents your task needs.

## Hard rules

1. **No live Sarvam call without the owner's explicit approval in chat.** Default is `ANANTA_PROVIDER_MODE=mock`. Approved on 26 December 2026: 165 credits in total for development, 75 for research, 860 kept in reserve. This is an allocation, not permission to send: each batch needs its own yes, after a manifest. Paid tests of Mayura, Document AI, Dictate and Token Factory need a yes for each batch, 20 credits at most together. Each request to the latest checkpoint of Sarvam's TTS model needs its own yes, and its audio stays private. Log actual spend in `docs/28-BUILD-LOG.md`. `npm run credits` shows the ledger.
2. **Latest TTS model.** Never write its identifier, documentation URL, parameter names or endpoint in code, docs, commits, logs, fixtures, screenshots or posts. Publicly it is "the latest checkpoint of Sarvam's TTS model". It is configured only through `SARVAM_LATEST_TTS_CONFIG`. Notes about it go in `private/` (ignored by Git).
3. **Fixtures are labelled.** Mock output always shows the "Sample" label in the UI and `source: "fixture"` in data. Never present it as model output. The sample version's voices are real Bulbul recordings, labelled "Prerecorded" with `source: "recorded"`. **Never play a generated tone, or another voice, where speech is expected:** a line without a recording stays silent and says why. After changing a sample line, run `npm run record`.
4. **No fabricated results.** Findings come only from files in `experiments/`. Untested means "untested".
5. **Approval.** Pushing to `sudeepreddygowni/ananta` and deploying its one Vercel project in mock mode were approved on 25 December 2026. Anything else that publishes, creates accounts, provisions services or costs money needs explicit approval.
6. **Git identity is local to this repository.** Never edit global Git config; the global identity belongs to someone else. Check `git config user.email` and `gh auth status` before the first commit and before each push.
7. **Horizon stays outside this repository, unchanged.** Its look is approved as the direction and its principles are reused; its code is not. Keep `docs/10-HORIZON-REFERENCE-AUDIT.md#provenance` true, and never give an older asset a hackathon date.
8. **The brand is frozen.** The Horizon mark, its colours and the hero wordmark change only if the owner asks. See `docs/12-DESIGN-SYSTEM.md`.

Live site, mock mode: https://ananta-two.vercel.app. Vercel project `ananta`; how to deploy is in `docs/22-DEPLOYMENT-PLAN.md`.

## Environment

Homebrew's default `node` is broken. Use the working keg-only Node 24, per shell:

```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
```

Do not symlink libraries, run `brew upgrade`, or edit shell profiles.

## Checks

`npm run check` before every commit, `npm run test:e2e` before every push, `npm run scan -- --history` before publishing. Playwright starts the production build itself, so run `npm run build` first.

**Test in silence.** The owner works on this machine meanwhile. Every automated browser is headless and muted (`tests/unit/silence.test.ts` checks it). Playing, length, seeking and events are checked by code. Never mute the system or the app itself. Ask before any listening test.

## Engineering rules

- Next.js App Router, TypeScript strict, CSS Modules with custom properties. One deployable app; no database.
- The model proposes, the engine decides. State changes go through the pure reducer in `src/features/simulation/engine/`, never straight from model output.
- Every provider sits behind an interface in `src/providers/types.ts` and has a mock. UI code never imports from `src/providers/` or `src/server/`.
- Every provider route is built with `route()` from `src/server/gateway.ts`. Never call a provider around it, and never add an automatic retry: it can spend credits twice. A script that sends paid requests goes through `scripts/meter.mjs`.
- `LIVE_SCOPE` in `src/providers/registry.ts` is `"local"`: the owner approved live calls on this machine only. `"all"` needs a separate yes.
- The owner's review (`/lab/review`) exists only on this machine. Never say which model made what until both blind parts are handed in (`npm run review`), and never fill it in. The other 30 clips stay locked by `notReady()` and `BATCHES`.
- A scenario is data: `src/features/scenarios/` (`more.ts`, `samplesMore.ts`, `briefs.ts`, `questions.ts`). Never add a second engine. `sampledIn()` says which languages its sample has.
- The landing page is the brand and stays as it is. Everything else except the Voice Lab sits inside `AppShell` and follows "Two environments" in `docs/12-DESIGN-SYSTEM.md`.
- The conversation map and the Lab waveforms draw saved turns and real samples only.
- The Voice Lab has its own frame, approved from a measured prototype: `Frame`, or `Sheet` for listeners. Its sections are in `src/features/lab/sections.ts`. A control appears only if `capabilities()` lists it, and `difference()` words what a comparison shows. Blind screens never hint at a model.
- What a language can do is stated only in `src/features/languages/registry.ts`. Never swap an unsupported language for another.
- Speech markup is added only in `src/providers/sarvam/delivery.ts`, from the private configuration. Text from people or models never carries it, and no voice replaces another.
- A personal interview is a job interview with a `plan` (`src/features/profile/`). Only confirmed details reach a model, and `checkPlan()` drops questions with facts nobody gave. Never use a real person's CV. Real files stay refused until `ANANTA_DOCUMENTS_ALLOWED`, which needs the owner's yes.
- Prepare (`src/features/prepare/`) follows its approved prototype. Every change goes through `usePreparation().change`, `refuse()` runs before anything is saved, and a line without a recording stays silent and says why.
- Translate one line, only when asked, and never replace the original.
- Suggested answers never invent facts. Missing facts are written as `[gaps]`, and nothing is sent for the person.
- Validate all model output and all API input with the Zod schemas in `src/schemas/`.
- Conversation nodes are append-only. Branching creates a sibling; it never edits a node.
- Feedback must quote text that exists in the transcript. If the quote is not found, drop the observation.
- Render model text as text. Never use `dangerouslySetInnerHTML`.
- A typed reply always works wherever a spoken reply does.
- Add a dependency only with a one-line reason in the build log.

## Sarvam facts that bite (checked 25 Dec 2026; sources in docs/06)

- Auth header is `api-subscription-key`; a bad key returns 403, no credits returns 402. Do not retry either.
- Speech to text (REST) rejects audio over 30 seconds. We stop at 28.
- Text to speech **ignores unknown fields without an error**. Never infer that a control works because the call succeeded.
- Write Indic words in native script for TTS. Romanised input lowers quality.
- Refuse a call whose price is unknown.
- Mayura can change a meaning: it turned "add one figure" into "add one shape" in Hindi. Use our own wording where we have it, and keep the original in view.
- Models miscount lists they write themselves. Ask them to copy the words, then match.
- **Never use strict `json_schema` with Sarvam 105B.** Half the answers ended in blank lines. Use `json_object` with the schema in the instructions, then validate (`experiments/integration/`).
- `sarvam-105b` reasons by default and can use up `max_tokens` before replying. Always set `max_tokens`.
- `bulbul:v3` and `bulbul:v4-flash` do not share speaker names. Always send `model` and `speaker`.

## Definition of done

A feature is **Verified** only when its acceptance criterion in `docs/02` passes and the evidence (test name or manual check) is in the build log. Otherwise it is **Implemented**.
