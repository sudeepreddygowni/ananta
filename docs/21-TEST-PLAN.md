# 21. Test plan

**Last run, 25 December 2026, Phase 06B:** 739 unit and integration tests and 83 browser tests pass, locally: 73 in Chromium and 10 in WebKit at phone size. CI runs the unit tests, the Chromium tests and, on PostgreSQL, the spending race with separate connections. CI has not run on this branch, because it is not pushed.

**No automated test:** I7 (player). **Dropped:** I3 (repair), because it would spend credits without asking. **Not done by hand:** real microphone, real phones, Safari, Firefox, VoiceOver.

Tools: Vitest for unit and integration, Playwright for end-to-end, axe for accessibility. Automated tests always use mock providers; the browser tests fail on any request that leaves our own server.

## Unit

| ID | Test | Covers |
| --- | --- | --- |
| U1 | Reducer: phases, clamping, endings, for both scenarios | P0-5 |
| U2 | Offer never passes the ceiling, 5% step or three moves, across 1,000 generated sequences | P0-5 |
| U3 | Fork creates a sibling; earlier nodes are deeply equal and frozen | P0-6 |
| U4 | State restored from the parent equals the state reached by replaying from the root | P0-6 |
| U5 | Common ancestor and branch comparison, including forks of forks | P1-1 |
| U6 | Turn parsing: valid, missing field, extra field, wrong type, text around JSON, too long | P0-5 |
| U7 | Evidence: exact, edited spacing, Devanagari in different Unicode forms, invented quote | P0-8 |
| U8 | Judgement threshold at 0.79 and 0.80, and P(yes) below 0.5 | P1-3 |
| U9 | Cost estimate matches the worked figures in document 20 | P0-13 |
| U10 | Access: altered, expired, revoked, wrong generation (`access.test.ts`) | P0-13 |
| U11 | WAV writer and parser agree on duration; false headers rejected | P0-3 |
| U12 | Result calculations and seeded order; same seed gives same order | P0-10 |
| U13 | Latest TTS config: missing, malformed, unknown control rejected | P0-9 |

## Integration (API routes with mocks)

| ID | Test |
| --- | --- |
| I1 | Full turn: transcribe → turn → speech → assess |
| I2 | Every error code in document 09, produced by a fault-injecting mock |
| I4 | Live mode refuses calls when switched off, without a key, or without a token |
| I5 | Session saved, reloaded, exported, deleted (IndexedDB test double) |
| I6 | Logs contain no text from the conversation |
| I8 | Gateway: size, origin, schema, order of checks, one attempt, time limit, visitor leaving, settling, no content in logs (`gateway.test.ts`) |
| I9 | Spending: every limit, duplicates, 40 requests sent together (one database connection, so not truly parallel), stale reservations, kill switch. The same tests run on the in-memory store and on the real SQL in an embedded PostgreSQL (`usage.test.ts`) |
| I10 | Entering, guessing, expiring and leaving live access (`access-route.test.ts`) |
| I11 | Sarvam adapters against documented request and answer shapes, and every failure status (`sarvam.test.ts`) |
| I13 | Delivery mapping, refused markup, length and price with markup counted, no change of voice (`delivery.test.ts`, `tests/unit/api.test.ts`) |
| I14 | The one-request script: sends nothing by default, never twice, keeps a paid answer it cannot read (`smoke.test.ts`) |
| I12 | Languages stay separate and unready ones are refused; answer help (`api.test.ts`, `languages.test.ts`) |
| I15 | File checks: type, pages, locks, size, damaged files (`documentFile.test.ts`). On 137 PDFs from macOS, up to 145 pages, the page count matched the system's own every time |
| I16 | Translation, documents, tickets, descriptions and plans: shapes, one charge, refusals, prices (`ecosystem.test.ts`, `profile.test.ts`) |
| I17 | Comparison of two models and the first paid batch: nothing sent by default, limits hold, the rule for deciding (`trial.test.ts`) |
| I7 | Player: starting B stops A; recording stops playback; object URLs are released |

