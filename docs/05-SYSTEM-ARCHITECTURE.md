# 05. System architecture

One Next.js application. The browser owns the session; the server is a thin, stateless layer that holds the key, checks limits and calls Sarvam.

```
Browser
  UI (React)  ->  engine (pure reducer)  ->  IndexedDB (sessions, character audio)
      |
      | JSON or WAV, same contracts in both modes
      v
Next.js route handlers (Node runtime)
  validate -> authorise -> budget check -> provider registry
                                             |-- mock/   fixtures, no network
                                             |-- sarvam/ live
```

## Stack

| Choice | Version seen 25 Dec 2026 | Why | Alternative rejected |
| --- | --- | --- | --- |
| Node | 24.24.0 (installed, works) | LTS; satisfies every package below | Node 26: local install broken |
| Next.js App Router | 16.5.3 | UI and API in one deployable | Vite plus a separate server: two things to run |
| React | 19.3.1 | Required by Next | None |
| TypeScript, strict | 7.1.2 latest | Contract safety | **Unverified:** compatibility of 7.x with Next and ESLint. Use what `create-next-app` pins |
| Zod | 4.6.7 | One schema for types, API input and model output | Hand-written checks |
| `sarvamai` SDK | 1.1.25 | Sarvam's docs recommend it; makes product use obvious to reviewers | Raw `fetch` for public products |
| Raw `fetch` | built in | Latest TTS only, because its interface must stay private | SDK, which may reject an unlisted model |
| `idb` | 8.0.4 | Small promise wrapper for IndexedDB | localStorage: too small for audio |
| CSS Modules | built in | Bespoke design, no runtime | Tailwind: fine, but adds nothing here |
| Vitest, Playwright, axe | 5.1.2, 1.66.1, 4.14.1 | Unit, end-to-end, accessibility | None |

State management is `useReducer` plus context. No state library, animation library or component kit in P0.

## Provider interfaces

```ts
interface SpeechRecognizer { transcribe(i: TranscribeInput, c: CallContext): Promise<TranscribeResult> }
interface CharacterModel  { respond(i: RespondInput, c: CallContext): Promise<ModelTurn> }
interface Judge           { assess(i: AssessInput, c: CallContext): Promise<Judgement[]> }
interface SpeechSynth     { capabilities(): SynthCapabilities
                            synthesize(i: SynthInput, c: CallContext): Promise<SynthResult> }
```

`CallContext` carries an abort signal, session token, idempotency key and logger. Conversation state, storage, experiments and evaluation are plain modules, not providers, because they never leave our code.

`capabilities()` drives the interface: the Voice Lab can only render a control that the active synthesiser declares. This is how we avoid inventing parameters.

## Routes handled by the server

| Route | Input | Output | Function limit |
| --- | --- | --- | --- |
| `POST /api/session` | scenario, settings, optional demo code | signed session token, mode | 10 s |
| `POST /api/transcribe` | WAV, 1 MB maximum | transcript, words, language | 30 s |
| `POST /api/turn` | session token, path of nodes, reply | validated turn | 45 s |
| `POST /api/speech` | text, language, voice, controls | audio bytes, metadata in headers | 45 s |
| `POST /api/assess` | path of nodes, node to assess | judgements | 30 s |
| `GET /api/capabilities` | none | mode and allowed controls | 5 s |

`/api/speech` returns neutral voice names only. It accepts the public voice keys `stable` and `latest`.

## Modes

`ANANTA_PROVIDER_MODE` selects the default provider set on the server. Live calls also need `ANANTA_LIVE_ENABLED=true`, an API key and a valid session token. The response always includes `source: "live" | "fixture"`, and the UI labels fixtures from that field. The frontend is the same in both modes.

A live failure is **never** silently replaced with a fixture. The user sees the failure and can retry, type, or switch to a labelled demo session.

## Project structure

```
src/
  app/            routes and api handlers
  components/     shared UI, audio controls, artwork
  features/       scenarios, simulation (engine inside), graph, review, voice-lab
  providers/      types.ts, registry.ts, mock/, sarvam/
  schemas/        Zod contracts (docs/09)
  lib/            audio, storage, security
fixtures/         scripted sessions and tone audio
experiments/      protocol, scripts, results that may be public
tests/            unit, integration, e2e
```

Changes from the proposal: `types/` is dropped (types are inferred from Zod), `config/` is folded into the module that uses it, and `lib/ai` and `lib/validation` are covered by `providers/` and `schemas/`.

## Trade-offs accepted

- Sessions do not follow the user between devices. That is the price of not storing conversations.
- Without a database, a global spending cap cannot be enforced exactly. The controls and the remaining gap are in [20](20-CREDIT-MANAGEMENT.md).
- Turn-based voice feels slower than a call. It is far more reliable, and we measure the wait instead of hiding it.
