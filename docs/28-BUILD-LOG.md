# 28. Build log

Newest first. Record facts only: what was done, the evidence, and what failed.

## Credit ledger

| Date | Run | Estimated | Actual (dashboard) | Approved by |
| --- | --- | --- | --- | --- |
| 26 Dec 2026 | “Say it back”, first live run: 8 text requests, each sent once | At most 0.393 | 0.259 by the app's own count. Dashboard not read. Development 83.652 left | Owner, 8 requests, up to 0.4 credits |
| 26 Dec 2026 | “Say it back”, built with stand-ins, and a dry run of its first live run | 0 | Nothing sent | Not needed. The run, at most 2 credits with one voice journey, waits for its own yes |
| 26 Dec 2026 | Release 2 tried with real models on this machine, in four parts: suggested lines, a voice, a synthetic spoken answer, notes, help, translation and two short conversations | At most 3.5 | 1.974 by the app's own count. Dashboard not read. Development 83.911 left | Owner, up to 5 credits together |
| 26 Dec 2026 | **Allocation changed:** 40 credits moved from the reserve to development. Development 165 (85.885 left), research 75 (72.48 left), reserve 860 | n/a | Nothing sent | Owner. Each paid batch still needs its own yes |
| 26 Dec 2026 | Prepare with live models, built with stand-ins, and a dry run of the quality run | 0 | Nothing sent | Not needed |
| 26 Dec 2026 | Prepare, Phases 1 to 5, and a dry run of the capability check | 0 | Nothing sent | Not needed. The check, up to 16 requests and 3 credits, is approved once a fluent reader has accepted its mixed line |
| 25 Dec 2026 | Phase 07, the private review and everything free for the study | 0 | Nothing sent | Not needed. 30 more clips, up to 7.036 credits, are approved once the owner has finished the review |
| 25 Dec 2026 | **Dashboard read at about 20:44 IST** | n/a | **80.34 spent, 1,019.66 left** | n/a |
| 25 Dec 2026 | Phase 06B, 24 requests: Mayura, Document AI, Dictate, planning, Prism and a comparison of two planners | At most 7.239 | 6.46 | Owner, 24 requests, up to 7.239 credits |
| 25 Dec 2026 | Study pilot, 8 clips in two voices | At most 2.388 | 1.20 | Owner, 8 requests, up to 2.388 credits |
| 25 Dec 2026 | **Dashboard read at about 19:54 IST** | n/a | **72.68 spent, 1,027.32 left** | n/a |
| 25 Dec 2026 | Phase 06B, building and testing on fixtures | 0 | Nothing sent | Not needed |
| 25 Dec 2026 | One request to the latest checkpoint of Sarvam's TTS model, 33 characters | 0.132 | At most that | Owner, exactly one request, up to 2 credits |
| 25 Dec 2026 | **Dashboard read at about 19:06 IST** | n/a | **72.65 spent, 1,027.35 left.** The running totals of 74.5 below were estimates, about 1.9 too high | n/a |
| 25 Dec 2026 | Phase 06A, preparation only | 0 | Nothing sent | Not needed |
| 25 Dec 2026 | Phase 05 | 0 | Nothing sent. Running total still about 74.5 | Not needed |
| 25 Dec 2026 | One live turn in each of the nine new scenarios | 0.54 | Counted by the app. Running total about 74.5 | Owner, up to 100 credits |
| 25 Dec 2026 | Phase 04.6: first-character English lines for nine new scenarios, with a trial (9.4), male English lines for three (9.95), 38 clips sent back through speech to text (1.5) | 20.8 | Read the dashboard again | Owner, up to 100 credits, 10 of them for male voices |
| 25 Dec 2026 | 255 sample lines recorded (34.4), 56 clips sent back through speech to text (2.5), three live conversations (1.6) | 38.6 | Read the dashboard again | Owner, up to 100 credits |
| 25 Dec 2026 | 57 replies looking for broken answers (0.91), three spoken conversations in Chrome (2.05), help and branching (0.97) | 3.9 | Read the dashboard again | Owner, up to 100 credits |
| 25 Dec 2026 | Integration checks, tuning and four whole journeys, released models only | 10.5 | Read the dashboard again | Owner, up to 100 credits |
| 25 Dec 2026 | First four requests: speech, speech to text, a reply, feedback | 0.250 | 0.24, if the balance was 1,100 before | Owner, up to 5 credits |
| 25 Dec 2026 | Phase 00 | 0 | 0 by design; dashboard not checked | n/a |
| 25 Dec 2026 | Phases 01, 02, 02.5 and 02.6 | 0 | 0 by design: no adapter exists and no key was used; dashboard not checked | n/a |
| 25 Dec 2026 | Phase 03C and the full product sprint, dry runs only | 0 | 0 by design: no request was sent; dashboard not checked | n/a |
| 25 Dec 2026 | Phases 02.7, 03A and 03B | 0 | 0 by design: adapters exist but cannot be reached, and no key was used; dashboard not checked | n/a |

## Verified requirements

See the status table in [02](02-PRODUCT-REQUIREMENTS.md).

## Dependencies added

| Package | Reason |
| --- | --- |
| next, react, react-dom | The app |
| zod | One definition for every contract, checked at run time |
| idb | Small promise wrapper for IndexedDB |
| typescript 6.0.2, eslint 9, eslint-config-next, type packages | Checks. TypeScript 7 and ESLint 10 did not work with the Next.js lint rules |
| vitest, fake-indexeddb | Unit and storage tests |
| @playwright/test, @axe-core/playwright | Browser and accessibility tests |
| @electric-sql/pglite | Development only: runs the real spending SQL in tests, and counts spending in a local file |
| pg, with its types | Talks to a shared PostgreSQL. Plain, widely used, and works with Neon without tying the app to it |

## 26 December 2026: “Say it back”, on the local branch `say-it-back`

