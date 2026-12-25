# 17. Evaluation methodology

Two evaluations, kept separate: **speech** (studies in [16](16-TTS-EXPERIMENT-PROTOCOL.md)) and **the simulator** (does it work, and is its feedback sound?).

## Listeners

- Target 8 to 12, minimum 5. Adults known to the owner, fluent in English and Hindi. Each person chooses the languages they understand well, and hears only those.
- This is a convenience sample. It describes these listeners and nobody else.
- Before starting they read what they agree to, confirm that they are 18 or older, and set the volume with a sound check. The words are in [32](32-LISTENING-STUDY.md).
- Ask: usual listening device, languages spoken comfortably, and which language they would choose for interview practice (tests assumption A1).

## The questionnaire, version 2

There is one, in `src/features/lab/questionnaire.ts`. The page shows it, each answer file names its version, and the analysis reads its labels from it. Changing a question, an option or a scale means a new version. Files with another version are named and left out of the count, never converted.

**One clip at a time, words hidden**

| Question | Answer | Required |
| --- | --- | --- |
| How did this clip come across? | Neutral, warm, firm, curious, hesitant, can't tell | Yes |
| How natural, how warm, how firm did it sound? | 1 to 5 each | Yes |

**In pairs, words shown**

| Question | Answer | Required |
| --- | --- | --- |
| How natural was each clip? Were the words said correctly? How easy was it to understand? | 1 to 5, for each clip | Yes |
| How smoothly did it move between Hindi and English? | 1 to 5, for each clip | Mixed lines only |
| Which clip do you prefer overall? | First, second, no difference | Yes |

A comment is always optional. Answers open only after every clip has played to its end. Answers can't be changed once given.

The quick blind test in the Lab is version 1, for one's own curiosity. `npm run study` counts such files on their own, never with the study.

## Attention checks

Two questions with one right answer, neither about taste.

| Check | Where | Question | Right answer |
| --- | --- | --- | --- |
| Listening | A third of the way through the pairs | English, Hindi, Telugu: which joining bonus did the clip mention? Mixed: how much time did the speaker ask for? | ₹50,000. One day |
| Reading | Two thirds of the way | "To show that you are reading, choose Four" | Four |

"I couldn't tell" is recorded as unsure. It is not a pass, and not a failure either.

## Who is counted

Fixed on 25 December 2026, before anybody took part. The code applies exactly these.

1. A file is counted when it is complete, unchanged since it was saved, and made with this questionnaire and the same clips as the others.
2. A file is counted only if the person confirmed that they are 18 or older, agreed to take part, and set the volume first.
3. A rehearsal, or a run filled in by a program, is never counted. The page marks a run as synthetic when the person says they are only trying it, or when the browser is driven by a program.
4. A second run by the same person is not counted. Its file is kept. We rely on their word: without accounts, we can't detect it.
5. **Nobody is removed for failing a check.** Results are given for everyone, and again for people who passed both.
6. Every file left out is listed with the reason.

The checksum in a file shows accidental damage or a careless edit. Someone determined could compute a new one.

## Analysis

| Study | Report | Do not report |
| --- | --- | --- |
| S1 | Counts for A, B and no difference, overall and per language; per-listener split; that the sides are different speakers | p-values, "significantly better", or a claim about the model alone |
| S2 | Confusion table of intended against perceived; how often the intended one was heard, next to the one in five that guessing among five deliveries gives. Asked by control and suggested by wording are kept apart | An "emotion accuracy score" |
| S3 | Every individual rating as a dot, plus the median | Means to two decimals |
| Objective | Median, minimum and maximum latency; failures as "1 of 24" | Percentages when there are fewer than 20 cases |

Shares appear only beside counts of 20 or more.

With 8 listeners and 12 pairs there are 96 answers, but they are **not** 96 independent opinions: the same people and scripts repeat. State this beside the result.

Permitted wording: "In our sample of 8 listeners, B was chosen in 58 of 96 trials." Not permitted: "Users prefer B." (These numbers are an example of wording, not a result.)

## Simulator checks

| Check | Method | Pass |
| --- | --- | --- |
| State consistency | 10-turn scripted sessions, 3 per scenario | No state contradiction |
| Valid structure | Share of live turns valid at first attempt and after one repair | At least 95% after repair; report the real figure |
| Evidence accuracy | Two people read 30 judgements beside the quoted turn and mark agree, disagree or can't tell | Report agreement; no pass mark |
| Calibration | From the same 30: do "clear" answers agree more often than "unclear" ones? | Descriptive only |
| Branch independence | Fork a turn; compare the original nodes before and after | Identical |
| Usability | 3 to 5 people try to fork a turn without help | Count who succeed, note where they stop |

## Separating kinds of evidence

Every published finding carries one label: **Measured** (instrument), **Rated** (people), or **Observed** (builder's note). The research page groups them this way.

## Feedback for Sarvam

A private report, separate from the public page: reproducible issues with script ID, language, what was expected, what was heard, request ID and severity; latency table; documentation gaps; three suggestions in priority order. It may name model details because it goes only to Sarvam. Keep it in `private/`.

Already found while planning, and reportable now: the TTS API ignores unknown fields without an error, which makes mistyped controls look as if they work; and the model support table's icons are missing from the Markdown version of the chat documentation.
