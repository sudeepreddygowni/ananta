# 29. Handoff

**Updated:** 25 December 2026. **Phase:** the whole product is built and works on fixtures. The live path is built and switched off. The brand is frozen. **Credits used:** 0.

## State

| Item | Value |
| --- | --- |
| Repository | https://github.com/sudeepreddygowni/ananta, public, branch `main` |
| Live site | https://ananta-two.vercel.app, mock mode |
| Last commit with app changes | Run `git log -1` |
| CI | Check with `gh run list` |
| Deployment | Works, by command. Automatic deployment waits for the owner ([22](22-DEPLOYMENT-PLAN.md)) |
| Progress | About 51%, calculated in [24](24-IMPLEMENTATION-PLAN.md) |

The complete interface works on fixtures, and its live screens pass tests with written answers. Requirement status is in [02](02-PRODUCT-REQUIREMENTS.md) and evidence is in the [build log](28-BUILD-LOG.md).

## Known defects and gaps

- JavaScript on `/` is 12 KB over budget ([13](13-FRONTEND-ARCHITECTURE.md)). Fonts and paint time are within it.
- A few live page loads stalled during heavy testing, cause unknown ([13](13-FRONTEND-ARCHITECTURE.md)). Test the live site gently: many quick requests trigger Vercel's bot check.
- No Sarvam adapter has met the real service ([06](06-SARVAM-INTEGRATION.md) lists what to check).
- Written feedback questions exist in English, Hindi and Telugu. In other languages the review says so and shows English.
- Short conversations leave a large empty area above the first line on tall screens.
- If a browser blocks storage, conversations cannot be saved, and the planned in-memory fallback is not built.
- Hindi, mixed and Telugu text has not been checked by a fluent speaker.
- Untested: real microphone, real phones, Safari, Firefox, VoiceOver, Lighthouse.

## Decisions needed from the owner

| # | Decision | Needed for |
| --- | --- | --- |
| 1 | The latest TTS model's price, or a yes to a ceiling of 2 credits for one request | First real voice |
| 2 | Approve the 11-request run, estimated 0.938 credits | Speech to text, replies, feedback, released voice |
| 3 | Approve live mode on this machine only (`LIVE_SCOPE = "local"`) | A real conversation |
| 4 | Approve a free Neon project ([20](20-CREDIT-MANAGEMENT.md#is-neon-needed)) | Live access on the public site |
| 5 | Read the balance on the dashboard before and after the first run | Real cost |
| 6 | Connect GitHub to Vercel | Automatic deployment |
| 7 | Find a fluent reader for Hindi and Telugu | Submission |
| 8 | Ask the organiser whether latest TTS audio may be shown in public | Public demo |
| 9 | Choose a licence | Submission |

## Biggest risks

1. Real replies may break the turn format or take too long. The mock never does.
2. The latest TTS model has no published price, and access for this account is unconfirmed.
3. A public site with a key can be drained by strangers. The protection is written, but it works only with a shared database. **No key goes to Vercel before that exists.**

## Start of every session

From the project folder:

```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH" && node -v
```

Expected: `v24.24.0`. Then read `CLAUDE.md` and this file.

## Next task: the first real requests

The key and the private configuration are in `.env.local`, and both dry runs work. Nothing here may start without the owner's yes in chat. In this order:

1. Decision 1: `npm run smoke:tts` prints the dry run and the flag that sends it. Send once. Record time, warnings and the dashboard balance.
2. Decision 2: `npm run smoke`, the same way. Fix what it shows. Add what worked to `SMOKE_TESTED` in the language registry, and name the run in the build log.
3. Decision 3: set `LIVE_SCOPE` to `"local"` in a commit that says who approved it, set `ANANTA_DATABASE_URL=local`, run `npm run db -- migrate` and `npm run db -- on`, and hold one real conversation. Measure each step.
4. Decision 4: create the database, apply `db/migrations/`, and repeat the race in `tests/db/` against it.
5. Test the limits on a preview with a very small budget. Only then ask for `LIVE_SCOPE = "all"` and the production settings.
6. Keep the public site on fixtures until all of this passes.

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
| Voice Lab | 16, 18 |
| Tests, release | 21, 22, 19 |