**Status: Implemented. Not verified, not published. One small live run, text only.** Work stopped here on the owner's request, to compare the idea with existing tools first.

**Done**

- `/check`: two people, two languages, one instruction. The speaker confirms its parts, the listener says it back without seeing them, fixed rules compare, and both agree or it stays open. English, Hindi and Telugu.
- Three sample paths, people's own typed words in one language, up to three rounds, corrections on both sides, stop and refuse, saving in this browser, deletion.
- Live routes for hearing, finding parts and comparing words, built with `route()`. A failed live step never turns into the sample version.
- `npm run sayback` lists the first live run: 8 requests, at most 0.393 credits.

**Evidence**

- 1,257 unit, server and integration tests passed. Types, lint and scan: no problems.
- Browser tests, silent: 168 of 169 passed. The new ones cover the sample paths, own words, the hidden answer, stop, deletion, keyboard, a pretend live journey, four widths and axe.
- **E22, the listening study, failed once** in that run (“Not heard yet”). Repeated alone it passed 6 of 6. Nothing it uses was changed. Probably the loaded machine; not proven.

**Two defects found offline, fixed the same evening in `5828cef`**

- **A dropped condition could pass.** “Only after”, “once”, “provided that” and their Hindi and Telugu forms are now parts of their own. Rules call two of them the same only when the words are identical. An “if” in an instruction still stops it at the first step.
- **A changed place could pass.** Sides such as front and back, left and right, and inside and outside are now compared, also when no model found them. With two places, each must stay with its own thing.
- **Words that no part covers** used to be shown only to the speaker. Now both people look at them when they come back changed, or after a translation.
- The new tests (`tests/unit/check-gaps.test.ts`) use their own sentences. 1,318 unit, server and integration tests and the 22 silent browser tests of this feature passed. The full browser run wasn't repeated.

**First live run, 8 requests, text only** ([record](../experiments/check/2026-12-26-first-run.json))

- **Nothing wrong was called the same.** Four of seven cases came out exactly as written down beforehand. The other three asked for more clarification than needed, or stopped.
- Hindi: the right answer matched. The lost “don't” was caught, with one needless extra question.
- **Telugu is weak.** The model joined “2కి 6 కిలోల” into one part and left out the time. Both swapped quantities were still caught, but six parts stayed open.
- **The translation to Telugu didn't keep its parts:** it left “kitchen” and “kilos” in English and replaced the word for dal. The rules stopped it. A real English to Telugu check may often stop there.
- Prism put all three pairs on the right side: 0.97, 0.03 and 0.08. Three pairs don't test the limit.

**Still open**

- The list of risky work is short. Hindi and Telugu wording is an unread draft. The limit for comparing words is an untested guess.

## 26 December 2026: Release 2 published, in sample mode

Pull request 5, approved by the owner and merged as `8c5a5cb` after every GitHub check passed. No credits spent.

- **Checked on the live site, headless and muted:** 22 of 22 browser tests: Prepare from a situation to a printed card, a rehearsal with a branch and a review, an interview in Telugu, the Voice Lab, and five of them in a phone-sized WebKit browser.
- **Live models stay off:** `/api/access` says unavailable, live speech is refused with 503, and `/lab/review` is absent.
- **Unchanged since Release 1:** the files of the landing page and the Voice Lab.

## 26 December 2026: Release 2 with real models

A silent, headless browser went through Prepare on this machine with released Sarvam models: 1.974 credits by the app's own count, from the 5 the owner approved. No failed request was repeated. After a fix, lines were asked for again.

- **Answered:** suggested lines in English, Hindi, Telugu and mixed Hindi and English; two voiced lines; two spoken answers written down word for word; notes, help and a translation; two conversations of three replies each; answers kept from a conversation and shown on the card.
- **The microphone was fed a recording of a synthetic voice.** No person has spoken into it. Sound was checked by length, not by ear.

| The run showed | Fixed |
| --- | --- |
| The character claimed the person's own fact, "I've been running the Monday report" | The instructions say whose facts they are. It didn't happen in the second conversation, three replies long |
| An answer kept from the conversation was missing from the card | Keeping it puts it on the card, unless the person had chosen another |
| One set had the person's own refusal as the other person's line | The instructions say who speaks. Not seen in the next two sets |
| A line ended in stray quotes and a comma | Trimmed, with a test |
| A line accused the person of missed deadlines nobody mentioned | The instructions forbid it. **Not solved:** the last run still had a mixed line about a missed deadline. Suggestions are labelled, and the person picks |

**Checks after the fixes:** 955 unit, server and integration tests and 147 browser tests, silent. **Not checked:** a fluent reader for the Hindi, Telugu and mixed lines, a person speaking, a person using it.

## 26 December 2026: Prepare with live models, on the branch `prepare-live`

Phase 6 and the main part of Phase 8. Built and tested with stand-in answers. **No request was sent and nothing was spent.** Not merged.

- **New:** `POST /api/lines` and a line writer behind the provider interface. Sarvam 105B gets the situation as material, not as instructions. Each line is checked alone: one with an invented figure or name, advice, the wrong script or a repeat is dropped. Fewer than two good lines is a failure.
- **In Prepare, after the person agrees:** suggested lines after their own; a voice for a line of their own, made once when they ask and then kept in the browser; spoken answers that they check before saving; notes that point to a fact of theirs; help with wording that can't be saved with a gap in it; an answer started in another language; all spoken languages.
- **The whole conversation** takes their goal, facts and lines along. Afterwards they choose what goes under which line. Nothing is copied by itself.
- **When something fails,** the page says what, keeps their words, and says what still works. A failed live step never turns into sample output.
- **Checks:** 952 unit, server and integration tests, 147 browser tests in one run (Chromium and an iPhone-sized WebKit, silent), axe and width on every live step at 320, 768 and 1440, types, lint, and the scan with history. The limits proposed for judges were rehearsed: of 100 requests at once, exactly 60 credits went through
- **Not checked:** any real model answer for this, a person speaking, a person using it, real phones, Safari, Firefox, a screen reader.

