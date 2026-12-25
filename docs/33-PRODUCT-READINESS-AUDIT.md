# 33. Product readiness audit

26 December 2026, for the release of the new Voice Lab. The owner has reviewed and approved the design. The last full day of the hackathon is 29 December.

| Word | Means |
| --- | --- |
| **Completed** | Built, and a named automatic test or a recorded check passes. Needs no model |
| **Fixture** | Works in the sample version, with fixed rules or real speech recorded earlier. This is what the public site runs |
| **Live-tested** | Has also answered real requests, on the owner's machine only. How many is stated |
| **Pending** | Not built, not tried, or waiting for a person |

## In short

- The product works from end to end in the sample version. Seven Sarvam products have answered real requests. None is open to the public.
- **The largest gap is the experiment.** There are no listeners, no findings, and 30 of its 36 clips are not made. The Beta Testers track depends on it.
- The next step is the owner's: the private review. Nothing else can unlock the clips.
- No fluent person has checked the Hindi, mixed or Telugu wording. The Voice Lab now opens on a Hindi line that says so.

## Every route

| Route | State | Evidence, or what is missing |
| --- | --- | --- |
| `/` | Completed | `screens.spec.ts`, V4. Unchanged by the redesign |
| `/scenarios` | Completed | E1, E20 |
| `/scenarios/[id]`, eleven of them | Fixture. Live-tested once or more each | E1, E14 to E18. Nine have an English sample only |
| `/simulation/[id]` | Fixture. Live-tested | E2 to E6, E26 to E28, L1 to L4 |
| `/review/[id]` | Fixture. Live-tested | E2, E6, E8, E26 |
| `/sessions`, `/settings`, `/help` | Completed | E8, E21, `screens.spec.ts` |
| `/research` | Completed, **with old figures** | Finding 2 below |
| `/lab`, Speech Studio | Fixture. New screen checked live only against written answers | S1 to S5, S7, S8, S10, S12 to S15, S18 |
| `/lab?tab=compare` | Fixture. The path to the models was live-tested before the redesign | S5, S9, V3, E19, L5 |
| `/lab?tab=listen`, `/lab/listen` | Fixture | E7, S11 |
| `/lab/study` | Fixture, on 32 recorded clips. **No person has taken part** | E22 to E25, E43, E45 |
| `/lab?tab=results` | Completed | E7, E19 |
| `/lab/review` | Completed. Owner's machine only: the public site answers 404. **The owner has not done it** | E40 to E42, `review-page.test.ts` |
| Fourteen API routes | Fixture in public. Refused there: review, experimental clips, every live call | E13, `gateway.test.ts`, `api.test.ts` |

## Every feature

| Feature | Fixture | Live-tested | Pending |
| --- | --- | --- | --- |
| Conversation with a character who has limits | Yes | Yes, 12 languages, small samples | The newest refusals of bad answers have not been tried live |
| Speaking a reply | With a simulated microphone | Recorded speech and a simulated microphone | A person at a real microphone |
| Going back, branches, the map | Yes | Yes | |
| Feedback that quotes you, summary | Yes | Yes | A person's judgement of its quality |
| Hints and suggested answers | Yes | Yes | |
| Guided, Practice, Challenge | Yes | Partly | |
| Translate one line | Yes, for lines we wrote ourselves | Six requests. One changed the meaning badly | |
| Interview about your own work, from a CV | Yes, an invented person | Four invented CVs | Real CVs: training switched off, retention confirmed, owner's yes |
| The same, by voice or typing | Yes | Three short recordings | |
| Speech Studio | Yes | No | Its first real clip through the new screen |
| Compare two voices, rate, export | Yes | Before the redesign | |
| Blind test for yourself | Yes | Not needed | |
| Listening study | Yes | Not needed | Listeners |
| Counting the study's answers | Made-up files | Not needed | Real answers |
| Spending limits, access codes, stop switch | Yes | Yes, on the owner's machine | On the public site |
| Export and deletion | Yes | Not needed | |

## Sarvam products

| Product | Job | Public site | Live-tested on the owner's machine |
| --- | --- | --- | --- |
| Saaras | Speech to text | Example transcript | Yes, 12 languages |
| Sarvam 105B | Character, help, interview questions | Fixed rules | Yes. A few answers in the first 200 were unusable, none in the latest 57 |
| Bulbul | Voices, and the baseline in the study | 399 real recordings | Yes, 12 languages |
| Sarvam Prism | Yes or no feedback, with a probability | Fixed rules | Yes |
| Mayura | One line in another language | Our own wording | Yes, six requests |
| Document AI | CV to details | Invented example | Yes, four documents |
| Dictate | Spoken description to details | Invented example | Yes, three requests |

Records: [first four products](../experiments/integration/2026-12-25.md), [the others](../experiments/integration/2026-12-25-products.md). **No live request was made for this redesign.** The code between the screens and the providers did not change. Token Factory's open-weight models are not used, and are not claimed.

## The experiment: the latest checkpoint of Sarvam's TTS model

