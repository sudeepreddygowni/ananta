# 00. Project brief

> Historical milestone. See [ANANTA — One conversation. Many possibilities.](../README.md) for the current product, sample walkthrough and research status.

Status: proposed, awaiting owner approval. Date: 25 December 2026.

## The product in one paragraph

You are about to have a conversation that matters. ANANTA lets you have it first, out loud, with a character who wants something specific and remembers what you said. When a turn goes wrong, you return to it, answer differently, and hear another continuation. The two paths sit side by side with the exact words that separated them. The same engine powers a Voice Lab that tests whether expressive speech makes the rehearsal more realistic and useful.

## The idea that joins both halves

A conversation can fork in two ways:

| Fork | What changes | What stays fixed | Question it answers |
| --- | --- | --- | --- |
| **Word fork** | Your reply | The character, their goals and their limits | "What if I had said something else?" |
| **Voice fork** | How the character's line is spoken | The words | "Does it land differently when said differently?" |

Word forks are the practice product. Voice forks are the research instrument. They share one graph and one data model, so the Lab is part of the product rather than a page added for track eligibility.

## Who it is for

Primary: early-career job seekers in India who will interview or negotiate in English, Hindi or a mix. Secondary: the Sarvam speech team, who receive structured findings on Sarvam's latest TTS model.

## The two MVP scenarios

| | The Interview | The Offer |
| --- | --- | --- |
| Situation | A behavioural round for a first or second job | An HR call about salary after selection |
| Character | Hiring manager testing one claim in depth | HR lead with a fixed budget they do not reveal |
| Why it suits branching | A vague answer leads to a harder follow-up | Money makes the difference between branches measurable |
| Evidence | Trials show simulated interviews improve skill and confidence | A controlled study shows coached practice improves negotiated price |

Evidence and its limits are in [01](01-PROBLEM-RESEARCH.md). Not selected: public speaking (needs an audience model), language tutoring (crowded), customer service and public services (weaker personal stake, and a risk of looking like an official service).

## Success

1. A judge can finish a five-turn spoken session, fork one turn and compare both branches without help.
2. The Voice Lab holds at least one completed blind comparison with raw data and honest limits.
3. The public repository visibly uses Saaras, Sarvam 105B and Bulbul for real work.
4. The app still demonstrates the full flow, clearly labelled, if every live API is down.

## Constraints

Solo builder, five calendar days, 1,100 credits, limited Claude usage, no paid infrastructure. Official close: midnight IST between 29 and 30 December. Internal deadline: 29 December, 6:00 PM IST.

## Decision log

| ID | Decision | Why | Reverse it by |
| --- | --- | --- | --- |
| D1 | Interview and Offer scenarios | Best evidence; shared world, so one engine serves both | Swapping a scenario file |
| D2 | Beta Testers as the main track | Owner has access; only one main track is allowed | Submitting under Open Initiative |
| D3 | Conversation **tree**, append-only | Nothing needs merged branches; simpler to restore and draw | Adding a second parent field |
| D4 | Model proposes, engine decides state | Keeps hidden limits fixed so branches are comparable | Loosening the reducer |
| D5 | `sarvam-105b-conversations` for the character, `sarvam-105b` for the session summary | Documented for real-time dialogue vs deeper reasoning | One config value |
| D6 | Sarvam Prism for feedback judgements | Returns a probability per answer, so the app can say "unclear" | Falling back to 105B with quotes |
| D7 | No database for conversations; IndexedDB in the browser. Live mode will need a small one for spending counters only ([20](20-CREDIT-MANAGEMENT.md)) | Private by default, nothing to operate | Adding a storage adapter |
| D8 | Client converts recordings to 16 kHz mono WAV | One format on every browser, with a true duration the server can check | Sending the original container |
| D9 | CSS Modules, no UI kit | The design is bespoke; fewer dependencies | Adding Tailwind later |
| D10 | Latest TTS configured through a private server value | The public repository must not reveal its interface | Hard-coding after public launch |
| D11 | Public site runs on fixtures; live mode needs a code | Credits cannot be drained by strangers | Opening live mode |

Evidence for each is in the linked technical documents.