| Found by a test | Fixed |
| --- | --- |
| Moving the recorder into shared code froze its clock at 0 s, which also broke the 28-second limit | The clock now depends on the recording alone |
| Deleting a preparation left its translations in the browser | They go with it |
| The agreement vanished once ticked, so nobody could take it back | It stays, and can be unticked |
| The review scrolled sideways on a 320-pixel screen | The line picker shrinks |

**Not run, and replaced by the smaller run above:** `npm run lines` lists 20 requests for invented situations, at most 1.439 credits. It sends only with `--send`, an approved limit and the balance.

## 26 December 2026: Release 1

Published as `52429c0`, pull request 4, all eight GitHub checks green. Before the merge: 868 unit and integration tests, 132 browser tests, and the scan with history. On the live site at 15:22 IST: every page answers, `/lab/review` doesn't exist, `/api/access` says live AI isn't available, a live speech request is refused with 503, and a whole preparation works on a desktop and a phone size, with its card kept after a reload. The landing page is the same to the pixel. The Voice Lab differs only in the new Prepare icon in the menu.

**Approved by the owner:** publishing Release 1, the landing button to Prepare (D-13), "Sample" in place of "Fixture" (D-14), and moving 40 credits to development (D-08).

- The landing button keeps its words and its look, and opens `/prepare`.
- People now read "Sample". In data it stays `source: "fixture"`, so nothing that was saved changes.
- The ceiling in the code went down from 800 credits to 240, the sum of what is approved.
- **Checks are silent.** Chromium starts with `--mute-audio`. WebKit has no such switch, so the test fixture turns each clip's sound off as it starts. Position, length, seeking, volume and events are still the real ones. The app itself is unchanged. `tests/unit/silence.test.ts` keeps it so.
- Correction: the message of commit `274857a` says that everything stays in the browser. An answer goes to our own server for its notes and isn't kept there. The page says so.

## 26 December 2026: Prepare, on the branch `prepare-2.0`

The owner approved a prototype and a plan, and work on a branch. Not merged, not released.

- **New:** `/prepare`. Describe a conversation that is coming, pick the lines you dread, hear them, answer, compare, and take one page with you. Code in `src/features/prepare/`, stored beside listening tests in this browser, no new dependency.
- **No model is called.** Common lines are written by hand. Notes come from the sample's fixed rules. Voices are the recordings we already had, matched by exact words, language and speaker.
- **Research page corrected.** It said 0 of 36 clips and 0 credits. True: 6 of 36, and 2.52 credits counted. `research.test.ts` now ties the figures to the plan and to the real list.
- **Checks:** 864 unit and integration tests, 132 browser tests in Chromium and an iPhone-sized WebKit, axe on every new page at six widths, types, lint, and the scan with history. Looked at by eye on a phone, a tablet and a desktop size, in English and with a Hindi line
- **Not checked:** a person using it, real phones, Safari, Firefox, a screen reader, a real printer. Hindi and Telugu wording is still unread by a fluent person.

| Decided while building | Why |
| --- | --- |
| No new recordings. A line without one is shown, silent, with the reason | 32 more recordings are not approved |
| An example fills in the form instead of skipping it | As in the approved prototype |
| A heading for common lines is picked by the person, never guessed from their words | A wrong guess would look like understanding |
| Answers are typed. The page suggests saying them aloud first | Speech to text needs live models |
| "The whole conversation" opens a ready-made one and says it doesn't know their lines | Their own needs live models. It comes next |
| A chosen answer is changed by answering again, not on the card | The card then always shows something that was practised |
| Words that were answered can't be reworded | The answer belongs to them |

| Found and fixed | Caught by |
| --- | --- |
| After Next line, the keyboard focus stayed on the old line | E50 |
| Our own words said everything stays in the browser. It is saved there, but an answer goes to our server for its notes, with the facts and the picked lines. Nothing is kept or logged there. The page and Help now say so. The message of commit `274857a` still has the old claim | E61, reading the code |
| A database test ran out of its 5 seconds while the machine was busy. It has 20 now, with the same checks | Unit tests |
| Two links were named differently from their own words | E57, axe |

## 26 December 2026: the Voice Lab release

The owner reviewed the integrated design and approved publishing it. Released in sample mode through a pull request from `voice-lab-redesign`. Roll back to `2dcf924`. The README now says what the public site can't do. No credit was used, no recording was made, and live calls stay closed in public.

The pull request's first check failed on something this machine had never shown: while a recording loads, the wide button's grey words had a contrast of 4.37. They are darker now, and S18 holds the recording back so that the state is always tested.

## 25 December 2026: the Voice Lab in its approved design

The owner rejected a first redesign and approved a measured prototype. The app now follows it. At 1710 × 905 the Speech Studio differs from the prototype in 0.08% of its pixels, mostly one honest note that the wording is a draft. All 39 measured edges are within 1 px of the reference, as in the prototype.

- **New:** Speech Studio, a frame of its own, settings always beside the work on a wide screen, drawers on tablet and phone. Compare Voices, Blind Listening, Listening Study, Results and the private review use the same parts.
- **Listening study:** the first page is now three steps. Same words, same order, same rules. `questionnaire.ts`, `corpus.ts`, `analysis.ts`, the clips and their checksums did not change.
- **Found and fixed:** a clip's button did not tell a screen reader that the clip had been heard. The reason why a model is closed had disappeared from the settings. The listener's page fetched the Lab ahead for nothing (39 KB).
- **Checks:** 787 unit and integration tests, 114 browser tests, axe, the scan with history. No new dependency.
- **Credits:** none. No live request, no new recording. **Not checked:** real devices, Safari, Firefox, a screen reader, live sound through the new screens.
- The [readiness audit](33-PRODUCT-READINESS-AUDIT.md) lists everything that is left.

