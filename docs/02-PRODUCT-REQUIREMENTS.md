# 02. Product requirements

> Historical milestone. See [ANANTA — One conversation. Many possibilities.](../README.md) for the current product, sample walkthrough and research status.

IDs are referenced by the test plan (21) and implementation plan (24).

## Status, 26 December 2026

The tests below run **on fixtures and recorded voices**. Verified means the criterion passed in the named test. What real models did is in the [integration checks](../experiments/integration/2026-12-25.md).

| ID | Status | Evidence or gap |
| --- | --- | --- |
| P0-1 | Verified | E1 |
| P0-2 | Verified, with recorded voices | E2 |
| P0-3 | Verified with a simulated microphone | E3, E4, E4b, E4c. A real microphone is untested |
| P0-4 | Verified, with example transcripts | E4 |
| P0-5 | Implemented | U1, U2 and E2 pass for the engine. Real models held to the rules in the [integration checks](../experiments/integration/2026-12-25.md), a small sample |
| P0-6 | Verified | U3, U4, E5 |
| P0-7 | Verified | E5b |
| P0-8 | Implemented | U7 and E6 pass. Real feedback ran live, but nobody has judged its quality |
| P0-9 | Implemented | E7 and E19 pass with recorded Bulbul voices. Bulbul's one documented control, pace, works live. Controls for Sarvam's latest TTS model are unverified |
| P0-10 | Verified, with recorded voices | U12 checks in `lab.test.ts`, E7 |
| P0-11 | Verified | E9. Needs our own server, but no outside service |
| P0-12 | Verified | I5, E8 |
| P0-13 | Implemented | Limits, reservations, access and the kill switch pass their tests on real SQL. CI repeats the race on PostgreSQL with separate connections. The shared database exists and has served live calls from the development machine. It has never run in production |
| P0-14 | Verified on fixtures | E14, E15, E16 and `scenarios.test.ts`. Interviews also have four kinds: general, first job, internship, behavioural |
| P0-15 | Verified on fixtures | E14, E17, E18 and `languages.test.ts`. Hindi and Telugu wording is unchecked |
| P0-16 | Verified on fixtures | E14, E15, E16 and the answer help tests in `api.test.ts` |
| P0-17 | Verified on fixtures | `summary.test.ts`, E14 |
| P0-18 | Verified with written answers | L1 to L4. The server answers are written in the test. Real models have answered on the development machine |
| P0-19 Catalogue of scenarios | Verified on fixtures | `talks.test.ts`, E20. Nine new ones: English sample, other languages live only. One live turn each |
| P0-20 Workspace: sidebar, sessions, settings, help | Verified | E1, E21, `screens.spec.ts` at eight sizes |
| P0-21 Ratings in the Voice Lab | Verified | `comparison.test.ts`, E7, E19 |
| P0-9, P0-10 The Voice Lab as four clear sections | Verified, with recorded voices and a pretend live server | `difference.test.ts`, `sections.test.ts`, S1 to S18 in `lab.spec.ts` |
| P1-8 Translate one line | Verified on fixtures | P6, P7, `ecosystem.test.ts`. Six real translations: one changed the meaning badly ([record](../experiments/integration/2026-12-25-products.md)) |
| P1-9 Interview about your own work, from a CV | Verified on fixtures | P1, P2, P5, P10, P11, `documentFile.test.ts`, `profile.test.ts`. Four invented CVs were read for real ([record](../experiments/integration/2026-12-25-products.md)). No real person's |
| P1-10 The same without a CV, spoken or typed | Verified on fixtures | P3, P4, `profile.test.ts`. Three short recordings were sorted for real ([record](../experiments/integration/2026-12-25-products.md)) |
| P0-22 Prepare for your own conversation | Verified on fixtures and recorded voices | E50 to E61 in `prepare.spec.ts`, `prepare.test.ts` (unit and storage). Released on 26 December 2026. No person outside the project has used it |
| P0-23 Prepare with live models | Implemented. Answered real requests on 26 December 2026, with a synthetic voice. No person has spoken to it | P1 to P11 in `prepare-live.spec.ts`, `tests/server/prepare.test.ts`, `own.test.ts`. Published in `8c5a5cb`; live models stay off on the public site |
| P1-1 | Verified | U5, E6 |
| P1-2 | Not built | |
| P1-3 | Implemented | U8 passes. Needs real probabilities |
| P1-4, P1-5 | Not started | Need real voices and listeners |
| P1-6 | Verified | The landing sample comes from the real engine and is checked by `sample.test.ts` |
| P1-7 | Not built | Needs real word timestamps |

