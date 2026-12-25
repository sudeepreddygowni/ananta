# 31. Completion matrix

25 December 2026, Phase 07. **Verified** means a named automatic test or a recorded check passed on this version. **Implemented** means it is built, but the check that matters most needs a person, a device or a price. Test names starting with E and V are browser tests.

## Conversation

| Feature | Status | Evidence, or what is missing |
| --- | --- | --- |
| Eleven scenarios, setup, languages, three modes | Verified | E1, E14 to E18, E20, `scenarios.test.ts`. All eleven reach their end with good answers, and stop politely with weak ones |
| Characters stay consistent | Verified for the sample | `talks.test.ts`, `engine.test.ts`. A line is not repeated until the character has nothing new left |
| Characters with a real model | Implemented | `sarvam.test.ts`: a repeated line, a figure nobody offered, a hidden limit or a broken answer is refused. Live tries are in the [integration record](../experiments/integration/2026-12-25.md). The new refusals have not been tried live |
| Microphone, transcript, typed reply | Verified with a simulated microphone | E3, E4, E4b to E4d, E27. **A person speaking into a real one: untested** |
| Branches | Verified | E5, E5b, E5c, E6, E26, `tree.test.ts` |
| Review | Verified | E2, E6, E26, `summary.test.ts`. Quotes must exist in the reply |
| Refresh, damaged data, deletion | Verified | E8, E28, `storage.test.ts` |
| Hindi, mixed and Telugu wording | Blocked | Needs fluent readers |

## Added in Phase 06B

| Feature | Status | Evidence, or what is missing |
| --- | --- | --- |
| Translate a line | Verified on fixtures | P6, P7, `ecosystem.test.ts`. Mayura answered six real requests; one meaning was badly wrong ([record](../experiments/integration/2026-12-25-products.md)) |
| CV to an editable list, with file checks | Verified on fixtures | P1, P2, `documentFile.test.ts`, `profile.test.ts`. Document AI read four invented CVs for real, with nothing private returned |
| A slow document found again after a reload, charged once | Verified with written answers | P11, `profile.test.ts`. A finished real job was collected again for free |
| Details by voice or typing, without a CV | Verified on fixtures | P3, P4. Dictate sorted three short real recordings |
| Questions about your own work, and a review against the job | Verified on fixtures | P1, `profile.test.ts`. Sarvam 105B wrote four real plans, all usable. Prism judged one real reply against the job |
| Deleting the details everywhere | Verified | P5, `keepsakes.test.ts` |
| Earlier conversations still open | Verified | P8 |
| Real CVs | Blocked | Training switched off, retention confirmed, owner's yes ([19](19-SECURITY-AND-PRIVACY.md#before-any-real-cv)) |
| Open-weight model for the questions | Not added | Compared for real. It waits for a person's blind choice |

## Voice Lab

| Feature | Status | Evidence, or what is missing |
| --- | --- | --- |
| Speech Studio, and the new frame on every screen size | Verified on recordings and written answers | S1 to S18, `screens.spec.ts` |
| Compare two voices, rate, export | Verified | E7, E19, S9, V tests |
| Listening study: shared clips, blind list, checks, resume, export | Verified with scripted runs | E22 to E25, E45, `corpus.test.ts`, `corpusFiles.test.ts`. **No person has taken part** |
| Agreement, sound check, same level and speed for everyone | Verified with scripted runs | E22, E43, `corpus.test.ts`. A file without the agreement is not counted |
| The owner's private review, blind | Verified with invented answers | E40 to E42, `review.test.ts`, `review-page.test.ts`. **The owner has not done it yet** |
| Analysis | Verified with made-up files | `corpus.test.ts`: versions, duplicates, damage, rehearsals and missing answers |
| Test of delivery | Implemented | Screen and analysis work. Its own clips are not made |
| S3, value inside a simulation | Missing | Put aside. See [16](16-TTS-EXPERIMENT-PROTOCOL.md) |
| Findings | Missing | No listeners yet |

## The latest checkpoint of Sarvam's TTS model

| Feature | Status | Evidence, or what is missing |
| --- | --- | --- |
| Adapter, validation, errors, privacy | Implemented | `sarvam.test.ts`, `delivery.test.ts`, `smoke.test.ts`, against a stand-in that answers in the documented shape |
| Smoke command and clip builder | Verified without sending | `smoke.test.ts`, `corpusBuild.test.ts`, and a full rehearsal |
| Every paid script counts against the shared budget | Verified | `metered.test.ts` |
| Only research sessions can reach it | Verified | `gateway.test.ts`, `access-route.test.ts` |
| First real request | Verified | One request on 25 December 2026: clean sound. This account has access |
| Pilot, 8 clips | Verified by code | All made, whole and playable ([16](16-TTS-EXPERIMENT-PROTOCOL.md)). Private |
| The other 30 clips of the study | Blocked | Approved on condition: the owner's review, and a fluent reader's approval of each line. `corpusBuild.test.ts`, `review.test.ts` |
| Checking every clip by code | Verified on the pilot | `clipCheck.test.ts`. The 8 pilot clips have no fault and play to the end in Chromium |
| How it sounds | Missing | No person has judged it |

## Live mode and security

| Feature | Status | Evidence, or what is missing |
| --- | --- | --- |
| Live on the owner's machine | Verified | Integration record |
| Spending limits, at the same instant too | Verified | `usage.test.ts`, and `tests/db/concurrency.test.ts` on a real PostgreSQL in CI |
| Codes, expiry, other sites, repeats, stop switch | Verified | `access*.test.ts`, `gateway.test.ts`, `workflow.test.ts` |
| Sample mode can't spend | Verified | E13, `api.test.ts` |
| Nothing private in the bundle | Verified | `npm run scan`, E24. No source maps are published |
| Live on the public site | Blocked on purpose | Owner's yes, a separate key. [Checklist](22-DEPLOYMENT-PLAN.md) |

## Everywhere

| Feature | Status | Evidence, or what is missing |
| --- | --- | --- |
| Eight screen sizes, keyboard, reduced motion, axe | Verified in Chromium | `screens.spec.ts`. These are simulated sizes, not devices |
| WebKit at phone size | Verified for the journeys marked `@phone` | This is not Safari |
| Safari, Firefox, real phones, screen readers | Missing | Untested. Firefox is not installed for the tests |
| Page weight | Implemented | `/` is 167 KB against a budget of 160 ([13](13-FRONTEND-ARCHITECTURE.md)) |

## Failure cases asked for

| Case | Test |
| --- | --- |
| Microphone refused, missing | E3, E27, `recorder.test.ts` |
| Empty transcript | `sarvam.test.ts`, "treats silence as unreadable" |
| Broken model answer | `sarvam.test.ts`, `contracts.test.ts` |
| Provider timeout, refused key, rate limit | `gateway.test.ts` |
| Budget used up, many calls at once, stop switch | `usage.test.ts`, `concurrency.test.ts` |
| A voice that fails to load, a damaged recording | E11, V5 |
| Refresh in the middle, damaged saved data | E5c, E22, E28 |
| Bad or repeated study file | `corpus.test.ts` |
| Latest model not configured or without a price | `smoke.test.ts`, `corpusBuild.test.ts` |