## 25 December 2026: the outside code scan is no longer used

At the owner's request. It was never part of this repository: no configuration, dependency, script, workflow, secret or required check belonged to it. Everything it led us to fix stays. Checks are the ones in CI: types, ESLint, unit tests, browser tests, the PostgreSQL tests and the confidentiality scan. No credit was used.

The browser tests now wait for the last feedback before they open the review, in every file. One test (E14) had failed once because it didn't.

## 25 December 2026: Phase 07, ready for the owner's review and for listeners

Nothing was sent and no credit was used. No clip was made. **Nobody has listened, chosen or read a script yet.**

**Private review.** `/lab/review`, on the owner's machine only: eight pilot clips in four blind pairs, three blind pairs of question lists, and the Hindi, mixed and Telugu lines. Answers go to `private/review/owner.json`. The page, its code and its network answers never say which model is which. A deployed site has no such page.

**The other 30 clips are locked** until both blind parts are handed in and every Hindi and mixed line is approved, as it is written, by someone fluent. The program holds the approved limits of 30 requests and 7.036 credits.

**The listening study** now has a required agreement, a sound check, the same level and speed for everyone, a sheet to hand out, and a sentence in every report that the two sides are different speakers ([32](32-LISTENING-STUDY.md)).

**Found and fixed**

| Defect | Test |
| --- | --- |
| In the pilot's list the same model always came first, because there is one line in each language. The review draws its own order. The full set was not affected | `review.test.ts` |
| A pilot clip would have been taken over even if its line had been reworded, so the listener would read one thing and hear another | `review.test.ts` |
| The volume or speed chosen elsewhere in the app could carry into the study | E43 |
| Long, awkward text slowed three patterns: eight times the text took 63 times as long | `patterns.test.ts` |
| A browser test could open the review before the last feedback was saved | P1 |

**An outside code scan failed on `main`, and it was right.** It listed 27 open findings on security and reliability in the current commit. What was done:

| Finding | Done |
| --- | --- |
| Patterns that can become slow (4) | Rewritten. One was measured first |
| `npx` in CI could fetch another version (2) | CI runs the copy the lockfile installed |
| Programs looked up by name in local scripts (4) | Fixed paths |
| `Math.random` for the listening order | The browser's cryptographic generator |
| Tab stops on regions that scroll (5) | One component. It takes a Tab stop only while something is out of view, which is also better for keyboard users |
| `aria-hidden` on a canvas (4) | The canvas now sits in a hidden wrapper that takes no part in the layout. A canvas can't take focus, so nobody was affected |
| Small faults (7): a style given twice, sums without a start value, unhandled promises, an old number function, a rejection without an error | Fixed |

Five smaller findings came up after the first fixes and were fixed too, before the merge. On `355a894` the scan had no open finding. None was dismissed or hidden.

**Release.** `355a894`, published on 25 December 2026, about 22:03 IST, in sample mode. On it: 776 unit and integration tests, 88 browser tests, both CI runs, and the scan of the history. In one full local run the artwork test timed out while taking its picture, on an overloaded machine. It then passed 10 times out of 10, and in a second run of its group.

**Public site, checked after the release:** six journeys passed in Chromium. The review page, its data and the experimental clips answer 404. A request for live access is refused. The files the site serves hold no private term. The server logged no error. The landing page has the same layout as before at two sizes.

## 25 December 2026: Phase 06, the pilot, the first real product tests and the release

Approved by the owner: the pilot, the product tests and a release in sample mode.

**Pilot.** 8 requests, 8 clips, no failure. Checked by code only ([16](16-TTS-EXPERIMENT-PROTOCOL.md)). Private. No person has listened yet.

**Products.** 24 requests, no failure, none repeated ([record](../experiments/integration/2026-12-25-products.md)).

**Database.** `0002_services.sql` is applied to the shared database, after a rehearsal there that was rolled back.

**Found and fixed**

| Defect | Test |
| --- | --- |
| Our Hindi feedback, machine translated, changed its meaning. Feedback now uses our own Hindi and Telugu wording | `languages.test.ts` |
| A CV line filed under two headings appeared twice | `profile.test.ts` |
| A question about the job's first need would have been dropped, because the model counted from 0 | `profile.test.ts` |
| Found by an outside code scan, not by the answers: a crafted job description could freeze the person's own page for 20 seconds while contacts were taken out | `profile.test.ts` |
| The publication scan refused GitHub's own merge commits, because of GitHub's address in them. Only that exact address is allowed | `scan.test.ts` |
| A document test gave itself 12 ms and failed on a busy machine. One such failure was missed before a push that changed documents only | `profile.test.ts` |

**Token Factory.** Nothing added. The rule needs a person's blind choice, which is open.

**Release.** `bfabc5a`, published on 25 December 2026, about 21:04 IST, in sample mode. On that exact commit all CI jobs passed, with the spending race on a real PostgreSQL. The first CI run had failed in two places, both fixed above.

**Public site, checked after the release:** nine pages at seven sizes from 360 to 1,920 pixels, with no page wider than the screen and no error. 13 whole workflows ran there in Chromium: 11 passed at once, and two passed on a second run after a connection timed out. The server logged no error. A live request is refused, no experimental clip can be reached, and the 25 files the site serves hold no private detail. Vercel has no Sarvam key.

## 25 December 2026: Phase 06A and 06B, the first request and three more Sarvam products

Written before the entry above, when nothing had been pushed.

**The one approved request to the latest checkpoint of Sarvam's TTS model worked.** 33 characters, neutral. Clean sound, no warnings, played to the end in Chromium. It was not repeated. Nobody has judged the sound yet.

**Built, all on fixtures. No paid request was sent for any of it.**

