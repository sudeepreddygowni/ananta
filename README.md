# ANANTA

**Experience the conversation before it happens.**

> **Status: planning stage (Phase 00, 25 December 2026).** There is no application code yet. Everything below describes what we intend to build.

ANANTA lets you rehearse an important conversation out loud with a character who has their own goals. When a moment goes badly, you go back to that turn, say something else, and hear a different continuation. Both versions stay on the map, so you can compare them.

It will have two connected parts:

- **Simulator.** Spoken practice for a job interview and an offer negotiation, in English, Hindi and mixed Hindi-English.
- **Voice Lab.** Controlled, repeatable listening experiments that ask whether expressive synthetic speech makes these simulations more realistic and useful.

## Planned use of Sarvam AI

| Product | Role |
| --- | --- |
| Saaras v4 | Turns spoken replies into text |
| Sarvam 105B | Plays the character and drives the scenario |
| Bulbul | Stable voice, and the baseline in experiments |
| Sarvam Prism | Answers narrow feedback questions with a probability |
| Sarvam's latest TTS model | Expressive character speech and the subject of the Voice Lab |

## What ANANTA is not

It does not predict how a real person will respond. It is not a psychological assessment, a hiring tool or an official service. A branch is one simulated possibility.

## Documents

Planning documents are in [`docs/`](docs/). Start with the [project brief](docs/00-PROJECT-BRIEF.md) or the [handoff](docs/29-HANDOFF.md). Setup steps will be added with the first runnable code.

ANANTA is an independent team in the Sarvam AI Year-End Hackathon 2026. This is not a Sarvam AI product.
