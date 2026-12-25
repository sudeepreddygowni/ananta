# 09. Data contracts

These become `src/schemas/`. Types are inferred from the schemas. Shown as compact Zod; `id` means a non-empty string.

## Session and node

```ts
const Language = z.enum(["en-IN", "hi-IN", "hi-en"]);        // hi-en: mixed Hindi-English
const Source   = z.enum(["live", "fixture"]);

const Session = z.object({
  schemaVersion: z.literal(1), id, createdAt: z.iso.datetime(),
  scenarioId: z.enum(["interview", "offer"]), scenarioVersion: z.number().int(),
  language: Language, characterId: id, difficulty: z.enum(["steady", "firm", "tough"]),
  voice: z.enum(["stable", "latest"]), seed: z.number().int(), rootNodeId: id, source: Source,
});

const Node = z.object({
  id, sessionId: id, parentId: id.nullable(), createdAt: z.iso.datetime(),
  branch: z.object({ kind: z.enum(["main", "word-fork"]), forkedFrom: id.nullable(), label: z.string().max(60).optional() }),
  user: z.object({
    text: z.string().min(1).max(1200), input: z.enum(["voice", "text"]),
    transcript: z.object({ raw: z.string(), edited: z.boolean(), languageCode: z.string().nullable(),
      languageProbability: z.number().optional(), durationSec: z.number(),
      words: z.array(z.object({ text: z.string(), start: z.number(), end: z.number() })).optional() }).optional(),
  }).nullable(),                                              // null only on the root
  character: z.object({ text: z.string().min(1).max(400), delivery: DeliveryIntent }),
  state: ScenarioState,                                       // full snapshot after this exchange
  speech: z.array(SpeechVariant), judgements: z.array(Judgement), source: Source,
});
```

## What the model returns

```ts
const DeliveryIntent = z.enum(["neutral", "warm", "firm", "curious", "hesitant"]);

const ModelTurn = z.object({
  dialogue: z.string().min(1).max(400),
  delivery: DeliveryIntent,                                   // an intention, not an API parameter
  followUpIntent: z.enum(["probe", "challenge", "clarify", "concede", "hold", "close"]),
  proposal: z.object({
    patienceDelta: z.number().int().min(-2).max(2),
    trustDelta: z.number().int().min(-2).max(2),
    topicsCovered: z.array(z.string()).max(4),
    newFacts: z.array(z.object({ claim: z.string().max(160), quote: z.string().max(200) })).max(3),
    offerLpa: z.number().positive().nullable(),               // The Offer only
    reasonGiven: z.enum(["none", "market", "competing-offer", "scope", "evidence"]).nullable(),
    wantsToEnd: z.boolean(),
  }),
});
```

`dialogue` is the only field spoken or shown as the character's words. `proposal` goes to the reducer. The schema has no field for reasoning, and any `reasoning_content` from an API response is discarded without logging.

**Limits in JSON Schema vs Zod.** The strict schema sent to the API uses only basic types, enums and required fields. Lengths and ranges are enforced by Zod afterwards, because support for those keywords is not documented.

## Scenario state

```ts
const ScenarioState = z.object({
  turn: z.number().int(), phase: z.enum(["opening", "probe", "challenge", "close", "ended"]),
  patience: z.number().min(0).max(10), trust: z.number().min(0).max(10),
  topicsCovered: z.array(z.string()), facts: z.array(z.object({ claim: z.string(), quote: z.string(), nodeId: id })),
  offer: z.object({ currentLpa: z.number(), movesUsed: z.number().int().max(3) }).nullable(),
  outcome: z.enum(["open", "completed", "accepted", "declined", "turn-limit"]),
});
```

The hidden ceiling is not in this object. It is derived on the server from `seed` and scenario version, so exports made during a session do not reveal it. A determined user could work it out from public code; it is a game value, not a secret.

## Speech and judgements

```ts
const SpeechVariant = z.object({
  id, voice: z.enum(["stable", "latest"]), delivery: DeliveryIntent,
  settings: z.record(z.string(), z.union([z.string(), z.number()])),   // neutral labels for latest
  audioKey: id, chars: z.number().int(), audioSec: z.number(), latencyMs: z.number(), source: Source,
});

const Judgement = z.object({
  questionId: id, kind: z.enum(["yes-no", "choice", "level"]),
  answer: z.string(), probability: z.number().min(0).max(1),
  status: z.enum(["clear", "unclear"]),                       // clear when probability >= 0.8
  evidence: z.array(z.object({ nodeId: id, quote: z.string(), start: z.number().int(), end: z.number().int() })).min(1),
});
```

**Evidence rule.** After normalising spaces and Unicode (NFC), `quote` must be an exact substring of the user's text at `start..end`. If not, the observation is dropped. For yes-no questions Prism returns P(yes); `probability` stores the larger of p and 1−p, with `answer` recording which side.

**Where quotes come from.** Prism writes no text. Each judgement is about one turn, so its default evidence is that whole reply. The end-of-session summary from `sarvam-105b` may pick shorter quotes, which must pass the same check.

## Experiment records

```ts
const Clip = z.object({ id, scriptId: id, condition: id, repeat: z.number().int(), chars: z.number().int(),
  latencyMs: z.number(), audioSec: z.number(), bytes: z.number().int(),
  status: z.enum(["ok", "error"]), errorCode: z.string().optional(), creditsEstimated: z.number(), source: Source });

const Rating = z.object({ listenerId: id, study: z.enum(["S1", "S2", "S3"]), trial: z.number().int(),
  clipOrder: z.array(id), response: z.record(z.string(), z.union([z.string(), z.number()])),
  replays: z.number().int(), answeredAt: z.iso.datetime() });
```

`listenerId` is a random code. No name, email or voice is collected.

## Error shape

```ts
{ error: { code: "bad_input" | "unauthorised" | "budget" | "live_off" | "rate_limited" | "timeout" |
           "model_invalid" | "refused" | "provider_down" | "no_credits", message: string, retryable: boolean, requestId: string } }
```

`message` is written for the user. Provider error text is never passed through.

## Changes made while building (25 December 2026)

`src/schemas/index.ts` is the source of truth. It differs from the design above in these ways:

| Change | Why |
| --- | --- |
| `ModelTurn.proposal.userDecision` added | The character has to report that the user accepted or declined. The engine still checks it |
| Outcome `ended-early` added | A character who runs out of patience ends the call, which is neither finished nor out of turns |
| `Session.updatedAt` and `currentNodeId` added | Needed to list and resume conversations |
| Voice keys are `stable` and `latest` | No provider model name reaches the browser |
| Exports carry a `format`, a `version` or schema version, and a `notice` | A file taken out of the app still says it holds fixture data |
| `Language` has 12 values | Naming a language is not the same as supporting it: see [30](30-LANGUAGE-CAPABILITIES.md) |
| `Session` has optional `mode` and three languages; each turn has an optional `context` | Optional, so conversations saved earlier still open |
| `UserReply.helped` | The reply began as a suggestion or example |
| `AssistRequest`, `Suggestion`, `AssistResponse` | Help with an answer |
| Error codes `forbidden`, `too_large`, `duplicate`, `busy`, `unsupported_language`, `help_off` | Each has its own plain message |
| `src/schemas/profile.ts` | Translation, details, document, description and plan. `Session` has an optional `plan`, so earlier conversations still open. Exports leave the plan out |
| Error codes for files: too many pages, locked, wrong type, reading switched off | Each says what to do next |
| `Judgement` questions carry a dimension and the exact test | Clarity, relevance, specificity, professional tone, reasoning. No overall score |
