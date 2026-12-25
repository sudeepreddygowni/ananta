# 29. Handoff

**Updated:** 25 December 2026. **Phase:** 03A and 03B complete, on fixtures. The brand is frozen. Phase 03C, live integration, needs approval. **Credits used:** 0.

## State

| Item | Value |
| --- | --- |
| Repository | https://github.com/sudeepreddygowni/ananta, public, branch `main` |
| Live site | https://ananta-two.vercel.app, mock mode |
| Last commit with app changes | Phase 03B. Run `git log -1` for the latest |
| CI | Check with `gh run list` |
| Deployment | Works, by command. Automatic deployment waits for the owner ([22](22-DEPLOYMENT-PLAN.md)) |
| Progress | About 51%, calculated in [24](24-IMPLEMENTATION-PLAN.md) |

The complete interface works on fixtures. Requirement status is in [02](02-PRODUCT-REQUIREMENTS.md) and evidence is in the [build log](28-BUILD-LOG.md).

## Known defects and gaps

- JavaScript on `/` is 12 KB over budget ([13](13-FRONTEND-ARCHITECTURE.md)). Fonts and paint time are within it.
- A few live page loads stalled during heavy testing, cause unknown ([13](13-FRONTEND-ARCHITECTURE.md)). Test the live site gently: many quick requests trigger Vercel's bot check.
- Live mode has no page yet: no place to enter a code, and the browser never asks for live.
- The Sarvam adapters have never met the real service ([06](06-SARVAM-INTEGRATION.md) lists what to check).
- At 320 px wide the character's role wraps onto a second line.
- Short conversations leave a large empty area above the first line on tall screens.
- If a browser blocks storage, conversations cannot be saved, and the planned in-memory fallback is not built.
- Hindi, mixed and Telugu text has not been checked by a fluent speaker.
- Untested: real microphone, real phones, Safari, Firefox, VoiceOver, Lighthouse.

## Decisions needed from the owner

| # | Decision | Needed for |
| --- | --- | --- |
| 1 | Connect GitHub to Vercel | Automatic deployment |
| 2 | Approve LIVE-00: about 12 calls, under 10 credits ([20](20-CREDIT-MANAGEMENT.md)) | Phase 03C |
| 3 | Put a Sarvam key in `.env.local`. Never in chat | Phase 03C |
| 3b | Approve a Neon database and its driver package ([20](20-CREDIT-MANAGEMENT.md#is-neon-needed)) | Live mode on the public site |
| 3c | Confirm the balance on the dashboard, and choose the project budget | Live mode |
| 3d | Ask a fluent reader to check the Hindi and Telugu text | Submission |
| 4 | Save the latest TTS documentation in `private/`, and its private words, one per line, in `private/terms.txt` | Voice Lab, and a scan that can recognise them |
| 5 | Ask the organiser whether latest TTS audio may be shown in public | Public demo |
| 6 | Choose a licence | Submission |

## Biggest risks

1. Real replies may break the turn format or take too long. The mock never does.
2. The latest TTS model is unknown until its documentation arrives.
3. A public site with a key can be drained by strangers. The protection is written, but it works only with a shared database. **No key goes to Vercel before that exists.**

## Start of every session

From the project folder:

```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH" && node -v
```

Expected: `v24.24.0`. Then read `CLAUDE.md` and this file.

## Next task: Phase 03C

**Waiting for the owner:** save the private documentation in `private/`, add the API key to `.env.local`, confirm the price and a spending limit. Then fill `private/latest-tts.template.json`, encode it as base64 into `SARVAM_LATEST_TTS_CONFIG`, run `npm run smoke:tts` as a dry run, and ask before the one real request.

Nothing here may start without the owner's yes in chat. In this order:

1. After decisions 2 and 3: run LIVE-00 from a local script that uses the adapters directly, once each. Record the dashboard balance before and after. Fix what it shows.
2. After decision 3b: create the database, apply `db/migrations/0001_usage.sql`, add the driver, and return `postgresStore(...)` from `connectStore` in `src/server/deps.ts`. Repeat the 40-request test there over parallel connections, because the embedded test database has only one. Then turn `live_enabled` on in the database.
3. Set `LIVE_APPROVED` to true in `src/providers/registry.ts`, in a commit that says who approved it.
4. Build the live side of the page: enter a code, show what is live, send `x-ananta-mode`, `idempotency-key` and `x-ananta-conversation`, change the consent text, and mark sessions and turns with their real source.
5. Test the limits on a preview with a very small budget, then set the variables from `.env.example` in Production.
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
