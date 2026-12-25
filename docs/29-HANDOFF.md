# 29. Handoff

**Updated:** 25 December 2026. **Phase:** 02.7 complete; the brand is frozen. Phase 03 has not started and needs approval. **Credits used:** 0.

## State

| Item | Value |
| --- | --- |
| Repository | https://github.com/sudeepreddygowni/ananta, public, branch `main` |
| Live site | https://ananta-two.vercel.app, mock mode |
| Last commit with app changes | Phase 02.7. Run `git log -1` for the latest |
| CI | Check with `gh run list` |
| Deployment | Works, by command. Automatic deployment waits for the owner ([22](22-DEPLOYMENT-PLAN.md)) |
| Progress | About 51%, calculated in [24](24-IMPLEMENTATION-PLAN.md) |

The complete interface works on fixtures. Requirement status is in [02](02-PRODUCT-REQUIREMENTS.md) and evidence is in the [build log](28-BUILD-LOG.md).

## Known defects and gaps

- JavaScript on `/` is 12 KB over budget ([13](13-FRONTEND-ARCHITECTURE.md)). Fonts and paint time are within it.
- A few live page loads stalled during heavy testing, cause unknown ([13](13-FRONTEND-ARCHITECTURE.md)). Test the live site gently: many quick requests trigger Vercel's bot check.
- At 320 px wide the character's role wraps onto a second line.
- Short conversations leave a large empty area above the first line on tall screens.
- If a browser blocks storage, conversations cannot be saved, and the planned in-memory fallback is not built.
- Hindi and mixed lines have not been checked by a fluent speaker.
- Untested: real microphone, real phones, Safari, Firefox, VoiceOver, Lighthouse.

## Decisions needed from the owner

| # | Decision | Needed for |
| --- | --- | --- |
| 1 | Connect GitHub to Vercel | Automatic deployment |
| 2 | Approve LIVE-00: about 12 calls, under 10 credits ([20](20-CREDIT-MANAGEMENT.md)) | Phase 03 |
| 3 | Put a Sarvam key in `.env.local`. Never in chat | Phase 03 |
| 4 | Save the latest TTS documentation in `private/`, and its private words, one per line, in `private/terms.txt` | Voice Lab, and a scan that can recognise them |
| 5 | Ask the organiser whether latest TTS audio may be shown in public | Public demo |
| 6 | Choose a licence | Submission |

## Biggest risks

1. Real replies may break the turn format or take too long. The mock never does.
2. The latest TTS model is unknown until its documentation arrives.
3. A public site with a key can be drained by strangers. Build the server budget and demo code (P0-13) **before** any key reaches Vercel.

## Start of every session

```bash
cd ~/Documents/ananta && export PATH="/opt/homebrew/opt/node@24/bin:$PATH" && node -v
```

Expected: `v24.24.0`. Then read `CLAUDE.md` and this file.

## Next task: Phase 03

After decisions 2 and 3, in this order:

1. Build the session token, budget and kill switch, test first (U10, I4). No calls.
2. Write the Sarvam 105B, Saaras and Bulbul adapters behind `src/providers/types.ts`. Test them against recorded shapes from [06](06-SARVAM-INTEGRATION.md). No calls.
3. Add the repair step (I3), then change `src/providers/registry.ts` so live mode is possible.
4. Run LIVE-00 locally. Record the real spend in the build log.
5. Keep the public site in mock mode until steps 1 to 4 pass.

## Read only what you need

| Working on | Read |
| --- | --- |
| Engine, schemas | 07, 09 |
| Recorder, player | 08 |
| Any screen | 12, 14, then 15 |
| Landing artwork | 11, 15, then `src/features/art/useArt.ts` |
| Sarvam adapters | 06, 20 |
| Voice Lab | 16, 18 |
| Tests, release | 21, 22, 19 |
