# 02. Product requirements

IDs are referenced by the test plan (21) and implementation plan (24).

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
| P0-11 | Fixture mode | All flows run with no network and show the Fixture label |
| P0-12 | Session deletion and export | Deleting removes nodes and audio from IndexedDB; export opens as valid JSON |
| P0-13 | Credit protection | Turn, length, duration and budget limits are enforced on the server; the kill switch stops live calls |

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

## P2: drop without regret

Streaming playback, WebGL artwork, long-dialogue consistency study, Telugu scenario text, printable report, pronunciation dictionary, round-trip transcription check, a third TTS condition.

## Out of scope

Accounts, cloud storage of sessions, full-duplex calls, custom scenarios, voice cloning, emotion detection from the user's voice, body-language analysis, hiring scores, native apps, multi-user features.

## Scope-cut order when behind

1. All P2. 2. P1-6 artwork (keep a static drawing). 3. P1-2. 4. P1-4. 5. P1-1 becomes plain side-by-side text. 6. The Offer keeps one language. P0 is never cut; if P0 is at risk, reduce to one scenario first.

**Critical path:** contracts → engine and mock providers → simulation screen → live adapters → branching → feedback → Voice Lab comparison → deployed build → video and submission.
