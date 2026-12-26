# 05. System architecture

One Next.js application. The browser owns the session; the server is a thin, stateless layer that holds the key, checks limits and calls Sarvam.

```
Browser
  UI (React)  ->  engine (pure reducer)  ->  IndexedDB (sessions, character audio)
      |
      | JSON or WAV, same contracts in both modes
      v
Next.js route handlers (Node runtime)
  src/app/api/*          what each route reads, costs and returns
  src/server/gateway.ts  size cap -> origin -> schema -> time limit -> provider
                         live only: configured? -> cookie -> rate -> price -> reserve ... settle
  src/server/usage/      reservations: interface, PostgreSQL store, in-memory store for tests
  src/providers/         interfaces | mock/ fixtures, no network | sarvam/ real calls
```

| Layer | Folder | May import |
| --- | --- | --- |
| Interface | `src/app/**/*.tsx`, `src/components`, `src/features/**/*.tsx` | Domain, schemas, `src/lib/api.ts`. Lint forbids providers and server code |
| Domain | `src/features/simulation/engine`, `scenarios`, `languages`, `assist` | Schemas only. Pure functions and data |
| Server | `src/server`, `src/app/api` | Domain, providers |
| Providers | `src/providers` | Domain, prices |
| Contracts | `src/schemas` | Zod |

## Stack

| Choice | Version seen 25 Dec 2026 | Why | Alternative rejected |
| --- | --- | --- | --- |
| Node | 24.24.0 (installed, works) | LTS; satisfies every package below | Node 26: local install broken |
| Next.js App Router | 16.5.3 | UI and API in one deployable | Vite plus a separate server: two things to run |
| React | 19.3.1 | Required by Next | None |
| TypeScript, strict | 7.1.2 latest | Contract safety | **Unverified:** compatibility of 7.x with Next and ESLint. Use what `create-next-app` pins |
| Zod | 4.6.7 | One schema for types, API input and model output | Hand-written checks |
| Raw `fetch` for Sarvam | built in | One attempt, our own time limit, and no hidden retries that could spend credits twice | `sarvamai` SDK: planned at first, dropped for this reason |
| `idb` | 8.0.4 | Small promise wrapper for IndexedDB | localStorage: too small for audio |
| CSS Modules | built in | Bespoke design, no runtime | Tailwind: fine, but adds nothing here |
| Vitest, Playwright, axe | 5.1.2, 1.66.1, 4.14.1 | Unit, end-to-end, accessibility | None |

State management is `useReducer` plus context. No state library, animation library or component kit in P0.

## Provider interfaces

`src/providers/types.ts` defines nine: `SpeechRecognizer`, `CharacterModel`, `Judge`, `SpeechSynth`, `AnswerAssistant`, and since Phase 06B `Translator`, `DocumentReader`, `Describer` and `InterviewPlanner`. Each call may receive a `CallContext`: an abort signal, `sending()`, which marks the moment credits could be spent, and `report()`, which passes back the cost worked out from the provider's own usage figures.

`capabilities()` drives the Voice Lab: it can only draw a control that the active synthesiser declares. This is how we avoid inventing parameters.

## Routes

| Route | Input | Output | Size cap | Time limit |
| --- | --- | --- | --- | --- |
| `POST /api/transcribe` | WAV | Transcript | 1 MB, 28.5 s | 20 s |
| `POST /api/turn` | Settings, path, state, reply | Character's line and new state | 120 KB | 30 s |
| `POST /api/speech` | Text, language, voice, delivery, controls | WAV | 8 KB | 30 s, or 60 s for the latest checkpoint of Sarvam's TTS model |
| `POST /api/assess` | One reply | Judgements | 12 KB | 15 s |
| `POST /api/assist` | State, last line, draft, explanation language | Hint and suggestions | 60 KB | 30 s |
| `POST /api/translate` | One line, two languages, style | The translation | 8 KB | 20 s |
| `POST /api/document` | One PDF, PNG or JPEG | Details found, or a sealed ticket if it is still being read | 4 MB, 2 pages | 50 s |
| `POST /api/document/collect` | The ticket | The same. Asking again is free | 2 KB | 30 s |
| `POST /api/describe` | WAV | What was heard, sorted into details | 1 MB, 28.5 s | 40 s |
| `POST /api/lines` | One situation the person described | Two to five lines the other person might say, each checked | 12 KB | 40 s |
| `POST /api/plan` | Confirmed details, the job, language | Questions for the character | 60 KB | 40 s |
| `GET, POST, DELETE /api/access` | Demo code | Whether live access is open | 1 KB | None |
| `GET /api/capabilities` | None | Mode and allowed controls | None | None |

