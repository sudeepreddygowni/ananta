# 29. Handoff

**Updated:** 25 December 2026, after the preparation in Phase 06A. **Phase:** the product is functionally complete in sample mode and works live on the development machine. Everything is ready for one request to the latest checkpoint of Sarvam's TTS model, which waits for the owner's yes. **Credits:** 72.65 spent, 1,027.35 left, read from the dashboard. See [20](20-CREDIT-MANAGEMENT.md).

## State

| Item | Value |
| --- | --- |
| Repository | https://github.com/sudeepreddygowni/ananta, public, branch `main` |
| Live site | https://ananta-two.vercel.app, mock mode, with prerecorded Bulbul voices |
| Stable release | Phase 05, `6c122aa` |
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
| 1 | One request to the latest checkpoint of Sarvam's TTS model, at most 2 credits | The first real sound from it |
| 2 | The budget of 125 for development, 75 for research and 900 in reserve | Anything after that request |
| 3 | Approve live access on the public site | Judges trying it live |
| 4 | Find a fluent reader for Hindi and Telugu | Submission |
| 5 | Ask the organiser for the exact price, and whether its audio may be shown in public | Exact cost, public demo |
| 6 | Choose a licence | Submission |

## Biggest risks

1. The latest checkpoint of Sarvam's TTS model has no confirmed price, and only a request can show whether this account has access. The hackathon track depends on it.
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

1. **The first request.** After the owner's yes, follow the runbook in [16](16-TTS-EXPERIMENT-PROTOCOL.md): one request, then the pilot, then all 36 clips, with a separate yes for each.
2. **Listeners.** Find 5 to 12, among them people fluent in Hindi. They can try `/lab/study` today on the sample clips.
3. **Hands on.** A real microphone, a real phone, Safari.
4. **Public live access** stays off until the owner approves it. The checklist is in [22](22-DEPLOYMENT-PLAN.md).
5. **28 or 29 December:** demo video and submission. The 29th is the last full day.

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
| A new scenario | `src/features/scenarios/more.ts` and `samplesMore.ts`, then `npm run record` |
| Tests, release | 21, 22, 19 |