## P0: the submission fails without these

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| P0-1 | Choose one of two scenarios, plus language, character and difficulty | A keyboard-only user can start a session; choices appear in the session header |
| P0-2 | The character opens and speaks | Audio plays after a user gesture; the words are on screen at the same time |
| P0-3 | Reply by voice or text | Both lead to the same next step; refusing the microphone leaves typing fully usable |
| P0-4 | Edit the transcript before sending | A wrong transcript can be corrected; the node records that it was edited |
| P0-5 | The character adapts and stays consistent | In a 10-turn scripted test, hidden limits never change and no stated fact is contradicted by engine state |
| P0-6 | Return to any turn and answer differently | A new sibling branch appears; the original nodes are byte-identical before and after |
| P0-7 | See the conversation as a graph | Every node is reachable by keyboard and mirrored in a text outline |
| P0-8 | Feedback with evidence | Every observation quotes text found in the transcript and links to its turn |
| P0-9 | Voice Lab: same script, two voices | Both clips keep their text, settings, latency, duration and characters; controls match the verified API only |
| P0-10 | Voice Lab: blind A/B with ratings | Order is randomised, labels stay hidden until submission, results export as JSON and CSV |
| P0-11 | Fixture mode | All flows run with no network and show the Sample label |
| P0-12 | Session deletion and export | Deleting removes nodes and audio from IndexedDB; export opens as valid JSON |
| P0-13 | Credit protection | Turn, length, duration and budget limits are enforced on the server; the kill switch stops live calls |
| P0-14 | Guided, Practice and Challenge | One engine and one configuration; Challenge asks harder questions, and the server refuses help; all three branch and end in a review |
| P0-15 | Separate languages for the conversation and its explanations | A person can practise in English and read hints and feedback in Telugu; a language that is not ready is refused, never replaced |
| P0-16 | Help with an answer | Suggestions are never sent for the person, contain no invented fact, and leave a marked gap where one is needed |
| P0-17 | A useful end | The review names what worked, what to work on and one next exercise, each tied to a turn, with no overall score |
| P0-22 | Prepare for your own conversation | A person describes it, picks lines, answers and compares, and gets a one-page card, by keyboard and on a phone, with no model, and nothing kept outside the browser. A line with no recording stays silent and says why. Notes quote the answer |
| P0-23 | Prepare with live models | On the owner's machine, after agreeing, a person gets lines from their own words, hears a line, speaks an answer and checks it, gets notes and help, practises the whole conversation, and keeps what they choose. A failed step says why, keeps their words, and never turns into sample output |
| P0-18 | Live conversations | A code and a clear consent are needed; every call is marked live; when access ends the reply is kept and nothing turns into a fixture |

## P1: competitive strength, after P0 is verified

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| P1-1 | Compare two branches | Aligned at the fork, showing the differing words, state changes and feedback |
| P1-2 | Voice fork inside a session | The same line can be heard in two verified deliveries, stored as variants of one node |
| P1-3 | Calibrated feedback | Low-probability answers display as "Unclear" rather than a verdict |
| P1-4 | Delivery study (intended vs perceived) | A confusion table is produced from real ratings |
| P1-5 | Research page with actual findings | Every figure traces to a file in `experiments/` |
| P1-6 | Artwork driven by the session graph | The landing artwork draws the same data structure the app uses |
| P1-7 | Speaking pace from word timestamps | Shown only for spoken turns that have timestamps |
| P1-8 | Translate one line on request | Only that line is sent; the original stays visible and unchanged; a second press costs nothing; no translation in Challenge until it is over |
| P1-9 | Practise an interview about your own work | A file over 2 pages or 4 MB, locked, or of another type is refused before anything is sent; the person can correct or remove every detail; nothing unconfirmed reaches the questions; contact and family details are left out |
| P1-10 | The same without a CV | Speaking or typing fills the same list, and the whole path works by keyboard |

## P2: drop without regret

Streaming playback, more scenarios (workplace, customer service, academic), a translated interface, long-dialogue consistency study, printable report, pronunciation dictionary, round-trip transcription check, a third TTS condition.

## Out of scope

Accounts, cloud storage of sessions, full-duplex calls, voice cloning, emotion detection from the user's voice, body-language analysis, hiring scores, native apps, multi-user features.

## Scope-cut order when behind

1. All P2. 2. P1-6 artwork (keep a static drawing). 3. P1-2. 4. P1-4. 5. P1-1 becomes plain side-by-side text. 6. The Offer keeps one language. P0 is never cut; if P0 is at risk, reduce to one scenario first.

**Critical path:** contracts → engine and mock providers → simulation screen → live adapters → branching → feedback → Voice Lab comparison → deployed build → video and submission.
