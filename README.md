<h1><picture><source media="(prefers-color-scheme: dark)" srcset="public/brand/ananta-logo-white.svg"><img src="public/brand/ananta-logo-black.svg" alt="Ananta" width="320"></picture></h1>

**Experience the conversation before it happens.**

Ananta is a multilingual conversation simulator with a speech experiment lab. You practise a hard conversation with a character who has their own goals. When a moment goes badly, you go back to that turn, say something else, and see where it leads. Both versions stay on the map, so you can compare them.

> **Status, 25 December 2026.** The public site runs on **mock providers**: fixed rules play the characters and the voices are real speech, recorded earlier with Sarvam's Bulbul. On the development machine the same interface holds real conversations with Sarvam's released models, tried in 12 languages ([record](experiments/integration/2026-12-25.md)). Sarvam's latest TTS model has not been called. No research result exists yet.

**Live, in mock mode:** [ananta-two.vercel.app](https://ananta-two.vercel.app) · [![CI](https://github.com/sudeepreddygowni/ananta/actions/workflows/ci.yml/badge.svg)](https://github.com/sudeepreddygowni/ananta/actions/workflows/ci.yml)

![The landing page: the word Ananta over an endless blue network of conversation turns](docs/images/landing.png)

![A map of 21 conversation turns, with the chosen route in blue](docs/images/atlas.png)

| One moment, answered twice | The workspace |
| --- | --- |
| ![Two answers to the same offer lead to two different figures](docs/images/fork.png) | ![A client call beside the dial that maps its branches](docs/images/simulation.png) |
| **Comparing two branches** | **The Voice Lab** |
| ![Two branches side by side with a table of differences](docs/images/compare.png) | ![Two recorded voices on the same line, with their waveforms](docs/images/lab.png) |

## The problem

People prepare for interviews and pay talks by reading advice or rehearsing in their heads. Neither answers back. A real conversation happens once, often in a mix of languages, and there is no way to find out what a different sentence would have done.

## What works today

| Area | What you can do |
| --- | --- |
| Scenarios | Eleven conversations in six groups: career, negotiation, education, business, everyday and public speaking. Two characters each and three levels of difficulty. The job interview and the salary offer have samples in English, Hindi, Telugu and Hindi and English mixed. The other nine have an English sample, and need a live model for other languages |
| Voices | Real Bulbul speakers, one female and one male, named on the page. The sample has a male voice for three conversations. The rest say that they have no recording |
| Modes | Guided gives a hint at every turn, Practice helps when you ask, Challenge asks harder questions and gives no help |
| Help | A hint, the reason behind it, steps, useful phrases and two ways to answer, with gaps for facts only you know. Nothing is sent for you |
| Languages | Practise in one language and read hints and feedback in another: English, Hindi or Telugu. [What each language can do](docs/30-LANGUAGE-CAPABILITIES.md) |
| Conversation | Check your microphone, type or record a reply, hear your recording, edit the transcript, replay any line, recover from errors without losing your words |
| Map | A dial drawn from your own conversation: rings are turns, and each new answer leaves as a branch. Return to any of them, answer again, and move around by mouse, touch, keyboard or a plain text list |
| Review | What worked, what to work on and one next exercise; feedback that quotes your own words, other ways to say an answer, turn-by-turn replay, two branches compared, JSON and text export, deletion |
| Voice Lab | Two voices on one line, drawn from their real samples on one time scale. Switch between them at the same point, rate both, or take a blind test of preference, naturalness, clarity, pronunciation and expressiveness, with loudness matching and seeded order. Results export as JSON and CSV |
| Research | The questions, method and limits, with every result marked pending |

Conversations stay in your browser. There are no accounts, no analytics and no database.

## How a turn works

```mermaid
flowchart LR
  U[Your reply] --> A[API route]
  A --> C[Character provider<br/>proposes a turn]
  C --> E[Engine<br/>checks the rules]
  E --> N[New node in the tree]
  N --> S[Speech provider]
  N --> J[Feedback provider<br/>must quote the reply]
```

**The model proposes, the engine decides.** A character can suggest raising the offer, but a pure function checks the hidden ceiling, the largest step and the number of moves before anything changes. Nodes are never edited. Answering again adds a sibling, so an old branch can't be altered by a new one. Feedback whose quote can't be found in your reply is thrown away.

## Planned use of Sarvam AI

The released models run on the development machine. The latest TTS model has not been called. Each has an interface in [`src/providers/types.ts`](src/providers/types.ts), a mock in [`src/providers/mock/`](src/providers/mock/) and an adapter in [`src/providers/sarvam/`](src/providers/sarvam/), and all are switched off in public.

| Product | Job |
| --- | --- |
| Saaras | Spoken replies to text |
| Sarvam 105B | The character |
| Sarvam's latest TTS model | Expressive speech, and the subject of the Voice Lab |
| Bulbul | A steady voice, and the baseline in experiments |
| Sarvam Prism (optional) | Narrow feedback questions, answered with a probability |

## Run it

You need Node 24. No key and no network service is needed.

```bash
git clone https://github.com/sudeepreddygowni/ananta.git && cd ananta
npm ci
npm run dev
```

Then open http://localhost:3000.

**Mock mode** is all you can run. Its voices are recordings in `public/voice/`. A line without one is shown but not spoken. Live mode needs a key, a shared database for its spending limits, and the owner's machine. All settings are described in [`.env.example`](.env.example).

| Command | Does |
| --- | --- |
| `npm run check` | Types, lint, unit and integration tests, publication scan |
| `npm run live` | The app with real models, on this machine only. Needs private settings |
| `npm run build` then `npm start` | Production build |
| `npx playwright install chromium webkit` | Browsers for the next command, once |
| `npm run test:e2e` | Journeys, eight screen sizes and accessibility checks, on the production build |
| `npm run scan -- --history` | Looks for secrets and private material in files, bundle and every commit |

## Where things are

```
src/app/                  pages and API routes
src/features/scenarios/   the catalogue: characters, topics, rules, sample lines
src/features/simulation/  engine (pure functions), session, workspace
src/features/graph/       the conversation map
src/features/landing/     hero, threads and map on the first page
src/features/art/         runs artwork only while it is visible
src/features/network/     hyperbolic geometry and the character renderers
src/features/review/      evidence, outcome, comparison
src/features/lab/         comparison bench, blind test, results
src/features/languages/   what each language can do
src/features/assist/      help with an answer
src/providers/            interfaces, mocks and disabled adapters
src/server/               gateway, access and spending limits
src/schemas/              every contract, in Zod
src/lib/storage/          browser storage behind an interface
tests/                    unit, integration, end-to-end
docs/                     decisions, plans, build log
```

Built with Next.js, React, TypeScript, Zod and idb. The artwork is our own WebGL2 and Canvas 2D code, with no graphics or animation library.

## Known limits

- The mock characters recognise patterns. They miss meaning that a language model would catch.
- Example transcripts are not what you said. The app says so and lets you edit them.
- Hindi, mixed and Telugu text is a draft. A fluent speaker has not checked them.
- Tested in Chromium, with key journeys also in WebKit at phone size. **Not tested:** Firefox, real phones, real microphones on them, and screen readers.
- Clearing your browser's data deletes your conversations. Export what you want to keep.

Ananta is for practice. It does not predict what a real person will do, assess your psychology or decide who should be hired.

## Next

1. Open live mode to judges behind a code and a shared spending limit. It works on the development machine today.
2. Add Sarvam's latest TTS model to the Voice Lab.
3. Run the listening study and publish what it shows, whichever way it goes.

Plans and decisions are in [`docs/`](docs/). Start with the [handoff](docs/29-HANDOFF.md).

## Credits and licences

Built by Sudeep Reddy for the Sarvam AI Year-End Hackathon 2026, with Claude Code as a coding assistant. This is an independent entry, not a Sarvam product.

The visual direction comes from **Horizon**, a design study made for Ananta before the hackathon. Its principles were reused and its code was not: see [provenance](docs/10-HORIZON-REFERENCE-AUDIT.md#provenance). Fonts are Inter Tight, JetBrains Mono and Anek Devanagari, under the SIL Open Font License. Dependencies keep their own licences.

No licence has been chosen for this repository yet, so the code is public to read but not licensed for reuse.