| Part | Evidence |
| --- | --- |
| Translate one line, keep the original (Mayura) | P6, P7, `ecosystem.test.ts` |
| CV to details you check (Document AI), with file checks before anything is sent | P1, P2, P10, P11, `documentFile.test.ts`, `profile.test.ts` |
| Spoken description to the same details (Dictate) | P4, `profile.test.ts` |
| Questions about your own work in the existing interview, and a review against the job | P1, P3, P5, `profile.test.ts` |
| Comparison of Sarvam 105B with an open-weight model, with its rule written first | `trial.test.ts`, `npm run plans` |
| First paid batch: 16 requests with invented people and four invented CVs | `trial.test.ts`, `npm run smoke -- --ecosystem` |
| The counter accepts four more kinds of work (`0002_services.sql`) | `ecosystem.test.ts`. **Not applied to the shared database** |

| Check | Result |
| --- | --- |
| Unit and integration, with both migrations on an embedded PostgreSQL | 739 passed |
| Browser tests on the production build, with fixtures | 83 passed |
| Types, lint, publication scan | Clean |
| A conversation made with the new features, read by the released version `6c122aa` | Its session and turns pass that version's own checks. Not opened in its interface |
| The spending race over many real connections | **Not run on this branch.** It runs in CI, and there is no PostgreSQL on this machine |

**Found and fixed**

- A component file differed from another only in capital letters, which breaks on a Mac. Renamed before it was committed.
- The accessible name of a button did not contain its visible words. Found by axe.
- The conversation said its voice was recorded, although questions about your own work have no recording.

**Not known until real requests are made:** how well Mayura, Document AI, Dictate and the question writer work. Every result above comes from written answers.

**No new package was added.** Pages in a PDF are counted by our own code. It agreed with macOS on 137 of 137 system PDFs.

## 25 December 2026: Phase 06A, ready for the first request to the latest checkpoint of Sarvam's TTS model

No request was sent and no credit was spent. Phase 05 is live as commit `6c122aa`, and its CI passed.

**Answered by the organiser:** we may use the model, and in public it is called "the latest checkpoint of Sarvam's TTS model". The exact price is not confirmed. Whether its audio may be shared is not settled, so it stays private.

| Changed | Test |
| --- | --- |
| The counter now holds all 72.65 credits the dashboard shows. It had recorded 8.145, because scripts did not use it | `metered.test.ts` |
| Every paid script reserves from the shared counter first, and refuses without one | `metered.test.ts` |
| The research share is always kept out of the development pool | `gateway.test.ts` |
| Only a research session can use the experimental voice | `gateway.test.ts`, `access-route.test.ts` |
| The first request is a neutral line of the study, 33 characters, with nothing added | `smoke.test.ts` |
| A pilot of 8 clips can be made before the whole set | `corpusBuild.test.ts` |
| A WAV file with extra blocks, or without a stated length, is read correctly | `audio.test.ts` |

**Surprises**

- The balance settles that 1 credit is ₹1.
- 5.668 credits cannot be traced to a request. They are recorded as such, not explained away.

## 25 December 2026: Phase 05, completing the product

What is verified and what is not: [31](31-COMPLETION-MATRIX.md).

**Found and fixed**

| Defect | Test |
| --- | --- |
| Nine of eleven sample characters repeated a line, up to five times, when answers stayed weak | `talks.test.ts` |
| A live character could repeat itself, or state a salary nobody had offered. Such a reply is now refused | `sarvam.test.ts` |
| The review said "Yes, 0 of 2" | `summary.test.ts` |
| Reading an earlier turn shared by two branches moved the feedback to another branch | `tree.test.ts` |
| The review called an unfinished conversation complete, and "Back to the conversation" opened whichever branch was used last | E26, `summary.test.ts` |
| The landing page had grown back to 223 KB of scripts. Now 167 | `weight.test.ts` |
| The delivery test was first built with lines whose words gave the answer away. Changed to D-1 to D-4 before any clip was made | `corpus.test.ts` |

**Built**

- The listening study at `/lab/study`: shared clips with checksums, a blind list apart from its key, one versioned questionnaire, two attention checks, resuming, and an export with a checksum.
- `npm run corpus`, and a stand-in for the latest checkpoint of Sarvam's TTS model that never plays in the app.
- `npm run study` applies the rules in [17](17-EVALUATION-METHODOLOGY.md), and writes JSON and Markdown.
- `npm run smoke:tts` shows the plan first, needs the owner's words, and keeps a copy of the record with nothing private in it.

**Decisions**

- Study answers share a store with the quick tests, so the browser database keeps its version and the previous release can still open it.
- The quick blind test stays as it was. Its answers are never added to the study's.
- An experimental set of clips is served only on the machine that made it.

**Not done:** no request to the latest checkpoint of Sarvam's TTS model, no listeners, no public live access, no video. S3 is put aside. While cleaning up a test server, the local live app was stopped by mistake and restarted within two minutes. Nothing was lost.

## 25 December 2026: Day 1 checkpoint

- **Accepted provisionally.** The owner is testing `c03eb39` by hand. CI passed on it and on `6db2ec1`. The app did not change here.
- **Study prepared, not run.** A runbook in [16](16-TTS-EXPERIMENT-PROTOCOL.md), with four gaps to settle, and `npm run study`, which counts listeners' exported tests offline. Tests: `tests/unit/study.test.ts`. Rehearsed on two scripted sessions through the real screens, with recorded Bulbul voices and no live request.
- **No credits used,** and no request to the latest checkpoint of Sarvam's TTS model.

## 25 December 2026: Phase 04.6, more conversations and one workspace

