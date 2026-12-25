# 17. Evaluation methodology

Two evaluations, kept separate: **speech** (studies in [16](16-TTS-EXPERIMENT-PROTOCOL.md)) and **the simulator** (does it work, and is its feedback sound?).

## Listeners

- Target 8 to 12, minimum 5. Adults known to the owner, fluent in English and Hindi. A listener who does not know Hindi completes English trials only.
- This is a convenience sample. It describes these listeners and nobody else.
- Before starting they see: what they will do, how long it takes, that no name or voice is collected, and that they may stop at any time.
- Ask: usual listening device, languages spoken comfortably, and which language they would choose for interview practice (tests assumption A1).

## Attention check

S1 includes two trials where both clips are the same file. Report how often listeners said "no difference". Do not remove anyone afterwards; instead report results with and without listeners who failed both.

Each S1 session is 12 pairs plus 2 checks.

## Analysis

| Study | Report | Do not report |
| --- | --- | --- |
| S1 | Counts for A, B and no difference, overall and per language; per-listener split | p-values, "significantly better" |
| S2 | Confusion table of intended against perceived; share correct, next to the 1-in-4 chance level | An "emotion accuracy score" |
| S3 | Every individual rating as a dot, plus the median | Means to two decimals |
| Objective | Median, minimum and maximum latency; failures as "1 of 24" | Percentages when there are fewer than 20 cases |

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