| Requirement | State |
| --- | --- |
| Access, adapter, errors, privacy | Live-tested: five clips made, none failed |
| Pilot of 8 clips, four in each model, checked by code | Completed. Private |
| Private blind review by the owner | **Pending, the owner.** 0 of 4 pairs, 0 of 3 question sets |
| Every Hindi and mixed line approved by someone fluent | **Pending.** 0 of 10 |
| The other 30 clips, at most 7.036 credits | **Locked** until both are done. The program refuses |
| Every clip checked and played to its end | Pending, after the clips |
| 5 to 12 listeners | Pending. Nobody has been asked |
| Study S1, which voice people prefer | Ready to run. No answers |
| Study S2, which delivery people hear | Screens and counting work. No clips |
| Study S3, value inside a conversation | Not built, put aside on purpose |
| Findings with numbers and limits | None. The Research page says so |
| Same speaker in both models | **Not possible.** Every result compares a model together with its voice |
| Exact price | Not confirmed. We count an estimate and never call the model free |
| Permission to play its audio in public | Not confirmed. All of it stays private |

**If the clips can't be made in time,** the protocol already says what to do: run the same study with the 32 sample clips and call it what it is, two speakers of one released model.

## Usability findings

| # | Finding | Weight | Suggested action |
| --- | --- | --- | --- |
| 1 | **Two looks side by side.** The Voice Lab has round controls and a narrow strip. Practise, sessions, settings, help and research keep the earlier sidebar and square buttons, so the menu changes shape on the way | High | The owner decides: carry the new look over, or keep two |
| 2 | **Research shows old figures:** "0 of 36 made" and "Credits used on the study: 0". Six pilot clips count towards the 36, and the pilot used credits | High | Correct the words. The owner decides what is said about credits |
| 3 | The Voice Lab opens on a Hindi line that is marked as a draft. A first visitor may not read Hindi | Medium | Keep it once a fluent reader has approved it, or open on English |
| 4 | Nine scenarios have a sample in English only. Some second characters are silent there, and the page says so | Medium | Leave it. More recordings cost credits |
| 5 | If a browser blocks storage, a conversation can't be kept, and there is no fallback | Medium | Not built |
| 6 | Compare is long on a phone once the ratings are open | Low | Accepted: ratings open only on request |
| 7 | At 320 px the last section, Results, is reached by swiping the row or from the menu | Low | Accepted |
| 8 | The interface is in English only. Conversations and hints are not | Low | Stated on the site |
| 9 | A page that doesn't exist has the home page's title in the tab | Low | Small fix |
| 10 | Landing page scripts are slightly over our own budget ([13](13-FRONTEND-ARCHITECTURE.md)) | Low | Unchanged by the redesign |

Fixed on the way: a clip's button now tells a screen reader whether it was heard to the end, in the study, the blind test and the review.

## What was checked, and what was not

| Check | Result |
| --- | --- |
| Unit and integration tests | 787 pass |
| Browser tests, Chromium and WebKit at phone size | 114 pass |
| Automatic accessibility check (axe) | No findings, in the Lab, the study, a blind line and the open drawers from 320 to 1,440 px |
| Secrets and private terms, in files, bundle and 50 commits | Nothing found |
| Known faults in installed packages | None (`npm audit`) |
| Study files, questions, clips, checksums, server, providers | Unchanged since the released version |
| **Not tested** | Real phones and tablets, Safari, Firefox, a screen reader, a person at a microphone, Lighthouse. Nobody has listened to the sound in this redesign |

## Everything that is left

**The owner, first: this decides whether there is an experiment**

- [x] Look at the new Voice Lab and say whether it may be published
- [ ] Do the private review: four pairs of recordings, three sets of questions
- [ ] Find someone fluent in Hindi and have the 10 lines approved, word for word. Also ask them to read the Telugu sample
- [ ] Invite 5 to 12 listeners now, for 27 and 28 December
- [ ] Ask the organiser for the exact price, and whether the audio may be played in public

**Then, in this order**

- [ ] Join the review to its key and apply the rule for the question planner, as written before
- [ ] Make the 30 clips, once, within 7.036 credits, and check each one
- [ ] One trial session with somebody who isn't counted
- [ ] The listening sessions, then the counting, then the findings with their limits
- [ ] Correct the Research page and the README with what is true on that day

**The owner, for the submission**

- [ ] Read `#rules` and the final requirements on Discord. Nobody has read them for this project yet, and they decide the video's length and the form
- [ ] Confirm the team form, the registered email and the main track, Beta Testers
- [ ] Choose a licence. There is none
- [ ] Decide whether judges get live access. If yes: a separate key, the code for judges only, and the steps in [22](22-DEPLOYMENT-PLAN.md)
- [ ] Say when the demo video may be made. It must show no fixture as live
- [ ] Send the product feedback form, the private report to Sarvam, the stage update and the submission by 6 PM on 29 December
- [ ] Open every submitted link in a private window

**Hands on, by a person**

- [ ] One spoken conversation at a real microphone
- [ ] The public site on a real phone, and in Safari
- [ ] The study once with VoiceOver

**Small work that needs no credits**

- [ ] Finding 9, and finding 1 if the owner wants it
- [ ] Try the README's setup steps again from a fresh clone
- [ ] Read the planning documents once more for anything that shouldn't be public