## End-to-end

| ID | Journey | Covers |
| --- | --- | --- |
| E1 | Choose, configure and start by keyboard only | P0-1 |
| E2 | Five typed turns to an ending, then review | P0-2, P0-5 |
| E3 | Microphone refused, conversation continues by typing | P0-3 |
| E4 | Fake microphone, transcript edited, sent | P0-3, P0-4 |
| E5 | Fork turn 3, both branches present, original unchanged | P0-6, P0-7 |
| E6 | Compare branches; follow evidence to its turn | P0-8, P1-1 |
| E7 | Voice Lab pair, blind trial, export | P0-9, P0-10 |
| E8 | Delete a session; it is gone after reload | P0-12 |
| E9 | Offline fixture journey with the label visible | P0-11 |
| E13 | The browser cannot turn live mode on | P0-13 |
| E14 | Guided first try, explained in Telugu, nothing sent until the person sends it | P0-14, P0-15, P0-16 |
| E18 | An interview in Telugu, to its review | P0-15, P0-17 |
| E4d | Microphone check before a conversation; nothing is sent | P0-3 |
| L1 | Code, consent, a language only a model speaks, every call marked live. Answers written in the test | P0-18 |
| L2 | Access ends: the reply is kept, nothing becomes a fixture, a code carries on | P0-18 |
| L3 | Voice changed mid-conversation; a replay makes no request | P0-18 |
| L4 | Live screens fit and pass axe at 320 and 1440 | P0-18 |
| E15 | Practice helps when asked, and follows the branch | P0-14, P0-16 |
| E16 | Challenge: no help, harder question, still branches and reviews | P0-14 |
| E17 | The character and the person use different languages | P0-15 |
| P1 to P5 | An interview about your own work: from a file, refused files, keyboard only, recorded, deleted | P1-9, P1-10 |
| P6, P7 | Translate a line; none in Challenge until it is over | P1-8 |
| P8 | A conversation saved by an earlier release opens, continues and is reviewed | P0-12 |
| P9 | The new screens fit and pass axe at 320 and 1440 | P1-9 |
| P10, P11 | Real files stay off, consent first, a slow document is found again and sent once | P1-9 |

## Visual check

Screens: landing, scenarios, simulation (idle, recording, thinking, failed), review, compare, lab, listen. Check for sideways scroll, cut text, hidden reply controls, and Devanagari clipping.

Landing artwork: it is drawn, survives a resize, stops off screen, stops with "Pause motion" and with reduced motion, and becomes a still picture without WebGL2. The map answers to pointer, keyboard and list. Passing these tests does not approve a drawing: look at it, still and moving, at the eight sizes.

The results below are automatic checks for sideways scroll and visible reply controls. Screenshots were read at 320, 768, 1024 and 1920. Devanagari clipping has no test.

| Viewport | Result | | Viewport | Result |
| --- | --- | --- | --- | --- |
| 320 × 568 | Passed | | 768 × 1024 | Passed |
| 375 × 667 | Passed | | 1024 × 768 | Passed |
| 390 × 844 | Passed | | 1440 × 900 | Passed |
| 430 × 932 | Passed | | 1920 × 1080 | Passed |

## Accessibility

- axe on every screen: no serious or critical issues.
- By hand: keyboard-only session including a fork; VoiceOver on macOS Safari for one full session; reduced motion; 200% zoom; text spacing; focus never lost after a new turn.
- The graph's outline contains every node, branch and status.

## Manual audio check

Real microphone, one spoken turn per browser in document 08. Record browser, version, device and result. List what was not tested in the README.

## CI

One GitHub Actions workflow on push: install with the lockfile, dependency audit, lint, type check, unit and integration tests, production build and secret scan, with every Chromium browser test in a second job. Independent jobs run in parallel. No live keys in CI.
