# 16. TTS experiment protocol

Version 2, 25 December 2026. Written before any audio for the study was made and before anybody took part. Changes are listed at the bottom with a date and reason. The questions are in [17](17-EVALUATION-METHODOLOGY.md), the lines in [18](18-EXPERIMENT-DATASET-PLAN.md).

## Question

How does expressive synthetic speech affect the perceived realism and usefulness of multilingual conversation simulations?

## Studies

| | S1. System comparison | S2. Intended vs perceived delivery | S3. Value inside a simulation |
| --- | --- | --- | --- |
| Asks | Which voice do listeners prefer for the same line? | Do listeners hear the delivery we intended? | Does voice, and contextual delivery, add realism and usefulness over text? |
| Conditions | **A** `bulbul:v4-flash`, **B** the latest checkpoint of Sarvam's TTS model | Neutral, warm, firm; same words, same voice | Text only; neutral voice; contextual delivery |
| Material | 12 scripts | 4 lines whose words suit any delivery | 3 dialogue excerpts |
| Clips | 12 × 2 systems = 24 | 4 × 3 = 12 | Not built |
| Listener task | Blind pair: prefer the first, the second or no difference, then rate each clip | Name the delivery heard, or "can't tell", and rate naturalness, warmth and firmness | Rate realism and usefulness for practice, 1 to 7 |
| Priority | P0 | P1 | P1 |

Core total: **36 clips, 2,806 characters.**

Expectations stated in advance: B is preferred more often than A; firm and neutral are confused more often than warm; contextual voice is rated above text for realism, with a smaller gap for usefulness. Being wrong is a valid finding.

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

- **Voice identity. The two systems do not share a speaker.** Confirmed on 25 December 2026. S1 compares *system plus voice*, never "the model" alone, and no result may be worded otherwise. The study report prints this by itself whenever the two sides differ in model.
- **Delivery control.** S2 depends on what the latest checkpoint of Sarvam's TTS model really offers. A delivery asked for through the model's documented controls is marked `control` in the answer key. One suggested only by the words is marked `wording`, and the two are never added together. We do not call either an emotion setting. Because the API ignores unknown fields silently, first prove that a control changes the audio: same text, extreme values, compare duration and waveform.
- **Repeat variation.** Synthesis is not guaranteed to be identical between calls. We make each clip once, so we can't say how much one take differs from the next. That is a limit of every result.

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
5. Try it with one person, who is not counted in the results. Fix instructions only.
6. Listeners complete the study at `/lab/study` with headphones.
7. Collect the files, run `npm run study`, publish the output unchanged.

## Stop rules and minimum result

If the latest checkpoint of Sarvam's TTS model is unavailable by 27 December, 6 PM IST, run S1 between two Bulbul voices or settings, describe it exactly as that, and tell the organisers in the feedback form. The submission is still valid with S1 alone and five listeners.

## The shared clips

Everybody hears the same files. Nothing is synthesised while a listener waits.

| Part | What it is |
| --- | --- |
| Sample set | `sample-1`: 32 real Bulbul recordings from two speakers. Already published with the site, free to use, for rehearsing the study and for people to try it |
| Experimental set | `exp-1`: Bulbul against the latest checkpoint of Sarvam's TTS model, 36 clips. **Not made.** It will stay in `private/corpora/`, is served only by this machine to this machine, and answers 404 on the public site |
| Blind list | What the listener's page loads: opaque clip names, the text, language, length, size and SHA-256 of each clip, and one checksum over the whole list |
| Answer key | A separate file: which voice and delivery made each clip, how the delivery was asked for, and how long the provider took to make it. The listener's page never loads it. The key for an experimental set never leaves this machine |

- A finished set is never changed. New clips need a new name. `npm run corpus` refuses to make an existing clip again, and never repeats a failed request unless told to.
- Each clip is checked against its SHA-256 before it plays. A changed clip is not played.
- Time to make a clip comes from the key. Time to load it in a browser is saved with each answer. They are never mixed. The sample clips have no making time, because it was not recorded.

| Command | Does |
| --- | --- |
| `npm run corpus` | Checks every set on this machine and prints the next plan: requests, characters and cost when known. Sends nothing |
| `npm run corpus -- --rehearse` | Makes a whole set of placeholder tones in a temporary folder. Sends nothing. Such a set is marked `rehearsal` and can't be counted |
| `npm run corpus -- --send --max-credits=N --approved="..."` | Makes what is missing. Refused without a price, the owner's words and a limit. Stops when one request in five has failed, or at once if the account can't use the model |

## What blinding does and doesn't do

It hides the voice names on the page, in the page's code and in the clip names. It shuffles the order, lets each voice open half the pairs in every language, and matches loudness.

It does not stop a listener from recognising a voice they know. For `sample-1`, somebody who reads the public repository can find the key. In person, whoever runs the session must not hint. We call it blind to labels, nothing stronger.

## Runbook

Steps 1 to 3 are done (25 December 2026). Step 5 needs the owner's yes in chat.