- **Scenarios.** Nine new ones, eleven in all, in six groups. Each is data (character, goals, limits, topics, follow-ups, coaching, sample lines) run by the same engine. Nine have an English sample and are live only in other languages. Openings in other languages are unchecked drafts.
- **Voices.** 150 more clips, 399 in all. Shubh, a documented male speaker, plays Arvind, Rohan and Kabir in English. Other second characters have no recording and say so. 38 of the new clips went back through speech to text: 24 matched word for word and 14 differed, almost all in contractions or number style. One word came back wrong ("higher" as "hire").
- **Live check.** Each of the nine gave a fitting reply and feedback for one turn with real models: seven in English, one in Hindi, one in Telugu. One reply first came back empty, was refused, and worked when sent again. The misunderstanding was also spoken by the male voice. That is one turn each, not a judgement of quality.
- **Release.** Commit `c03eb39` is live. Checked in Chrome: eleven scenarios listed, recorded speech for both voices and both sides of the Lab, live requests refused with `live_off`. To undo it, roll back to `84bf556`.
- **Workspace.** A folding sidebar, a drawer on phones, and pages for discovery, setup, sessions, settings and help. The landing page is unchanged.
- **Map.** The faded character map is gone. A dial shows the saved turns, branches and topics covered, by mouse, touch, arrow keys or as a list.
- **Voice Lab.** Waveforms come from the audio's own samples and share one time scale. New: switching voices at the same point, four ratings a voice, preference and notes, rated pairs in the results, export version 2, and expressiveness in the blind test. The latest model is still listed as not open.
- **Found by the tests and fixed:** the Send button left its box at 320 px, the first map point had a name that did not match what it shows, and early branches sat too close together.
- Tests: `talks`, `observatory`, `comparison`, `lab`, `recordings` in `tests/unit`; E1, E7 and E19 to E21; screens at eight sizes.

## 25 December 2026: real voices in place of tones

- **Defect, reported by the owner.** The sample version played one soft sine note per word (`src/providers/mock/tone.ts`) wherever a voice was expected: conversation, review replay, both sides of the Voice Lab, the blind test and the landing page. The Lab and the landing page also named one set of tones "The latest checkpoint of Sarvam's TTS model". Decoding, file types and provider choice were not at fault. The tests passed because they only checked for a valid WAV file.
- **Fix.** The tone generator is deleted. 254 sample lines were recorded with Bulbul v4 flash (`npm run record`, dry run first, no retries). The sample dialogue was cut to a set that can be recorded, so it no longer reads a person's own figures back. A line without a recording is silent, with the reason shown. Tones that older versions saved in a browser are never played.
- **Speech, not just sound.** 55 clips went back through speech to text: every one held the words on the screen, apart from the way numbers are written and small spellings ([results](../experiments/integration/2026-12-25-voices.json)). This found that Bulbul spells "résumé" out as letters. The opening line now says "CV", and live text drops the accents.
- **Live, in Chrome with a simulated microphone.** English, Hindi and Telugu: heard, answered, spoken. A replay after a reload and the first branch each played their own clip, and nothing was asked for twice. Review replay was confirmed in English and Hindi.
- **Voice Lab.** The sample version compares two Bulbul speakers. The latest model is listed as not open and has no sound. Bulbul has no delivery setting, so none is offered.
- **Design.** "Pause motion" moved from the hero to the footer. Buttons have small corners ([12](12-DESIGN-SYSTEM.md)).
- Tests: `tests/unit/recordings.test.ts`, `tests/unit/speech.test.ts`, `tests/e2e/voices.spec.ts` (looks inside the sound that was played).

## 25 December 2026: ready for the owner to test live

- **Broken answers.** 57 of 57 replies were usable in a fresh run, so the fault could not be reproduced. When an answer arrives cut off or with a bad side-note, the spoken line is now kept and the rest changes nothing. A line that names a new salary without its record is still refused. Nothing is asked twice. The log records the kind of fault, never the words. Tests: `saving a good line from a broken answer`, `uses the line from a cut-off answer`. The rescue has not yet been seen on a real broken answer.
- **Microphone and sound, in Chrome with a simulated microphone:** allowed, level, playback, blocked, question closed, blocked by macOS, no microphone, in use, voice starting after Begin, and a request to press Play after a reload.
- **Spoken conversations in Chrome:** English, Hindi and Telugu, each heard, answered twice, spoken and reviewed. Saved recordings made by a model were used, not a person's voice.
- **First-time review.** The live access code moved above the choices it changes. The page says why Begin is not ready. Each language says what has been tried, and that no fluent speaker has checked it.
- **Help, other ways to answer, branching and review** with real models: the first answer stayed, and the new one became its sibling.
- **Public site.** GitHub deployed this commit by itself. The site stays in mock mode, a live request is refused with `live_off`, and Vercel holds no key.
- **Commands.** `npm run live`, `npm run latest` and `npm run production`. A price of zero now means confirmed free, and no price still means closed.

## 25 December 2026: real models, and a shared database

Evidence: [integration checks](../experiments/integration/2026-12-25.md).

**Done**

- Real voice conversations in the local app, with coaching, feedback, branches and the Voice Lab. All 12 languages went through speech to text, a reply and both released voices.
- **Largest defect found:** strict schemas made half of the chat answers unusable. Changing how the shape is asked for fixed it and halved the wait.
- Six more faults in real answers fixed, each with a test that failed first. They are listed in the evidence.
- Live voice lines now wait for each other, because the server makes one at a time for each person.
- The latest voice is shown as not open yet, because it has no confirmed price. The server refuses it as well.
- One free Neon project, migrated. The 8 tests for parallel spending and 6 new ones for the whole access path passed against it. The kill switch was also checked in the running app: a valid visitor was refused and nothing was spent.

**Not done**

- Real microphone, real phones and judgement by a fluent person.
- The latest checkpoint of Sarvam's TTS model. Neither a price nor a free allowance was found in public pages or in the private document.
- Live mode on the public site.

