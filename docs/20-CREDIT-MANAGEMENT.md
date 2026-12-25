# 20. Credit management

**Phase 00 spend: 0 credits.** No authenticated call was made. Prices read 25 December 2026 from [Sarvam pricing](https://docs.sarvam.ai/api/getting-started/pricing), pay-as-you-go plan, excluding GST.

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

| Limit | Value |
| --- | --- |
| Turns per session, forks included | 12 |
| Recording | 28 s |
| Text sent to speech | 400 characters |
| User reply | 1,200 characters |
| Dialogue `max_tokens` | 600 |
| Session budget | 15 credits, estimated **before** each call |
| Calls at once | 1 per session for each route |
| Retries | 1; none for speech synthesis after a timeout |

Each session token is signed and carries a running estimate. Every successful call returns an updated token.

**Avoiding duplicates.** Speech is cached in the browser by a hash of text, voice, language and settings, so replay is free. Buttons are disabled while busy. A request ID stops double submission within one server instance.

## The gap we accept

Without a database, someone with the demo code could replay an old token or start many sessions, and server instances do not share memory. Protection therefore rests on several layers:

1. The public site is fixture-only by default; the code goes to judges only.
2. `ANANTA_LIVE_ENABLED=false` stops all live calls. On Vercel, changing a variable needs a redeploy.
3. **Fastest stop: revoke the deployment key on the Sarvam dashboard.**
4. The credit balance is a hard ceiling: at zero, Sarvam returns 402. Do not enable automatic top-up.
5. The owner checks the balance morning and evening, and after sharing the code.

If this feels too open, the next step is a small key-value store for a global counter. That is a new external service and needs approval.

## Approval procedure

Before any live run, state: purpose, number of calls, characters or seconds, estimated credits, and stop condition. The owner replies yes. Afterwards, record estimate and dashboard figure in the [build log](28-BUILD-LOG.md). Stop at 50% of any line for a review, and stop everything if actual spend is more than twice the estimate.
