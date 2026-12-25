# 20. Credit management

**Spend so far: about 74.5 credits of the 100 approved,** worked out from the price list on 25 December 2026. About 25.5 remain. Nothing was spent in Phase 05. The dashboard was last read at 1,099.76, after the first four requests, so the real total still needs one look. Prices read 25 December 2026 from [Sarvam pricing](https://docs.sarvam.ai/api/getting-started/pricing), pay-as-you-go plan, excluding GST.

**The owner's allocation:** 100 credits for development and integration, 100 more for TTS research (needs a separate yes), 600 for the product and demonstrations, 300 kept in reserve. Tell the owner at 25, 50, 75 and 90. Stop at 100. The local budget is set to 99 and `npm run db -- status` prints the notice.

## Is one credit one rupee?

**Probably, but not confirmed.** The pricing page describes "₹100 worth of free credits", and the owner received 100 welcome credits. That suggests 1 credit = ₹1. No page we read says so directly, and we do not know whether GST is deducted from credits. The dashboard balance before and after LIVE-00 will settle it. Everything below assumes ₹1.

## Cost of one turn

| Part | Typical | Ceiling |
| --- | --- | --- |
| Saaras, ₹0.49/min | 15 s = ₹0.12 | 28 s = ₹0.23 |
| 105B conversations, ₹10 in / ₹25 out per 1M | 3,000 + 300 tokens = ₹0.04 | 6,000 + 600 = ₹0.08 |
| Bulbul v4 Flash, ₹2 per 1,000 characters | 250 = ₹0.50 | 400 = ₹0.80 |
| Prism, ₹4 per 1M | 3,000 tokens = ₹0.01 | 6,000 = ₹0.02 |
| **Total** | **about ₹0.67** | **about ₹1.13** |

A typical 10-turn session costs about ₹7. A 12-turn session at every ceiling costs about ₹13.5. **Speech output is roughly 70% of the cost**, so reply length is the main lever. Token counts are estimates.

**The latest voice's price is unknown.** Until it is known, latest-voice calls are capped at 20 in total.

## Budget (adjustable)

| Purpose | Credits | Covers |
| --- | --- | --- |
| LIVE-00 smoke test | 10 | About 12 calls |
| Integration and debugging | 150 | About 20 typical sessions |
| Character and feedback tuning, text only | 40 | Over 400 turns without speech |
| Voice Lab | 200 | Core set is about 8,300 characters: ₹17 at ₹2 per 1,000. If the latest voice cost ₹10 per 1,000, the set would cost about ₹63. The rest covers optional sets and mistakes |
| Rehearsals and demo recording | 75 | About 10 sessions |
| Judges and live demo | 300 | 20 sessions at the 15-credit cap; about 40 typical |
| Reserve | 325 | Not touched without the owner's decision |
| **Total** | **1,100** | |

## Limits enforced on the server

Written and tested. Not active, because live mode is off.

**Hard ceiling in code: 800 credits.** `ANANTA_GLOBAL_BUDGET_CREDITS` above that is refused, which keeps 300 of the reported 1,100 in reserve. Research access has its own code and its own pool inside the ceiling.

| Limit | Default |
| --- | --- |
| Whole project | No default: live mode stays off until the owner sets it |
| Each demo access (2 hours) | 30 credits |
| Each conversation, branches included | 15 credits |
| Each request | 2 credits |
| Requests at once | One of each kind for each access, 8 in total |
| Requests a minute | 40 for each access |
| Turns on one path | 10 |
| Recording, text to speech, reply | 28 s, 400 characters, 1,200 characters |
| Output tokens | 600 for a turn, 1,400 for help |
| Automatic retries | None |

Speech to text, chat, feedback, help and speech are counted separately.

## How spending is counted

1. **Estimate high.** Unknown price means no call. Text is counted as half a token per byte, plus the full output allowance.
2. **Reserve.** One database transaction locks the counter, checks every limit and adds the estimate. Two requests at the same instant cannot both take the last credit. The test sends 40 requests together to the real SQL, in an embedded PostgreSQL. A second set of tests opens many real connections to a PostgreSQL server at once, in CI and earlier on a throwaway Neon branch, with the same result.
3. **Call once.**
4. **Settle.** Success is charged from the provider's usage figures. A refused request is given back. A timeout or broken connection stays counted in full, because it may have been billed.
5. **Stop.** A refused key or an empty balance turns live mode off for everyone. Only the owner turns it back on.

If the server dies between steps 2 and 4, the reservation stays counted.

**Avoiding duplicates.** A request ID can be reserved once. Speech is cached in the browser, so replay is free.

## Is Neon needed?

**Yes, before any live call from the public site. Not for the site as it is today.** Vercel runs several copies of the server, and they share no memory. A counter in memory would let each copy spend the whole budget. The limits above need one place that every copy can lock.

- Neon PostgreSQL fits: one small table set, real transactions, no change to the app's design. The SQL is in `db/migrations/0001_usage.sql`.
- The code refuses live mode with a store that is not durable, and there is a test for that.
- **It exists since 25 December 2026:** one free project, no payment method, migrated, with live calls switched off. The address is in `ANANTA_DATABASE_URL` on the owner's machine only. Fourteen tests passed on a throwaway branch of it: parallel reservations, repeated requests, wrong codes, expiry, leaving, limits and the kill switch.
- **The free plan is enough.** Read 25 December 2026 from [Neon's plans](https://neon.com/docs/introduction/plans): no monthly cost, 100 compute hours a month for each project, 1 GB of storage and 5 GB of outgoing traffic. It sleeps after 5 idle minutes, so the first live request after a pause is slower. Our tables hold counters, not conversations.
- If the free allowance runs out, the database stops answering and live requests are refused. That fails safe.
- Use the pooled address. Each reservation is a single statement, so it works with their transaction pooling.
- Local work needs no Neon: `ANANTA_DATABASE_URL=local` counts in a file under `private/`. It is refused on Vercel.

## Controls

| Command | Effect |
| --- | --- |
| `npm run db -- status` | Spent, reserved, and whether live is on |
| `npm run db -- migrate` | Applies new migrations to the database named in the settings |
| `npm run db -- off` / `on` | The kill switch |
| `npm run db -- revoke-all` | Ends every access already given out |

## Dry runs, 25 December 2026

Nothing was sent. `npm run smoke` and `npm run smoke:tts` print these figures.

| Run | Requests | Estimate |
| --- | --- | --- |
| Speech, listening, replies, feedback and help in English, Hindi and Telugu | 11 | 0.938 credits |
| One line from the latest TTS model, 72 characters | 1 | **Unknown price.** 1.944 credits if it costs ₹27 per 1,000 characters, the most that keeps the request under 2 |

## Ledger

| Date | Purpose | Credits, from list prices |
| --- | --- | --- |
| 25 Dec | Integration checks, recordings of real voices, live checks of the scenarios. Detail in the [build log](28-BUILD-LOG.md) | about 74.5 |
| 25 Dec, Phase 05 | None | 0 |

The study's own clips are not included. English, Hindi and mixed need 36 clips and 2,806 characters: 12 clips from Bulbul (about 2.45 credits) and 24 from the latest model (1,580 characters before any delivery directions, at a price we don't know). `npm run corpus` prints the plan, and prints no total until the price is known.

## What this cannot promise

- **Not an exact cap.** Prices are read from a web page, tax is excluded, and 1 credit = ₹1 is assumed. Set the project budget well below the dashboard balance.
- It cannot see spending from other keys, other tools or the Sarvam playground.
- Someone with the demo code can spend up to their limit. The project budget is what bounds the loss.
- Outside controls still matter: a separate key for the deployment, no automatic top-up, and a look at the balance morning and evening. **The fastest stop is revoking the key on the Sarvam dashboard.**

## Approval procedure

Before any live run, state: purpose, number of calls, characters or seconds, estimated credits, and stop condition. The owner replies yes. Afterwards, record estimate and dashboard figure in the [build log](28-BUILD-LOG.md). Stop at 50% of any line for a review, and stop everything if actual spend is more than twice the estimate.
