# 20. Credit management

**Spent: 80.34 credits. Left: 1,019.66.** Both come from the Sarvam dashboard on 25 December 2026, about 20:44 IST, and they add up to the 1,100 we were given. The app's own counter shows 81.635. It is a little higher because clips from the latest checkpoint of Sarvam's TTS model are counted at a cautious planning price. Prices read 25 December 2026 from [Sarvam pricing](https://docs.sarvam.ai/api/getting-started/pricing), pay-as-you-go plan, excluding GST.

**Approved today:** up to 100 credits for development with released models, counted from the beginning. Tell the owner at 25, 50, 75 and 90. Stop at 100. The local limit is set to 90, so 17.35 can still be spent before it refuses.

**Approved on 25 December 2026, evening. This replaces the paragraph above:**

| Part | Ceiling | Used |
| --- | --- | --- |
| Development and testing | 125 | 79.115. The products added in Phase 06B have used 6.465 of their 20, and each batch needs its own yes |
| Research with the latest checkpoint of Sarvam's TTS model | 75 | 2.52 as counted, at the planning price |
| Reserve | 900 | 0 |

**Changed on 26 December 2026.** The owner moved 40 credits from the reserve to development. Development is now 165, research 75, the reserve 860. This is an internal allocation: every paid batch still needs a manifest and its own yes.

These are ceilings, not targets. No personal money is spent, and credits are never bought.

## Is one credit one rupee?

**Yes, as our own account shows.** The dashboard lists ₹72.65 spent and 1,027.35 credits left out of 1,100. The pricing page describes "₹100 worth of free credits", and the owner received 100 welcome credits. Whether tax is taken from credits can't be told from this, because 5.668 of them can't be traced to a request.

## Cost of one turn

| Part | Typical | Ceiling |
| --- | --- | --- |
| Saaras, ₹0.49/min | 15 s = ₹0.12 | 28 s = ₹0.23 |
| 105B conversations, ₹10 in / ₹25 out per 1M | 3,000 + 300 tokens = ₹0.04 | 6,000 + 600 = ₹0.08 |
| Bulbul v4 Flash, ₹2 per 1,000 characters | 250 = ₹0.50 | 400 = ₹0.80 |
| Prism, ₹4 per 1M | 3,000 tokens = ₹0.01 | 6,000 = ₹0.02 |
| **Total** | **about ₹0.67** | **about ₹1.13** |

A typical 10-turn session costs about ₹7. A 12-turn session at every ceiling costs about ₹13.5. **Speech output is roughly 70% of the cost**, so reply length is the main lever. Token counts are estimates.

**The exact price of the latest checkpoint of Sarvam's TTS model is not confirmed.** The owner approved a planning price of 4 credits per 1,000 characters, twice Bulbul v4 Flash. We state no rate until Sarvam confirms one.

**Phase 06B, at list prices:** a translated line of 60 characters ₹0.12; a CV page ₹1; a 20-second description ₹0.17; writing the questions at most ₹0.08. An interview about your own work costs about ₹1 to ₹2 more than an ordinary one.

## Limits enforced on the server

Written and tested. Not active, because live mode is off.

**Hard ceiling in code: 240 credits,** the sum the owner approved. `ANANTA_GLOBAL_BUDGET_CREDITS` above that is refused, which keeps 860 of the 1,100 in reserve. It was 800 until 26 December 2026. Research access has its own code and its own pool inside the ceiling.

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

**Paid scripts follow the same limits.** Recording, smoke tests and the clip builder reserve from the same counter before every request, through `scripts/meter.mjs`. Without a budget or a database they refuse to start. A test fails if a new script skips this.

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
| `npm run credits` | One ledger: what the dashboard says, what the app recorded, what was worked out afterwards, what is held, and what may still be spent |
| `npm run credits -- --balance=N` | Saves a dashboard reading in `private/` |
| `npm run credits -- --import` | Adds spending from before the counter existed, from `db/history/`. Running it again adds nothing |
| `npm run db -- status` | Spent, reserved, and whether live is on |
| `npm run db -- migrate` | Applies new migrations to the database named in the settings |
| `npm run db -- off` / `on` | The kill switch |
| `npm run db -- revoke-all` | Ends every access already given out |

## Dry runs, 25 December 2026

Nothing was sent. `npm run smoke` and `npm run smoke:tts` print these figures.

| Run | Requests | Estimate |
| --- | --- | --- |
| Speech, listening, replies, feedback and help in English, Hindi and Telugu | 11 | 0.938 credits |
| Phase 06B: 6 translations, 4 invented CVs (5 pages), 3 descriptions, 1 plan, 1 reply, 1 judgement (`npm run smoke -- --ecosystem`) | 16 | 6.188 credits |
| Two Bulbul clips of invented lines, needed by the descriptions | 2 | 0.314 credits |
| Sarvam 105B against an open-weight model (`npm run plans`) | 6 | 0.737 credits |
| **Phase 06B together** | **24** | **7.239 credits at most.** Approved and run on 25 December 2026: 6.46 used, none failed |
| The pilot of the study, 8 clips | 8 | 2.388 credits. Approved and run: 1.20 used, none failed |
| The other 30 clips of the study, 2,190 characters | 30 | 7.036 credits at most. **Not approved** |
| One line from the latest checkpoint of Sarvam's TTS model, 72 characters | 1 | **Unknown price.** 1.944 credits if it costs ₹27 per 1,000 characters, the most that keeps the request under 2 |

## Ledger

| Kind | Credits | Where it comes from |
| --- | --- | --- |
| Recorded one by one | 8.145 | The app's counter |
| Added afterwards: written down at the time | 53.982 | Records of recording runs and checks |
| Added afterwards: measured from the audio | 3.945 | Lengths and characters of files we still have |
| Added afterwards: estimated | 0.910 | Requests known to have happened, at list prices |
| Added afterwards: cannot be traced to a request | 5.668 | The dashboard total minus everything above |
| First request to the latest checkpoint of Sarvam's TTS model, and the 8 pilot clips | 2.52 | Planning price |
| The 24 requests of Phase 06B | 6.465 | List prices and reported usage. The dashboard moved by 6.46 |
| **Total** | **81.635** | The dashboard says 80.34 |

The entries are in `db/history/2026-12-25.json`. An earlier version of this page said about 74.5, which was about 1.9 too high.

Phase 07 has used nothing so far. The study's other clips are not included. English, Hindi and mixed need 36 clips and 2,806 characters: 12 clips from Bulbul (about 2.45 credits) and 24 from the latest model (1,580 characters before any delivery directions, at a price that isn't confirmed). `npm run corpus` prints the plan, and prints no total until the price is known.

## What this cannot promise

- **Not an exact cap.** Prices are read from a web page, and tax is excluded. Set the project budget well below the dashboard balance.
- It cannot see spending from other keys, other tools or the Sarvam playground.
- Someone with the demo code can spend up to their limit. The project budget is what bounds the loss.
- Outside controls still matter: a separate key for the deployment, no automatic top-up, and a look at the balance morning and evening. **The fastest stop is revoking the key on the Sarvam dashboard.**

## Approval procedure

Before any live run, state: purpose, number of calls, characters or seconds, estimated credits, and stop condition. The owner replies yes. Afterwards, record estimate and dashboard figure in the [build log](28-BUILD-LOG.md). Stop at 50% of any line for a review, and stop everything if actual spend is more than twice the estimate.