| Release | |
| --- | --- |
| Released to https://ananta-two.vercel.app | `a95478c`, `ananta-kblny38eh`, mock mode. All CI jobs passed. A live voice request to the public site is refused with `live_off` |
| To roll back | `vercel rollback ananta-76qjufgqx-sudeepreddygowni.vercel.app` |

## 25 December 2026: complete product sprint, without a Sarvam call

**Done**

- **Private documentation read in full** and the adapter matched to it: two speakers in each language, deliveries mapped only to documented controls, a longer time limit. Notes stay in `private/`.
- **Live conversations in the interface.** A code, a consent that says what leaves the browser, every call marked and counted, and a clear stop when access ends. Off in code.
- **Telugu** end to end on fixtures. Opening lines in 12 languages for live use.
- **Interviews** of four kinds. Asking for a question to be repeated costs no patience.
- **Coaching:** steps, useful phrases, and rewording of the person's own draft in live mode. A figure the person did not give is refused.
- **Conversation:** microphone check, playback of your own recording before sending, volume, and a voice that can be changed mid-conversation.
- **Review:** what worked, what to work on, one next exercise, and other ways to say an answer.
- **Voice Lab:** speaker choice, naturalness, words said correctly, how each clip came across, comments, live cost estimate, Telugu scripts.
- **Spending:** PostgreSQL driver, migrations, local counting, kill switch, separate research budget, 800-credit ceiling.
- **Scripts:** an 11-request dry run, and one for a single latest-model request.

**Evidence**

| Check | Result |
| --- | --- |
| Unit and integration | 405 passed |
| Browser tests, local production build | 50 passed: 45 in Chromium, 5 in WebKit |
| Spending race on PostgreSQL in CI, over 20 separate connections | 8 passed: limits never oversold, duplicates let through once, settlements counted once |
| Eight screen sizes, 320 to 1920 | No sideways scrolling |
| axe, on fixture and live screens | No violations |
| Confidentiality scan with 19 private terms | 0 problems |
| Released to https://ananta-two.vercel.app | `97bc02c`, `dpl_6X2oUNiVcsFo3jfLQBVUpAp3u6PE`, mock mode. Staged first, then promoted. 9 key journeys passed on the live site, and a request for live was refused |
| To roll back | `vercel rollback ananta-gfo9lj3kj-sudeepreddygowni.vercel.app` |
| Sarvam requests | 0 |

**Found and fixed on the way**

- After the voice was changed, Play repeated the clip from the old voice. A new test caught it.
- A second recording could have played back the first. Each recording now has its own name.
- The database driver sent a time limit while connecting, which a pooled database address can refuse. The limit is now kept on our side.

**Not done**

- No real speech, reply, transcript or judgement has been seen. The live tests use answers written in the test, so they prove the screens and nothing about a model.
- No measured time for a real request, so Fast conversation is a default by design, not by measurement.
- No Neon database. No fluent reader has checked any Indian-language text.
- More scenarios, streaming and a translated interface.
- Real microphone, real phones, Safari, Firefox and screen readers are untested.

## 25 December 2026: Phase 03C, voice preparation without a request

The owner summarised the private documentation for the latest checkpoint of Sarvam's TTS model. The document itself was not found on this machine, so nothing private is configured and the details stay in `private/`.

**Done:** delivery mapping on the server, markup refused in all spoken text, two voices with no switching between them, a longer time limit for the latest model, request identifiers and warning counts in the log, languages read from private settings, and a script for one paid request.

**Found on the way:** the private settings could not name fixed fields such as the audio format. The first paid request could have come back in a format the app cannot play. Fixed before any request.

**Credits spent:** 0. No request was sent.

**Not known:** price, account access, delivery names, voices, field names and the list of languages.

## 25 December 2026: Phases 03A and 03B, foundation without live calls

**Done**

- **Gateway.** Every provider route now goes through one function. It caps size while reading, checks origin and schema, stops at a time limit or when the visitor leaves, and logs no words. There are no automatic retries.
- **Access and spending.** Signed two-hour access that can be cancelled, limits on guessing, and reservations at four levels. The SQL is written and tested in an embedded PostgreSQL. It has not been applied to any database.
- **Providers.** A fifth interface, for answer help. Adapters for Saaras, 105B, Prism, Bulbul and the latest checkpoint of Sarvam's TTS model, written from public documentation. `LIVE_APPROVED` is false, so nothing can reach them.
- **Languages.** One registry ([30](30-LANGUAGE-CAPABILITIES.md)) and four separate choices.
- **Experience.** Guided, Practice and Challenge; a shorter setup; help with an answer; feedback in English, Hindi or Telugu; five kinds of feedback question for each scenario, with the exact test shown.
- **Scenarios as data**, and a run plan for the Voice Lab.
- Confidentiality audit of files, bundle and history: no secret, no private model detail and no personal name. One home-folder path without a username was in the handoff. It is now removed, and it stays in history because it reveals nothing.

**Evidence**

| Check | Result |
| --- | --- |
| Unit and integration | 312 passed (151 before) |
| Browser tests, local production build | 42 passed (37 before): 38 in Chromium and 4 in WebKit |
| Voice names in the adapter | All 12 are in the public API file |
| Server code in the browser bundle | None found |
| Weight of `/` | Unchanged. Other pages grew by 3 to 5 KB |

**A test that changed meaning.** Before, setting `ANANTA_PROVIDER_MODE=live` made every route answer 503. Now the public fixtures keep working whatever the live settings say, and only a request that asks for live is refused. The old test was replaced by three new ones.

**Found and fixed on the way**

- An English-speaking character repeated a figure in Hindi script when the person had answered in Hindi.
- Opening help on a phone pushed the character's question out of view.

**Surprises**

- A WebKit test failed once because the browser was still reading a sound clip whose address had been released. It did not happen again: 0 times in 15 before a fix and 0 in 15 after. The address is now released three seconds later. This is a precaution, not a proven fix.

**Not done**

