# 29. Handoff

**Updated:** 25 December 2026, after Phase 06B. **Phase:** the first request to the latest checkpoint of Sarvam's TTS model worked. Translation, interviews about your own work and spoken descriptions are built on fixtures, on the local branch `phase-06b`, and wait for the owner's yes to test them for real and to release them. **Credits:** 72.68 spent, 1,027.32 left, read from the dashboard. See [20](20-CREDIT-MANAGEMENT.md).

## State

| Item | Value |
| --- | --- |
| Repository | https://github.com/sudeepreddygowni/ananta, public, branch `main` |
| Live site | https://ananta-two.vercel.app, mock mode, with prerecorded Bulbul voices |
| Stable release | Phase 05, `6c122aa` |
| Work not yet released | `phase-06b`, local only. How to release it: [22](22-DEPLOYMENT-PLAN.md#releasing-phase-06b) |
| Roll back to | `1f9ad26`, Phase 04.6. Saved browser data still opens there |
| Deployment | Automatic on every push to `main`, without waiting for CI ([22](22-DEPLOYMENT-PLAN.md)) |
| What is verified | [31](31-COMPLETION-MATRIX.md) |

Requirement status is in [02](02-PRODUCT-REQUIREMENTS.md), evidence is in the [build log](28-BUILD-LOG.md) and the [integration checks](../experiments/integration/2026-12-25.md).

## Known defects and gaps

- Scripts on `/` are 7 KB over budget ([13](13-FRONTEND-ARCHITECTURE.md)).
- A few live page loads stalled during heavy testing, cause unknown ([13](13-FRONTEND-ARCHITECTURE.md)). Test the live site gently: many quick requests trigger Vercel's bot check.
- A few real replies in 200 came back unusable, usually empty. None of the latest 57 did. A broken answer that still holds a whole line is now saved. An empty one shows an error, and the person can send again.
- The `__Host-` cookie needs a secure page. Chromium accepts it on localhost. Safari may not.
- Written feedback questions exist in English, Hindi and Telugu. In other languages the review says so and shows English.
- If a browser blocks storage, conversations cannot be saved, and the planned in-memory fallback is not built.
- Hindi, mixed and Telugu text has not been checked by a fluent speaker.
- The sample has a male voice in English for the interview, the offer and the misunderstanding. Other second characters can be read, not heard. A set of lines for one character costs about 1 to 4 credits.
- The nine newest scenarios have run live for one turn each. Their openings in the other 11 languages are drafts that nobody has checked.
- About 93 of the 399 recordings were checked by sending them back through speech to text. No person has listened to all of them.
- Untested: a person speaking into a real microphone, real phones, Safari, Firefox, VoiceOver, Lighthouse.

## Decisions needed from the owner

| # | Decision | Needed for |
| --- | --- | --- |
| 1 | The first paid batch for the new products: 24 requests, at most 7.239 credits ([20](20-CREDIT-MANAGEMENT.md)). It needs migration `0002` on the shared database first | Knowing whether they work |
| 2 | The pilot with the latest checkpoint of Sarvam's TTS model: 8 requests, at most 2.388 credits. Then the rest of the 36 clips | The listening study |
| 3 | Push and release `phase-06b` | The public site |
| 4 | Turn off training in the Sarvam account, and ask Sarvam how long documents are kept | Any real CV |
| 5 | Approve live access on the public site | Judges trying it live |
| 6 | Find a fluent reader for Hindi and Telugu | Submission |
| 7 | Ask the organiser for the exact price, and whether its audio may be shown in public | Exact cost, public demo |
| 8 | Choose a licence | Submission |

## Biggest risks

1. The latest checkpoint of Sarvam's TTS model works for this account, but its clips and its listeners are still missing. The hackathon track depends on them, so they come before anything else.
2. The words and voices have not been judged by fluent people.
3. A public site with a key can be drained by strangers. The protection is written, but it works only with a shared database. The database exists. **No key goes to Vercel until the owner approves public live access.**

## Start of every session

From the project folder:

```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH" && node -v
```

Expected: `v24.24.0`. Then read `CLAUDE.md` and this file.

## Run it live on this machine

The key, the access code and the limits are in `.env.local`. Live calls are switched off in the database between sessions:

```bash
npm run live
```

It builds, allows live calls and serves `http://localhost:3200/scenarios` to this machine only. In another terminal, this copies the access code without showing it:

```bash
npm run live -- --code
```

Use Chrome. Press Ctrl+C in the first terminal to stop, or run `npm run live -- --stop` anywhere. Both switch live calls off. The tests always use fixtures, whatever `.env.local` says.

## Next task

1. **The pilot, then the clips.** After the owner's yes, follow step 3 of the runbook in [16](16-TTS-EXPERIMENT-PROTOCOL.md).
2. **The first batch for the new products**, after its own yes: `npm run smoke -- --ecosystem` and `npm run plans` print it.
3. **Listeners.** Find 5 to 12, among them people fluent in Hindi. They can try `/lab/study` today on the sample clips.
4. **Hands on.** A real microphone, a real phone, Safari.
5. **Public live access** stays off until the owner approves it. The checklist is in [22](22-DEPLOYMENT-PLAN.md).
6. **28 or 29 December:** demo video and submission. The 29th is the last full day.

## Read only what you need

| Working on | Read |
| --- | --- |
| Engine, schemas | 07, 09 |
| Recorder, player | 08 |
| Any screen | 12, 14, then 15 |
| Landing artwork | 11, 15, then `src/features/art/useArt.ts` |
| Sarvam adapters | 06, 20, then `src/providers/sarvam/` |
| Gateway, access, spending | 05, 19, 20, then `src/server/gateway.ts` |
| Languages, hints, feedback wording | 30 |
| Voice Lab | 16, 18, then `src/features/lab/Bench.tsx` |
| Listening study | 16, 17, then `src/features/lab/{questionnaire,corpus,analysis}.ts` |
| Your own work, translation | 05, 06, 19, then `src/features/profile/` and `src/server/documentRoutes.ts` |
| A new scenario | `src/features/scenarios/more.ts` and `samplesMore.ts`, then `npm run record` |
| Tests, release | 21, 22, 19 |
