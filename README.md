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

The [provider interfaces](src/providers/types.ts) cover Saaras transcription, Sarvam 105B conversation and coaching, Bulbul speech, Mayura translation, Prism assessment and optional Document AI input. Language and recording coverage vary. Check translations against the original wording. The implication comparison uses local rules and transcript evidence.

## Evidence and limits

- The client call has the most detailed implication analysis. Rules can miss paraphrases, negation or context. Separate explicit wording, possible interpretations and open questions. Simulated reactions cannot predict what someone will do.
- The separate Say it back exercise checks a listener’s independent response. Its multilingual reliability remains under investigation, including Telugu. There is no completed human validation or demonstrated advantage over other tools.
- Voice Lab provides a public Bulbul listening exercise. The [research snapshot](src/features/research/figures.ts) records eight private pilot clips, six matching the planned 36-clip study. No listener findings are available. Recordings from Sarvam's latest TTS model stay private. Both systems used the same configured speaker name within each evaluated language. Underlying speaker identity and acoustic equivalence remain unverified.
- A separate proposed listening task would check recall of numbers, deadlines and conditions. See the [evaluation guide](docs/possibilities.md) for the proposed comparison. Earlier design and build notes describe their respective milestones.

## Verify changes

Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` and `npm run scan -- --history`. With Playwright Chromium installed, run `npm run test:e2e -- --project=chromium` after the build. Keep secrets, personal data, research recordings and local exports out of version control.

## Credits and licences

Built by Sudeep Reddy for the Sarvam AI Year-End Hackathon 2026, with Claude Code as a coding assistant. This is an independent entry, not a Sarvam product.

The visual direction comes from **Horizon**, a design study made for Ananta before the hackathon. Its principles were reused and its code was not: see [provenance](docs/10-HORIZON-REFERENCE-AUDIT.md#provenance). Fonts are Inter Tight, JetBrains Mono and Anek Devanagari, under the SIL Open Font License. Dependencies keep their own licences.

No licence has been chosen for this repository yet, so the code is public to read but not licensed for reuse.
