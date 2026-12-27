<h1><picture><source media="(prefers-color-scheme: dark)" srcset="public/brand/ananta-logo-white.svg"><img src="public/brand/ananta-logo-black.svg" alt="Ananta" width="320"></picture></h1>

**One conversation. Many possibilities.**

Experience a difficult conversation, rewind a turn and compare what two replies might communicate. Try the fictional client call on the home page, then take an edited line into Prepare. [Sample limits, observer guide and comparison protocol](docs/possibilities.md).

This branch is a local evolution of the original simulator. The public deployment and screenshots below describe the earlier release. No new deployment or human validation is implied.

## Earlier release

Ananta is a multilingual conversation simulator with a speech experiment lab. You practise a hard conversation with a character who has their own goals. When a moment goes badly, you go back to that turn, say something else, and see where it leads. Both versions stay on the map, so you can compare them.

> **Status, 26 December 2026.** The public site runs in **sample mode**, on mock providers: fixed rules play the characters and the voices are real speech, recorded earlier with Sarvam's Bulbul. On the development machine the same interface holds real conversations with Sarvam's released models, tried in 12 languages ([record](experiments/integration/2026-12-25.md)). Translation, CV reading and spoken descriptions were first tried for real on the same day, with invented people ([record](experiments/integration/2026-12-25-products.md)). The first eight clips of the voice study exist and stay private. Its other 30 clips are not made, nobody has taken part, and **there are no findings**. [What is verified and what isn't](docs/31-COMPLETION-MATRIX.md).

**Try it, in sample mode:** [ananta-two.vercel.app](https://ananta-two.vercel.app) · [![CI](https://github.com/sudeepreddygowni/ananta/actions/workflows/ci.yml/badge.svg)](https://github.com/sudeepreddygowni/ananta/actions/workflows/ci.yml)

![The landing page: the word Ananta over an endless blue network of conversation turns](docs/images/landing.png)

![A map of 21 conversation turns, with the chosen route in blue](docs/images/atlas.png)

| One moment, answered twice | The workspace |
| --- | --- |
| ![Two answers to the same offer lead to two different figures](docs/images/fork.png) | ![A client call beside the dial that maps its branches](docs/images/simulation.png) |
| **Comparing two branches** | **The Voice Lab** |
| ![Two branches side by side with a table of differences](docs/images/compare.png) | ![Compare Voices: one Hindi line in two recorded voices, with their waveforms and the settings beside them](docs/images/lab.png) |

## The problem

People prepare for interviews and pay talks by reading advice or rehearsing in their heads. Neither answers back. A real conversation happens once, often in a mix of languages, and there is no way to find out what a different sentence would have done.

**Who it is for:** people about to have a conversation that matters, such as a first interview, a pay talk or a hard talk at home, in the languages they will really speak.

**Why branches matter:** one rehearsal shows you one outcome. Two answers from the same moment show you what the answer changed. Each path is one simulated possibility, never a prediction.

## What works today

| Area | What you can do |
| --- | --- |
| Prepare | Describe a conversation that is coming, pick the lines you dread, hear the recorded ones, answer, compare two answers, and print one page to take with you. Kept in your browser. It uses no model yet: common lines are written by hand and notes come from fixed rules |
| Scenarios | Eleven conversations in six groups: career, negotiation, education, business, everyday and public speaking. Two characters each and three levels of difficulty. The job interview and the salary offer have samples in English, Hindi, Telugu and Hindi and English mixed. The other nine have an English sample, and need a live model for other languages |
| Voices | Real Bulbul speakers, one female and one male, named on the page. The sample has a male voice for three conversations. The rest say that they have no recording |
| Modes | Guided gives a hint at every turn, Practice helps when you ask, Challenge asks harder questions and gives no help |
| Help | A hint, the reason behind it, steps, useful phrases and two ways to answer, with gaps for facts only you know. Nothing is sent for you |
| Languages | Twelve options for a live conversation: English, Hindi, Hindi and English mixed, Telugu and eight more. The public sample has four. Read hints and feedback in another language than the one you practise: English, Hindi or Telugu. [What each language can do](docs/30-LANGUAGE-CAPABILITIES.md) |
| Your own work | In a job interview, add a CV, describe yourself aloud or type, check every detail, paste the job, and be asked about it. The sample uses an invented person and never your file |
| Translation | Read one line in another language when you ask. The original always stays |
| Conversation | Check your microphone, type or record a reply, hear your recording, edit the transcript, replay any line, recover from errors without losing your words |
| Map | A dial drawn from your own conversation: rings are turns, and each new answer leaves as a branch. Return to any of them, answer again, and move around by mouse, touch, keyboard or a plain text list |
| Review | What worked, what to work on and one next exercise; feedback that quotes your own words, other ways to say an answer, turn-by-turn replay, two branches compared, JSON and text export, deletion |
| Voice Lab | **Speech Studio** plays one line in one voice. **Compare Voices** puts two side by side and says what differs. **Blind Listening** hides which is which until the end. **Results** keeps your answers and exports them as JSON and CSV. Waveforms are drawn from the real samples |
| Listening study | Everyone hears the same checksummed clips, without knowing whose they are. One versioned questionnaire, two attention checks, and a script that counts the answers by rules fixed in advance |
| Research | The questions, method and limits, with every result marked pending |

There are no accounts and no analytics.

## What the public site can't do

It has no key and calls no model, so nobody can spend anything there.

- Characters follow fixed rules. They don't understand you as a language model would.
- Voices are recordings. Your own words in the Voice Lab get no speech, and the page says so.
- What you say into the microphone is not transcribed. You get an example transcript, labelled as one, to edit.
- A CV is never read. The sample shows an invented person.
- The private review and every clip from the voice study are missing on purpose.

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

## Sarvam AI in this project

Seven released products run live on the development machine, and Bulbul's recorded voices play on the public site. Each product has an interface in [`src/providers/types.ts`](src/providers/types.ts), a mock in [`src/providers/mock/`](src/providers/mock/) and an adapter in [`src/providers/sarvam/`](src/providers/sarvam/), and all are switched off in public.

| Product | Job | State |
| --- | --- | --- |
| Saaras | Spoken replies to text | Used live |
| Sarvam 105B | The character and the help with an answer | Used live |
| Bulbul | The voices, and the baseline in experiments | Used live, and recorded for the public site |
| Sarvam Prism | Narrow feedback questions, answered with a probability | Used live |
| Mayura | One line in another language, when asked | Six real requests. Useful, but it can change the meaning, so the original always stays in view |
| Document AI | A CV into details you can correct | Four invented CVs read for real. Closed to real people's CVs |
| Dictate | A spoken description into the same details | Three short real requests |
| The latest checkpoint of Sarvam's TTS model | Expressive speech, the subject of the Voice Lab | Five clips made, all private. No findings yet |

## How the research works

Does it matter how a practice partner sounds? Listeners hear the same line in two voices, rate both and choose one. They also hear single clips and name the delivery. The page never tells them which voice is which, and never loads the answer key. The questions, the rules for counting and our expectations were written before any clip was made. Results will be plain counts with their limits beside them, and no claims about people who weren't asked. See the [protocol](docs/16-TTS-EXPERIMENT-PROTOCOL.md) and the [questionnaire](docs/17-EVALUATION-METHODOLOGY.md).

## Security and privacy

- Conversations stay in your browser. The server stores no words and no audio, and its logs hold none.
- The public site has no key, so nobody can spend anything there.
- In live mode, every call needs a signed access cookie, a request number used once, a known price and room under five spending limits, all checked in one database statement. One switch stops everything.
- Text from people and from models is checked against a schema and shown as plain text.

## Run it

You need Node 24. No key and no network service is needed.

```bash
git clone https://github.com/sudeepreddygowni/ananta.git && cd ananta
npm ci
npm run dev
```

Then open http://localhost:3000.

**Sample mode and live mode.** Without a key you run the sample, as on the public site: fixed rules choose the words, and nothing leaves your computer. Its voices are recordings in `public/voice/`. A line without one is shown but not spoken. Live mode needs a key, a shared database for its spending limits, and the owner's machine. All settings are described in [`.env.example`](.env.example).

| Command | Does |
| --- | --- |
| `npm run check` | Types, lint, unit and integration tests, publication scan |
| `npm run live` | The app with real models, on this machine only. Needs private settings |
| `npm run corpus` | Checks the study's clips. Sends nothing |
| `npm run study` | Counts listeners' files. Sends nothing |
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
src/features/lab/         speech studio, comparison, blind test, listening study, analysis
src/features/languages/   what each language can do
src/features/assist/      help with an answer
src/features/profile/     an interview about your own work: details, plan, coverage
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
2. Make the study's clips with the latest checkpoint of Sarvam's TTS model.
3. Run the listening study with real people and publish what it shows, whichever way it goes.

Plans and decisions are in [`docs/`](docs/). Start with the [handoff](docs/29-HANDOFF.md).

## Credits and licences

Built by Sudeep Reddy for the Sarvam AI Year-End Hackathon 2026, with Claude Code as a coding assistant. This is an independent entry, not a Sarvam product.

The visual direction comes from **Horizon**, a design study made for Ananta before the hackathon. Its principles were reused and its code was not: see [provenance](docs/10-HORIZON-REFERENCE-AUDIT.md#provenance). Fonts are Inter Tight, JetBrains Mono and Anek Devanagari, under the SIL Open Font License. Dependencies keep their own licences.

No licence has been chosen for this repository yet, so the code is public to read but not licensed for reuse.
