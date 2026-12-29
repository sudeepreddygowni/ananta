# ANANTA — One conversation. Many possibilities.

[Try the sample](https://ananta-two.vercel.app) · [Scenarios](https://ananta-two.vercel.app/scenarios) · [Voice Lab](https://ananta-two.vercel.app/lab) · [Research](https://ananta-two.vercel.app/research)

“I can do Friday.” Does that mean a prototype or the whole app? A reply can sound confident and still leave the other person guessing. ANANTA lets you rehearse a difficult conversation, revisit a turn and see how a different answer changes what you appear to offer.

## Try a conversation

1. **Experience.** Choose **Try a client call** or pick a scenario such as an interview. Listen to the simulated counterpart and answer in your own words. The next turn adapts to your response.
2. **Explore.** Rewind a reply and answer differently. The original path stays available. Use the conversation map or the list of turns to revisit alternatives.
3. **Understand.** In the client call, choose **Compare replies**. Compare “I can do Friday” with “I can send a prototype by Friday if I get the files today.” Check the quoted words behind each reading. Which deliverable is named? What condition was added? Is a price agreed?
4. **Prepare.** Choose a reply or write your own, edit it, then **Save to Prepare**. The card is a separate local copy. Nothing is sent to a client or turned into a real agreement.

## Run locally

Use Node.js 24 and npm. A fresh checkout runs the sample without provider credentials.

```sh
git clone https://github.com/sudeepreddygowni/ananta.git
cd ananta
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Installation and the first compilation need network access for packages and fonts. Use fictional details. On a shared machine, remove both the session and saved card or use a disposable browser profile.

| Mode | What happens |
| --- | --- |
| Sample | Rules select responses. Prerecorded Sarvam Bulbul voices play where available. Other lines appear as text. Microphone rehearsal stays local. Prepared sample transcripts do not demonstrate live speech recognition. |
| Live | Separately configured server adapters can send inputs to Sarvam and incur charges. Provider credentials, access controls, a shared spending ledger and operator enablement are required. Keep live mode disabled for sample use. See the [configuration template](.env.example). |

The public demo requires no login. For local sample mode use `ANANTA_PROVIDER_MODE=mock` and `ANANTA_LIVE_ENABLED=false` or leave all settings unset. The live provider boundary is restricted to local development. A deployed Vercel instance cannot opt in through environment variables alone.

## Architecture and privacy

The Next.js client stores sessions, turns and cards in browser IndexedDB. Rewind makes a sibling turn under the same parent. The [tree functions](src/features/simulation/engine/tree.ts) select only the path to that parent. The [turn route](src/app/api/turn/route.ts) validates the request, the provider proposes a response and a [deterministic reducer](src/features/simulation/engine/reducer.ts) checks state transitions. The [English client dialogue](src/providers/mock/client.ts) reconstructs proposed terms from the path. [Comparison](src/features/implications/read.ts) quotes the first differing answer on each selected branch. The map and accessible list use the same saved turns.

Sample replies travel to the application server for rule-based processing. Use fictional inputs. Local microphone rehearsal in the client sample does not upload your recording for transcription. A pre-recorded line is selected by text, language and speaker. There are 399 public Bulbul files across the application. New client lines without a matching clip are labeled text only.

Private live operation requires `ANANTA_PROVIDER_MODE`, `ANANTA_LIVE_ENABLED`, `SARVAM_API_KEY`, `ANANTA_SESSION_SECRET`, `ANANTA_DEMO_CODE`, `ANANTA_DATABASE_URL` and `ANANTA_GLOBAL_BUDGET_CREDITS`. The [template](.env.example) lists optional access, session and request limits. Keep credentials on the server. Live calls require authorized access and a durable spending reservation. Do not use real CVs or personal data in the sample.

## Where Sarvam fits

All seven listed adapters are [implemented](src/providers/sarvam/index.ts). Historical development checks used released services with fictional inputs. See the [conversation checks](experiments/integration/2026-12-25.md) and [additional integration checks](experiments/integration/2026-12-25-products.md). These checks establish connectivity on those examples. They do not establish language quality.

| Service | Previously exercised on the development machine | Public sample |
| --- | --- | --- |
| Sarvam 105B | Character responses, coaching and interview planning | Rules and prepared examples |
| Saaras | Speech transcription | Prepared transcripts where supported. Type the client reply |
| Bulbul | Speech generation | Prerecorded speech for matching lines and Voice Lab |
| Prism | Structured feedback questions | Rule-based feedback |
| Mayura | On-demand translation | Prepared examples with originals |
| Document AI | Extraction from fictional CVs | Example profile data |
| Dictate | Structured details from spoken descriptions | Prepared examples |

## Feedback that changed the client call

Harsha, an external hackathon builder, liked the map and side-by-side comparison on a phone and noticed Farah repeated the festival prompt even after receiving a price and date. We reproduced that behavior with three different replies. Farah now distinguishes an offer, a price and date, and a prototype. Try “I can deliver the full app for ₹25,000 by Friday.” Rewind and try “I can show a prototype by Friday, not the full app.” Compare the fee question with the test-order question. The revised behavior has automated regression coverage. No follow-up evaluation is claimed.

See the [submission factsheet](docs/submission.md).

## Evidence and limits

- The client sample and automatic implication cues are English-only. Other scenarios support different languages. The dialogue uses a finite set of reactions and can misread mixed terms, indirect answers and dates. A missing price match does not mean free work. Rules can miss paraphrases, negation or context. Separate explicit wording, possible interpretations and open questions. Simulated reactions cannot predict what someone will do.
- The separate Say it back exercise checks a listener’s independent response. Its multilingual reliability remains under investigation, including Telugu. There is no completed human validation or demonstrated advantage over other tools.
- Voice Lab provides a public Bulbul listening exercise. The [research snapshot](src/features/research/figures.ts) records eight private pilot clips, six matching the planned 36-clip study. No listener findings are available. Recordings from Sarvam's latest TTS model stay private. Both systems used the same configured speaker name within each evaluated language. Underlying speaker identity and acoustic equivalence remain unverified.
- A separate proposed listening task would check recall of numbers, deadlines and conditions. See the [evaluation guide](docs/possibilities.md) for the proposed comparison. Earlier design and build notes describe their respective milestones.

## Verify changes

Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` and `npm run scan -- --history`. With Playwright Chromium installed, run `npm run test:e2e -- --project=chromium` after the build. Keep secrets, personal data, research recordings and local exports out of version control.

## Credits and licences

Built by Sudeep Reddy for the Sarvam AI Year-End Hackathon 2026, with Claude Code as a coding assistant. This is an independent entry, not a Sarvam product.

The visual direction comes from **Horizon**, a design study made for Ananta before the hackathon. Its principles were reused and its code was not: see [provenance](docs/10-HORIZON-REFERENCE-AUDIT.md#provenance). Fonts are Inter Tight, JetBrains Mono and Anek Devanagari, under the SIL Open Font License. Dependencies keep their own licences.

No licence has been chosen for this repository yet, so the code is public to read but not licensed for reuse.