1. **Price.** The organiser gave an indication, not an exact figure. With the owner's approval, a planning price is set: `npm run latest -- --planning=N --source="..."`. It marks costs as estimates. The dashboard shows the real one.
2. **One request. Done, 25 December 2026, 14:00 UTC.** Line D-1, 33 characters, neutral, with nothing added. It worked. It is not repeated.
3. **Pilot clips. Done, 25 December 2026, 15:08 UTC.** Four lines in English, Hindi, mixed and Telugu, in both voices: 8 requests, 796 characters, none failed, 1.20 credits. The clips are private. They show that both sides work. They cannot answer the study's question. Checks are below. **Still to do:** the owner's private review at `/lab/review`, which exists only on this machine.
4. **Freeze.** A fluent reader approves the Hindi and mixed lines, word for word, on the review page. The notes for that reader are in [18](18-EXPERIMENT-DATASET-PLAN.md#for-the-fluent-reader). Check that the delivery controls change the sound.
5. **Make the clips.** Approved on 25 December 2026, on condition of steps 3 and 4: 30 requests and 7.036 credits at most. The program holds both limits, counts every request ever sent for the set, and refuses until the review is handed in and the lines are approved as they stand.
6. **Trial,** with one person who chooses "I'm only trying it out".
7. **Listeners.** One person at a time on this machine, with headphones, in Chrome at `http://localhost:3200/lab/study?corpus=exp-1`. Each saves a file. Put it in `experiments/listeners/`, which Git ignores.
8. **Count.** `npm run study -- --out=NAME` writes a JSON file and a Markdown summary into `experiments/runs/`, which Git also ignores. Publishing them is a separate decision.

If the latest checkpoint of Sarvam's TTS model can't be used in time, run the same study with `sample-1` and describe it as what it is: two speakers of one released model.

## Guide for a session with a real listener

**Nobody has taken part yet.** This is for whoever runs the session, once all 36 clips exist and a fluent reader has approved them.

- **Who:** 5 to 12 adults who understand English, Hindi or both. Not anyone who made or tuned the voices, and not the owner, who has heard the pilot. Each person picks only languages they understand well.
- **Before:** close other sound, plug in headphones, open the study in a fresh Chrome profile, and set a comfortable volume with a sample clip. The profile starts empty, so nobody sees another person's answers.
- **Say:** "You'll hear short lines and answer a few questions. There are no right answers. We save your answers with a random code and no name. You can stop at any time, and nothing is lost if you do."
- **Don't say** which voices are compared, how many there are, what we expect, or what others chose. If asked, answer after the last question.
- **During:** sit where you can't see the screen. Help with the page only, never with an answer.
- **After:** save the file into `experiments/listeners/`. Don't write a name on it or keep a list of who took part. A person who wants their answers removed says so before leaving, because the file can't be traced to them later.
- **Report** everyone who started, everyone who stopped early, and how many passed both attention checks. Nobody is removed for failing one: results are given for everyone, and again for those who passed. Don't look at results before the last session, and don't add people because of what they show.

## The pilot, checked by code

All eight were made at the first request, in the same format, and played to the end in Chromium. Nothing looks cut off, silent, clipped or damaged. The figures for time, sound level and cost are kept privately until Sarvam says they may be published. **This says nothing about pronunciation, naturalness or which voice is better.** Four clips a side are too few to compare speed.

## Checks for the other 30 clips

Six of the 36 clips come from the pilot unchanged. The other 30 need 30 requests and 2,190 characters, at most 7.036 credits. `npm run corpus -- --inspect --play=http://localhost:3200` does the checks and keeps the figures privately. For each clip: made once, never retried by itself; a stop when one request in five fails; format, level, clipping, silence at the ends, pauses and speaking rate; played to the end in a browser; one SHA-256 in the blind list. For the set: every line has both voices, the private settings are the same as in the pilot, no name or address in the list points at a voice, and the order is balanced. Then a fluent reader listens for wrong words before any listener starts.

## Change log

- **25 December 2026, before any listener.** A person now confirms that they are 18 or older and agree, and plays a sound check, before the first question. A file without that is not counted. The questions did not change, so the questionnaire is still version 2. Clips always play at full level and normal speed.
- **25 December 2026, before the other 30 clips.** They wait for the owner's review and a fluent reader. A pilot clip is taken over only if its line still has the same words. If HI-2 or MX-4 is reworded, two more requests are needed for each, which is outside the approval.
- **25 December 2026, before any audio for the study.** Added 8 pilot clips before the full set. Three of its four lines are also in the full set. Those six clips are taken over, not made again, so the first good take is still the one used. If the private settings change in between, they are made again under a new name.
- **25 December 2026, before any audio for the study.** Added a runbook and `npm run study`, so the way of counting is fixed before there are answers.
- **25 December 2026, version 2, still before any listener.** One shared set of clips instead of new clips for each listener. One take of each line instead of two, to halve the cost. One preference question instead of two, because the page asked only one. S2 has a screen, two attention checks are built, and S3 is put aside: it needs its own screen and more listeners than we can expect.
- Scripted rehearsals were run by the automatic tests. They are marked synthetic in the file, and `npm run study` leaves them out.

## Checked by code before a run

`src/features/lab/plan.ts` refuses a run that would prove nothing or cost an unknown amount. It checks that both sides speak the same scripts, that exactly one thing differs, that both prices are known, and which languages have no confirmed voice. `MEASURES` lists what is measured and by whom: listeners judge pronunciation, numbers, language switching, naturalness and audible delivery, always blind; clocks and counters record latency, failures and cost. **Nothing has been measured.** The Voice Lab screen does not show the plan yet.
