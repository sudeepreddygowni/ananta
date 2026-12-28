# 29. Handoff

> Historical milestone. See [ANANTA — One conversation. Many possibilities.](../README.md) for the current product, sample walkthrough and research status.

**Updated:** 26 December 2026, after publishing Release 2 in sample mode. **Phase:** everything free is ready for the listening study, and it waits for the owner's private review. The study's pilot clips are made. Translation, interviews about your own work and spoken descriptions work on fixtures and have answered their first real requests. **Credits:** 80.34 spent, 1,019.66 left, read from the dashboard. See [20](20-CREDIT-MANAGEMENT.md).

**What is done and what is left:** [33](33-PRODUCT-READINESS-AUDIT.md).

## “Say it back”: local branch only

On `say-it-back`, **never pushed**: the owner hasn't decided how the repository is protected. Built with stand-ins, paused for a comparison with existing tools. The two known defects are fixed and eight live text requests were made ([build log](28-BUILD-LOG.md)). The rules are frozen at `5828cef` until people have tried them. Telugu needs work first. The voice journey, the desk comparison and the study with people each need a yes. The plan is private: `private/validation/0-PLAN.md`.

## Prepare

Releases 1 and 2 are live: `/prepare` works without a model on the public site. Release 2 adds live models, on the owner's machine only. It was tested with stand-ins and in one small run with real models (1.974 credits by our count). What was built and decided is in the [build log](28-BUILD-LOG.md). The plan is kept privately on the owner's machine.

| Next | Waits for |
| --- | --- |
| The capability check: 16 requests, at most 3 credits | A fluent reader accepts its mixed line, and three listeners who know both languages |
| Speaking one answer into a real microphone, on this machine only | The owner. About 1 credit is set aside from the 5 approved |
| Reading the Hindi, Telugu and mixed suggested lines | A fluent reader |

## State

| Item | Value |
| --- | --- |
| Repository | https://github.com/sudeepreddygowni/ananta, public, branch `main` |
| Live site | https://ananta-two.vercel.app, mock mode, with prerecorded Bulbul voices |
| Stable release | Release 2 of Prepare, `8c5a5cb`. To go back: Release 1, `52429c0` |
| Roll back to | `814b3f6`, the Voice Lab |
| Deployment | Automatic on every push to `main`, without waiting for CI ([22](22-DEPLOYMENT-PLAN.md)) |
| What is verified | [31](31-COMPLETION-MATRIX.md) |

Requirement status is in [02](02-PRODUCT-REQUIREMENTS.md), evidence is in the [build log](28-BUILD-LOG.md) and the [integration checks](../experiments/integration/2026-12-25.md).

## Known defects and gaps

- Suggested lines can still hint at something nobody said, such as a missed deadline. They are labelled as suggestions, and the person picks.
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
| 1 | The private review at `http://localhost:3200/lab/review`: rate the 8 pilot clips and choose between three pairs of question lists, both blind | The other 30 clips, approved on that condition; whether to add an open-weight model |
| 2 | On the same page, approve every Hindi and mixed line, as someone fluent or with someone fluent | The other 30 clips |
| 4 | Turn off training in the Sarvam account, and ask Sarvam how long documents are kept | Any real CV |
| 5 | Approve live access on the public site | Judges trying it live |
| 6 | Find a fluent reader for Hindi and Telugu, if the owner isn't one | The other 30 clips, submission |
| 7 | Ask the organiser for the exact price, and whether its audio may be shown in public | Exact cost, public demo |
| 8 | Choose a licence | Submission |
| 9 | Whether iCloud may copy this project folder. The project has moved out of Documents. The old copy there is untouched, and iCloud manages it | Keeping experimental audio only on this Mac |

## Biggest risks

1. Sarvam's latest TTS model works for this account, but its clips and its listeners are still missing. The hackathon track depends on them, so they come before anything else.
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

1. **After the owner's review,** and not before: `npm run review` says what is still missing and gives nothing away. When both blind parts are handed in, `npm run review -- --open` joins the answers to the keys and applies the rule for the planners, which was fixed before any request. Write the outcome in the record, whichever way it goes.
2. **The other 30 clips.** `npm run corpus` lists what it is waiting for. The limits, 30 requests and 7.036 credits, are in the program. Then `npm run corpus -- --inspect --play=http://localhost:3200`. The rest is in [32](32-LISTENING-STUDY.md).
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
| Voice Lab | 16, 18, then `src/features/lab/Lab.tsx` |
| Listening study | 16, 17, then `src/features/lab/{questionnaire,corpus,analysis}.ts` |
| Prepare | 12, then `src/features/prepare/`, `src/server/linesRoute.ts` |
| Your own work, translation | 05, 06, 19, then `src/features/profile/` and `src/server/documentRoutes.ts` |
| A new scenario | `src/features/scenarios/more.ts` and `samplesMore.ts`, then `npm run record` |
| Tests, release | 21, 22, 19 |
