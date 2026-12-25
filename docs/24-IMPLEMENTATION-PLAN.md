# 24. Implementation plan

Each phase ends with a gate. A phase is finished when its gate passes, not when its time is up. Requirement IDs are defined in [02](02-PRODUCT-REQUIREMENTS.md), test IDs in [21](21-TEST-PLAN.md).

## One change to the proposed order

The proposal builds the landing page first and connects real APIs on day 2. We recommend building **one complete simulation path first**, and running the small LIVE-00 smoke test on the evening of 25 December or early on the 26th. The speech and structured-reply behaviour is our largest unknown, and learning it before the whole interface is finished is cheap. The landing page moves to the end of Phase 02.

**Phases 01 and 02 passed their gates on 25 December.** The landing artwork (4.6) and branch comparison (4.1), planned for Phase 04, and the first deployment (3.6) are also done. Phase 02.6, not in the original plan, redrew the three landing sections on the same day.

## Phase 01: Foundation (25 Dec), done

| # | Task | Output |
| --- | --- | --- |
| 1.1 | Set local Git identity; initialise; commit planning documents | First commit on `main` |
| 1.2 | Scaffold Next.js in place, strict TypeScript, lint, Vitest | Builds and starts |
| 1.3 | Schemas from 09, with tests U6 to U8 | `src/schemas` |
| 1.4 | Engine and both scenario files, U1 to U5 | `src/features/simulation/engine` |
| 1.5 | Provider interfaces, registry, mocks, tone fixtures, fault injection | Mock path works |
| 1.6 | Tokens, type, shell, buttons, fields, notices | One internal page showing each state |

**Gate:** U1 to U8 pass; production build passes; a mock turn runs through the API route.

## Phase 02: Product on fixtures (25 Dec), done

| # | Task | Requirements |
| --- | --- | --- |
| 2.1 | Recorder, WAV conversion, player, waveform | P0-3 |
| 2.2 | Simulation screen, all request states | P0-2, P0-4, P0-5 |
| 2.3 | Persistence, fork, graph, outline | P0-6, P0-7, P0-12 |
| 2.4 | Scenario setup | P0-1 |
| 2.5 | Review with fixture feedback, delete, export | P0-8 |
| 2.6 | Voice Lab: compare and blind trial | P0-9, P0-10 |
| 2.7 | Landing with static drawing; research page (method only) | P0-11 |

**Gate:** E1 to E5, E8 and E9 pass; no serious axe issues; checked at 390 and 1440 px.

## Phase 03A and 03B: Foundation without live calls (25 Dec), done

Gateway, demo access, spending protection, provider contracts, disabled adapters, language registry, onboarding, modes, answer help, scenario and feedback contracts, Voice Lab run plan. Evidence is in the [build log](28-BUILD-LOG.md).

## Phase 03C: Live integration (not approved)

| # | Task |
| --- | --- |
| 3.1 | LIVE-00 smoke test on the owner's machine, after approval |
| 3.2 | Fix whatever LIVE-00 shows about the adapters |
| 3.3 | Create the database, apply the migration, connect the store, after approval |
| 3.4 | Page: enter the code, show live or fixture, send the live headers, live consent text |
| 3.5 | Prism judgements and evidence check with real answers |
| 3.6 | Latest TTS model, once documented |
| 3.7 | Turn live mode on for the deployed site, after approval |

**Gate:** one real five-turn spoken session completed on the deployed site; the limits hold there; actual spend recorded.

## Phase 04: What makes it different (27 Dec)

4.1 Branch comparison (P1-1). 4.2 Clear/unclear feedback (P1-3). 4.3 Character tuning, text only. 4.4 Voice forks (P1-2). 4.5 Freeze scripts; generate the approved S1 set. 4.6 Landing artwork (P1-6), only if everything above is done.

**Gate:** E6 and E7 pass; S1 clips exist; listeners invited.

## Phase 05: Evaluate and harden (28 Dec)

5.1 Listener sessions. 5.2 Analysis and research page (P1-5). 5.3 Security release check. 5.4 All viewports, accessibility, real devices. 5.5 Fix by severity.

**Gate and feature freeze: 28 Dec, 10 PM IST.** After this: fixes, text and documents only.

## Phase 06: Submit (29 Dec)

Follow [27](27-SUBMISSION-CHECKLIST.md). Internal deadline 6 PM IST.

## Weighted progress

| Area | Weight | Change from proposal | Counts when |
| --- | --- | --- | --- |
| Planning and architecture | 10 | None | Documents approved |
| Frontend and design system | 25 | −5: fewer routes, no UI kit | Phase 02 gate |
| Mock workflows and infrastructure | 10 | None | Phase 01 gate |
| Live integrations | 20 | None | Phase 03 gate |
| Branching, comparison, feedback | 15 | +5: this is the core of the product | P0-6 to P0-8, P1-1, P1-3 verified |
| TTS research | 12 | +2: listener work is slow | Results published |
| QA, deployment, submission | 8 | −2: deployment moves earlier | Submission confirmed |

Within an area, count verified requirements divided by planned requirements. **Implemented but unverified work counts as zero.** The proposed 50% on day 1 becomes **up to 45%** (10 + 25 + 10), and only if the Phase 02 gate passes. If it slips to the morning of the 26th, the plan still holds.

**Current: about 51%, on 25 December 2026.** Phase 03A and 03B do not move this number, because the plan gives live integration points only for a real conversation. Nor does the live interface, until a real model answers. P0-14 to P0-18 were added later and are not in the weights.

| Area | Points | Counted |
| --- | --- | --- |
| Planning and architecture | 10 of 10 | Approved |
| Frontend and design system | 22.5 of 25 | 9 of 10 requirements verified: P0-1 to P0-4, P0-7, P0-10 to P0-12, P1-6. Not P0-9 |
| Mock workflows | 10 of 10 | Phase 01 gate |
| Live integrations | 0 of 20 | The foundation is written and tested, but this area counts only real calls |
| Branching, comparison, feedback | 9 of 15 | 3 of 5: P0-6, P0-7, P1-1. Feedback waits for a real model |
| TTS research | 0 of 12 | Tools exist, no results |
| QA, deployment, submission | 0 of 8 | Live site and CI exist, but this counts only on submission |

This measures planned work, not the chance of winning. The hardest part, real speech and a real character, is all ahead.
