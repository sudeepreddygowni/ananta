# 16. TTS experiment protocol

Version 1, written before any audio was generated. Record later changes at the bottom with a date and reason.

## Question

How does expressive synthetic speech affect the perceived realism and usefulness of multilingual conversation simulations?

## Studies

| | S1. System comparison | S2. Intended vs perceived delivery | S3. Value inside a simulation |
| --- | --- | --- | --- |
| Asks | Which voice do listeners prefer for the same line? | Do listeners hear the delivery we intended? | Does voice, and contextual delivery, add realism and usefulness over text? |
| Conditions | **A** `bulbul:v4-flash`, **B** Sarvam's latest TTS model | Neutral, warm, firm; same words, same voice | Text only; neutral voice; contextual delivery |
| Material | 12 scripts | 4 lines | 3 dialogue excerpts |
| Clips | 12 × 2 systems × 2 repeats = 48 | 4 × 3 = 12 | 3 × 2 = 6 |
| Listener task | Blind pair: prefer A, B or no difference, for naturalness and for fit to the situation | Choose neutral, warm, firm or "can't tell" | Rate realism and usefulness for practice, 1 to 7 |
| Priority | P0 | P1 | P1 |

Core total: **66 clips, about 8,300 characters.**

Expectations stated in advance: B is preferred more often than A for fit; firm and neutral are confused more often than warm; contextual voice is rated above text for realism, with a smaller gap for usefulness. Being wrong is a valid finding.

## Controls

1. Text is identical within a comparison, byte for byte, and stored with a hash.
2. Settings are documented defaults unless the study varies them. The exact request is stored privately; the public record uses neutral labels for B.
3. Same output format (24 kHz WAV) if both systems support it. Otherwise convert both the same way and say so.
4. Loudness is matched to the same RMS level before playback, because louder clips tend to be preferred. Originals are kept.
5. Order of trials and of A/B within each trial is randomised per listener from a stored seed.
6. The generator is not the judge. The person who tuned the voices does not count as a listener.
7. **Rejecting clips is not allowed.** Use the first successful generation. Failures and artefacts are data.
8. Both systems are generated in the same session, alternating, so network conditions are similar.

## Known confounds

- **Voice identity.** The two systems may not share a speaker. S1 then compares *system plus voice*, never "the model" alone. Choose voices matched for apparent gender and age before listening to the test scripts, and record the reason.
- **Delivery control.** S2 depends on what the latest TTS model really offers. If it has no verified control, run S2 on Bulbul with `pace`, `pitch` and `temperature` presets, and report that. Because the API ignores unknown fields silently, first prove that a control changes the audio: same text, extreme values, compare duration and waveform.
- **Repeat variation.** Synthesis is not guaranteed to be identical between calls. Two repeats give a rough view; S1 listeners hear repeat 1 only.

## Objective measures

| Measure | Definition |
| --- | --- |
| Latency | Server time from sending the request to receiving the last byte |
| Audio length | From decoded samples |
| Speaking rate | Characters per second of audio, compared within one language only |
| Failure rate | Failed calls divided by all calls, by error type |
| Credits | Characters × published price; checked against the dashboard |
| Pronunciation errors | Counted by a fluent speaker against the checklist in [18](18-EXPERIMENT-DATASET-PLAN.md) |

Optional (P2): transcribe each clip with Saaras and compare it with the script. This is a rough intelligibility check only; both systems come from one vendor and may share blind spots.

## Procedure

1. Freeze scripts, voices and settings. Commit the public parts.
2. Owner approves the run after seeing clip count, characters and estimated credits.
3. Generate S1, then S2, then S3. Stop if failures exceed 20% or spend passes the approved figure.
4. One person checks that files play, without judging quality.
5. Pilot with one person, who is not counted in the results. Fix instructions only.
6. Listeners complete the session at `/lab/listen` with headphones, in about 15 minutes.
7. Collect the files, run `npm run study`, publish the output unchanged.

## Stop rules and minimum result

If the latest TTS model is unavailable by 27 December, 6 PM IST, run S1 between two Bulbul voices or settings, describe it exactly as that, and tell the organisers in the feedback form. The submission is still valid with S1 alone and five listeners.

## Runbook

Nothing in steps 1 to 3 has happened yet.

1. **Price first.** The owner gets the latest model's price or free allowance from Sarvam and records it: `npm run latest -- --price=N --source="..."`, or `--free`. Until then every request to it is refused.
2. **One request.** `npm run smoke:tts` shows the cost and sends nothing. The owner approves the send in chat, with the balance before and after. Older checks of released models left files in `private/smoke/`, so the command will ask for `--again` even this first time.
3. **Freeze.** A fluent reader checks the Hindi and mixed lines. Fix the two voices and the settings, and write them in the change log.
4. **Quote the run.** English, Hindi and mixed are 12 lines and 1,226 characters a side. With P as the latest model's price per 1,000 characters, one full set costs about 2.45 + 1.226 × P credits. The owner approves that figure.
5. **Pilot,** with one person who is not counted.
6. **Listeners.** One person, one test, headphones, in Chrome at `/lab?tab=listen`. The answer key appears only after the last line. Export the JSON into `experiments/listeners/`, which Git ignores. Ask the questions in [17](17-EVALUATION-METHODOLOGY.md) on paper, without names.
7. **Count.** `npm run study` puts the files together. It reports counts, says what it left out, warns below five listeners, and refuses to mix tests of different voices.

**To settle before step 5**

| Gap | Effect | Smallest fix |
| --- | --- | --- |
| Every new live test makes its own clips | Listeners hear different clips, and the cost repeats for each: eight people cost about 19.6 + 9.8 × P | Let tests share one saved set of clips |
| The two attention checks in [17](17-EVALUATION-METHODOLOGY.md) are not built | No way to see who was guessing | Add two trials with the same clip twice |
| S2 and S3 have no screen. S1 only offers an optional "how did it come across" | Expressive delivery cannot be tested as designed | Build S2 only if the model's controls are proven to change the sound |
| The app asks for one preference and four ratings. The design asked for two preferences, naturalness and fit | The two do not match | Keep the app's questions, and record it here before the first listener |

## Change log

- **25 December 2026, before any audio for the study.** Added the runbook and `npm run study`, so the way of counting is fixed before there are answers. Rehearsed with two scripted sessions in the sample version, using recorded Bulbul voices. No person took part, and the files were not kept as results.

## Checked by code before a run

`src/features/lab/plan.ts` refuses a run that would prove nothing or cost an unknown amount. It checks that both sides speak the same scripts, that exactly one thing differs, that both prices are known, and which languages have no confirmed voice. `MEASURES` lists what is measured and by whom: listeners judge pronunciation, numbers, language switching, naturalness and audible delivery, always blind; clocks and counters record latency, failures and cost. **Nothing has been measured.** The Voice Lab screen does not show the plan yet.
