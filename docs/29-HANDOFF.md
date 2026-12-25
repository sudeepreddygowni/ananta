# 29. Handoff

**Updated:** 25 December 2026. **Phase:** the whole product works with real models on the development machine and on fixtures in public. The brand is frozen. **Credits used:** about 74.5 of the 100 approved for development.

## State

| Item | Value |
| --- | --- |
| Repository | https://github.com/sudeepreddygowni/ananta, public, branch `main` |
| Live site | https://ananta-two.vercel.app, mock mode, with prerecorded Bulbul voices |
| Stable release | `c03eb39`, Phase 04.6. Accepted provisionally: the owner is still testing it by hand. CI passed. Later commits change documents and offline scripts only |
| Roll back to | `84bf556` |
| Deployment | Automatic on every push to `main`, without waiting for CI ([22](22-DEPLOYMENT-PLAN.md)) |
| Progress | 51% before the live work, calculated in [24](24-IMPLEMENTATION-PLAN.md) and not recalculated since |

Requirement status is in [02](02-PRODUCT-REQUIREMENTS.md), evidence is in the [build log](28-BUILD-LOG.md) and the [integration checks](../experiments/integration/2026-12-25.md).

## Known defects and gaps

- JavaScript on `/` is 12 KB over budget ([13](13-FRONTEND-ARCHITECTURE.md)). Fonts and paint time are within it.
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
| 1 | The latest TTS model's price or free allowance, from Sarvam or the organiser | First request to it, and the TTS study |
| 2 | Read the dashboard balance again and compare it with the ledger | Real cost |
| 3 | Approve live access on the public site | Judges trying it live |
| 4 | Find a fluent reader for Hindi and Telugu | Submission |
| 5 | Ask the organiser whether latest TTS audio may be shown in public | Public demo |
| 6 | Choose a licence | Submission |

## Biggest risks

1. The latest TTS model has no published price, and access for this account is unconfirmed. The hackathon track depends on it.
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

Set by the owner on 25 December: no new sprint, no more recordings, and no credits without a specific test that needs them. Fix only what the owner finds.

1. **Fixes** from the owner's testing.
2. **26 December: Sarvam's latest TTS model, expressive speech and real evidence.** Follow the runbook in [16](16-TTS-EXPERIMENT-PROTOCOL.md). It starts with the price, which only the owner can get.
3. Public live access stays off until the owner approves it. The steps are in [22](22-DEPLOYMENT-PLAN.md).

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
| A new scenario | `src/features/scenarios/more.ts` and `samplesMore.ts`, then `npm run record` |
| Tests, release | 21, 22, 19 |