## Modes

A plain request always runs on fixtures. A request is live only when it asks for it, with the header `x-ananta-mode: live`, and passes every condition below. The page sends it only in a conversation or Voice Lab run started with live access.

1. `LIVE_SCOPE` in `src/providers/registry.ts` allows this place: `"none"`, `"local"` (this machine only, refused on Vercel and in CI) or `"all"`. **It is `"local"`**, approved by the owner on 25 December 2026, so a deployed site cannot reach anything below.
2. Every setting in `.env.example` is present and well formed.
3. A durable usage store is connected: PostgreSQL shared by every server, or a file on this machine for local work. **No shared database exists.**
4. Same origin, a valid signed cookie, a new request ID, a known price and room in every budget.

A live request that fails is refused. It is **never** answered with a fixture. Every response carries `source`, and the interface labels fixtures from it.

## An interview about your own work

```
CV, or your voice, or typing  ->  details you check  ->  POST /api/plan  ->  checkPlan()  ->  the same interview engine
```

- It is a job interview with a `plan` attached, not a second engine. Old conversations have no plan and open as before.
- `src/server/documentFile.ts` reads the file's own bytes, not its name: type, pages, locks. Nothing is sent if it can't tell.
- `checkPlan()` in `src/features/profile/plan.ts` drops a question with a figure or a name nobody gave, and any requirement that is not an exact quote from the job. Too few questions left means an error, never invented ones.
- A slow document becomes a ticket, encrypted by the server and bound to that access. After a reload the page asks again with it, and is not charged again.
- Prism judges replies against the job's own words as extra questions (`job-1`, `job-2`, ...). The review shows them under "What the job asked for".

## Two voices, two jobs

| | Fast conversation | Expressive simulation |
| --- | --- | --- |
| Key in code | `stable` | `latest` |
| Model | Bulbul v4 Flash | The latest checkpoint of Sarvam's TTS model |
| Good for | Replies that must come quickly | Lines where delivery matters, and the Voice Lab |
| Delivery | Not applied. The text is spoken as written | Mapped on the server from the private configuration |
| Status | Used live on the owner's machine | One request, 25 December 2026. It worked |

**Decision:** a conversation keeps the voice chosen in setup until the person changes it. We never use one when the other fails. Each clip records its voice, and the server names the voice that spoke in `x-ananta-voice`. The page refuses audio from any other voice, so a comparison cannot be mislabelled.

**Still open:** whether the expressive voice is quick enough for a live conversation. If the first real measurements say no, it stays in the Voice Lab and on replay. Setup offers both, with Fast conversation chosen, and says that the other may be slower.

## Delivery without markup in the text

1. The character model returns plain words and one of five deliveries: neutral, warm, firm, curious, hesitant.
2. Stage directions that the model writes on its own are removed before the line is shown or spoken.
3. `/api/speech` refuses any text that contains brackets, tags or their look-alikes, whoever wrote it.
4. `src/providers/sarvam/delivery.ts` adds what the private configuration says for that delivery, and checks the length again.
5. The result goes to the provider only. The transcript, storage, exports and logs keep the plain words.

## Project structure

```
src/
  app/            routes and api handlers
  server/         gateway, access, configuration, prices, usage accounting
  components/     shared UI, audio controls, artwork
  features/       scenarios, languages, assist, simulation (engine inside), graph, review, lab
  providers/      types.ts, registry.ts, mock/, sarvam/
  schemas/        Zod contracts (docs/09)
  lib/            audio, storage, security
db/migrations/    SQL for the usage store, not applied anywhere
experiments/      protocol, scripts, results that may be public
tests/            unit, integration, e2e
```

Changes from the proposal: `types/` is dropped (types are inferred from Zod), `config/` is folded into the module that uses it, and `lib/ai` and `lib/validation` are covered by `providers/` and `schemas/`.

## Trade-offs accepted

- Sessions do not follow the user between devices. That is the price of not storing conversations.
- A global spending cap needs one place that every server instance can lock. That is why live mode needs a small database ([20](20-CREDIT-MANAGEMENT.md)). Conversations will still not be stored in it.
- Turn-based voice feels slower than a call. It is far more reliable, and we measure the wait instead of hiding it.