- No request to Sarvam. The adapters are untested against the real service.
- No page for entering a demo code, and the page never sends a live request. Both belong to Phase 03C.
- The Voice Lab screen does not show the run plan.
- No fluent reader has checked the Hindi, mixed or Telugu text.
- Reviewed by its author only.

## 25 December 2026: Phase 02.7, brand identity

**Done**

- The owner chose the Horizon mark. Its geometry is used unchanged.
- Added the symbol, wordmark and logo in three colours, an adaptive favicon, ICO and PNG fallbacks, an Apple icon, an avatar and a social image. `tests/unit/brand.test.ts` checks geometry, colour and sizes.
- Put the mark in the header and in the empty corner of the home page. The hero, motion and layout are unchanged.
- Added a site address to the metadata so that shared links find the social image.
- No dependency was added and no credit was spent.

**Not done**

- Trademark search. Lookalikes were checked by eye and by silhouette only.
- The favicon was not checked by eye in every browser.

## 25 December 2026: Phase 02.6, landing artwork

**Done**

- Hero redrawn at the reference's density and shape, in WebGL2. New code; nothing copied ([10](10-HORIZON-REFERENCE-AUDIT.md)).
- "Answer it twice" now shows one bundle of 72 threads (48 on phones) that parts in two as the page scrolls.
- "Nothing you say is lost" is now a map of 21 real turns and 9 endings, made by the engine.
- One "Pause motion" button for all artwork, a still picture without WebGL2, and automatic easing off on slow computers.
- Fonts on `/` fell from 187 to 87 KB, and the JavaScript needed to open it from 195 to 172 KB ([13](13-FRONTEND-ARCHITECTURE.md)).

**Evidence**

| Check | Result |
| --- | --- |
| Look and movement | Captured and reviewed by the author at all eight sizes. Before and after compared with the reference at 1440 × 900 |
| Automated checks | 146 unit and integration tests and 37 browser tests pass. axe reports nothing at wide and phone size |
| Frame timing | [15](15-MOTION-AND-INTERACTION.md) |
| WebKit at phone size | All three drawings appear, and tapping the map works |
| CI | Passed on `59f8f2c`. It took 14 minutes, 13 of them GitHub's browser download |
| Live site, `59f8f2c` | First run: 34 of 37 browser tests passed, and three timed out while opening a page. The full rerun passed 37 of 37. No server errors in Vercel's log |

**Found and fixed on the way**

- Hidden labels on the map made phones scroll sideways.
- Map buttons had no size, so they could not be pressed.
- The names read aloud on the map did not match the names shown.
- The lower answer ran into the closing line on small phones.
- The slow-computer check waited too long to act, and lowered sharpness that was already low.

**Surprise**

- Hundreds of automated requests in a few minutes made Vercel show its bot check to the author's connection. Paint figures taken after that were of the bot check, so they were thrown away. Other connections were served normally.

**Not done**

- The owner's three annotated screenshots did not reach the author, so the written notes were followed instead.
- Real phones, Safari on a Mac, Firefox and screen readers are untested.

## 25 December 2026: Phases 01, 02 and 02.5

**Done**

- Engine, contracts, mock providers and API routes; every screen in [14](14-SCREEN-SPECIFICATIONS.md); browser tests; publication scanner.
- Published `main`, added CI and deployed to https://ananta-two.vercel.app in mock mode.

**Evidence for commit `86888db`**

| Check | Result |
| --- | --- |
| Unit and integration | 133 passed |
| Browser tests, local production build | 35 passed in one run |
| Browser tests, live site | 35 passed |
| GitHub Actions, first run (51724809940) | Both jobs passed |
| Scan of files, bundle and history | 0 problems. No private terms were listed, so only general patterns were checked |
| Fresh clone: install, audit, checks | Passed, 0 known vulnerabilities |
| Vercel | Built in 32 s on Node 24. Commit recorded by Vercel matches |
| Runtime logs after the test run | 241 entries, all information level. The entries read contained no conversation text |

**Found and fixed on the way**

- The workspace grew with its transcript and pushed the reply box off small screens.
- The microphone could stay on if the page was left during the permission question, or if recording could not start.
- A turn reopened from the review could be answered twice after a refresh.
- Audio still loading could be saved again after its conversation was deleted.
- A damaged saved turn could leave later turns without a parent.
- The artwork redrew an unchanged picture 60 times a second.

**Surprises**

- One browser test (E4c) timed out once while the computer was overloaded: the browser stopped drawing before the test reached the feature. It then passed 54 times out of 54 together with its neighbours, and in every later run.
- Vercel could not link the repository, because the account has no GitHub connection. The first deployment was made by command instead.
- `ananta.vercel.app` was already taken.

**Not done**

- The branch was reviewed by its author only, not by a second reviewer.
- Real microphone, real phones, Safari, Firefox and screen readers are untested.

## 25 December 2026: Phase 00

**Done**

- Checked the machine. Node 26 from Homebrew aborts: it needs `libllhttp.9.4.dylib` and 9.5.0 is linked. **`node@24` was already installed and works** (24.24.0, npm 11.21.3). Nothing was installed or repaired.
- Read the hackathon page, FAQ and Luma page. Discord was not read.
- Read Sarvam's public documentation, OpenAPI file and public model list, all without a key.
- Read research and competitor pages. Blocked: the ThePrint and YourStory articles. The two PMC papers were read as abstracts through Europe PMC.
- Audited the private Horizon file from a scratch copy.
- Wrote the planning documents.

**Not done**

- No Git repository was created, because the author email is not confirmed.
- No packages were installed. No code was written. Nothing was published.

**Surprises**

- The project folder was empty; the owner supplied the Horizon file separately.
- The Horizon page rendered black at 390 × 844 in the built-in browser. Cause unknown.
- Sarvam Prism fits our feedback design better than asking a chat model to grade.
