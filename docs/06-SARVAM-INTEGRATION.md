# 06. Sarvam integration

Read from public documentation on 25 December 2026. All seven products below have since answered real requests ([records](../experiments/integration/)). "Documented" is not the same as "observed": the tables say what the pages promise.

Base URL `https://api.sarvam.ai`. Header `api-subscription-key`. We call it with `fetch`, not the SDK, so that nothing retries by itself.

## Saaras v4: speech to text

| Item | Documented | Our use |
| --- | --- | --- |
| Endpoint | `POST /speech-to-text`, multipart | On the server |
| Model | `saaras:v4` (v3 is legacy) | Always explicit |
| Length | 30 s maximum per request | Recording stops at 28 s |
| Formats | WAV, MP3, AAC, FLAC, OGG/Opus, M4A/MP4, AIFF, AMR, WMA, WebM | 16 kHz mono 16-bit WAV |
| Languages | 22 Indian languages and English, automatic detection | `en-IN`, `hi-IN`, or `unknown` for mixed |
| Modes | `transcribe`, `translate`, `verbatim`, `translit`, `codemix` | `transcribe`; `codemix` for mixed Hindi-English |
| Extras | Word timestamps; up to 50 `keyterms` of 64 characters | Pace calculation; scenario names and terms |
| Limit and price | 150 requests/min; ₹0.49 per minute, billed per second | See 20 |

Batch and realtime APIs exist. Neither is needed for turns under 30 seconds.
[REST guide](https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/rest-api) · [Saaras](https://docs.sarvam.ai/api/api-guides-tutorials/models/saaras)

## Sarvam 105B: character and summary

| Item | `sarvam-105b-conversations` | `sarvam-105b` |
| --- | --- | --- |
| Role here | Character's turn | End-of-session summary |
| Context | 32K tokens | 128K tokens |
| Reasoning | Always off | On, `low` by default; shares `max_tokens` with the answer |
| Price per 1M tokens | ₹10 in, ₹25 out | Same |
| Limit | 60 requests/min, shared | Shared |

- Endpoint: `POST /v2/chat/completions`. `/v1` is legacy.
- Structured output: `response_format` with `json_schema` and `strict: true`. The documentation's example uses `sarvam-105b`. The per-model support table shows icons we could not read as text, so **support on the conversations variant is unverified**.
- Output is not identical across requests, even at temperature 0. `seed` is best effort.
- Prices are introductory until the end of 2026.

[Model page](https://docs.sarvam.ai/api/token-factory/models/sarvam-105b) · [Chat completions](https://docs.sarvam.ai/api/token-factory/chat-completions)

## Sarvam Prism: feedback judgements

`POST /v2/systemone`, model `sarvam-prism`. It receives a state and typed questions (`noul` for yes/no, `choice`, `score`) and returns a probability for every option. It writes no text, so nothing can be invented in its output.

- 32,768 tokens per question, 120 requests/min, ₹4 per 1M input tokens, output free.
- Languages: English, 10 Indian languages and Hinglish.
- At a 0.9 threshold the documentation reports that about 68.5% of English answers and **38.4% of Indian-language answers** clear the bar. Expect more "Unclear" results in Hindi. That is honest behaviour, not a bug.

[Prism](https://docs.sarvam.ai/api/token-factory/models/sarvam-prism)

## Bulbul: stable speech

| Item | `bulbul:v4-flash` | `bulbul:v3` |
| --- | --- | --- |
| Status | Recommended for new work | API default |
| Voices | 200+ personas, such as `aditya_hi_conversational` | 37 names, such as `shubh` |
| Price per 1,000 characters | ₹2.00 | ₹3.00 |

Shared: 11 languages; 2,500 characters per REST request; `pace` 0.5 to 2.0; `pitch` −0.5 to 0.5; `loudness` 0.1 to 2.5; `temperature` 0.01 to 1.0 (expressiveness); 8 output formats; 150 requests/min. **No SSML and no emotion parameter.** HTTP streaming exists (3,500 characters) and is P2.

The baseline is **v4 Flash**, because comparing the latest model with a much older one would flatter it. v3 is an optional third condition.

Traps: unknown fields are ignored without an error; speaker names are not shared between models; romanised Hindi lowers quality.
[REST](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/rest-api) · [Bulbul](https://docs.sarvam.ai/api/api-guides-tutorials/models/bulbul)

## The latest checkpoint of Sarvam's TTS model: contract to be filled

Everything about it is **unverified**. The adapter reads a private JSON object from `SARVAM_LATEST_TTS_CONFIG`:

It holds an address, a model name, the request field names, where the audio sits in the answer, voices for each language, allowed controls, a text limit and the price per 1,000 characters. The exact shape is in `src/providers/sarvam/latestConfig.ts`. Without a price, every call is refused. It also needs an entry for each of the five deliveries, and may name fixed fields such as the audio format, where the request identifier and warnings sit in the answer, and extra characters that spoken text may not contain.

**SDK or plain HTTP:** plain HTTP. The model needs one request and one answer, and an SDK that retries by itself could spend twice.

The public code knows only this generic shape. Real names never enter the repository. In public builds, controls are shown under neutral labels ("Delivery A", "Delivery B") unless the organiser permits more. If the interface is not simple JSON over HTTP, the adapter needs redesign and must stay private until approved.

**Needed from the owner, placed in `private/`:** endpoint and auth; request and response examples; languages; voices; delivery controls; text limit; streaming; rate limit; price; and what may be shown publicly (rules Q5 and Q6).

**First real request, 25 December 2026, 14:00 UTC.** One neutral line of 33 characters. It answered with clean sound, which a browser played to the end. One request says nothing about usual speed or quality, and no person has judged the sound. The figures for time, sound level and cost are kept privately until Sarvam says they may be published. The audio stays private.

## Added in Phase 06B: tried for real

Read from public documentation on 25 December 2026. **First real requests: 25 December 2026, all successful** ([record](../experiments/integration/2026-12-25-products.md)). They ran on the development machine, with invented people. The public site uses fixtures.

| Product | Our use | Documented facts we rely on | Price counted |
| --- | --- | --- | --- |
| Mayura | Translates one line, when asked | Formal and everyday styles; Latin letters on request; mixed Hindi and English | ₹20 per 10,000 characters |
| Document AI | Reads a CV into a fixed list of fields | Starts a job, then we ask for its state. Asking is free. Pages say it keeps files 8 days, and also 45. We found no way to delete a job | ₹1 a page |
| Dictate | Turns a spoken description into details, for people without a CV | Transcribes and rewrites in one request. Ordinary replies stay on Saaras | ₹0.50 a minute, by the second |

**Learned:** a page takes about 5 seconds and two pages about 9. An instruction hidden in a CV had no effect. Dictate kept to our format three times out of three. Mayura changed the meaning of one feedback line badly, so feedback uses our own Hindi and Telugu wording. **Still unknown:** handwriting, scans, longer speech, and quality in every language.

## Should an open-weight model plan the interview?

Run on 25 December 2026: three invented people, Sarvam 105B and `glm5.3-flash`, the same words to both, six requests. Both passed every automatic part of the rule. **The blind choice by a person is still open, so nothing was added.** `npm run plans` shows the cost of another run and sends nothing without approval.

**Rule, written before any request.** The open model is added only if it gives at least as many usable plans, makes up no more facts, never takes over 20 seconds, ties its questions more closely to the person and the job, and is preferred blind for at least two of the three people. Three plans are a small sample, so a tie means no change. `verdict()` in `src/server/planTrial.ts` applies the rule. We won't add a model to raise the product count.

## Alternatives to 105B

| Model | Price in/out per 1M | Fit | Verdict |
| --- | --- | --- | --- |
| `sarvam-105b-conversations` | ₹10 / ₹25 | Built for real-time Indic dialogue | **Selected** |
| `deepseekv4.1-flash-1017-interactive` | ₹25 / ₹105 | Documented at over 200 tokens/s; reasoning can be turned off | **Fallback** if 105B is slow or its JSON is unreliable |
| `gemma4` | ₹35 / ₹90 | No reasoning by default | Second fallback |
| `glm5.3-flash` | ₹13.5 / ₹45 | Reasoning cannot be turned off, which adds delay | No |
| `glm5.3` | ₹126 / ₹390 | Same, and expensive | No |
| `qwen38-27b` | ₹18 / ₹230 | Structured output only with thinking off; costly output | No |
| DeepSeek V4 Pro, Kimi K3.1 Pro | ₹115 / ₹350, ₹200 / ₹950 | Must be enabled per organisation | Unavailable by default |

Indian-language quality for the open-weight models is not published in these docs. We would test before switching. We will not add one just to raise the product count. [Token Factory](https://docs.sarvam.ai/api/token-factory)

## Error policy

**One attempt per request, always.** Nothing retries by itself, because a second call can be billed. The person sees what happened and decides.

| Status | Shown as | Credits held for the call |
| --- | --- | --- |
| 400, 422 | Bad request | Given back |
| 401, 402, 403 | Live voices are off. **Every live call stops** until the owner turns them on again | Given back |
| 429 | Wait and try again | Given back |
| 500, 502, 503, dropped connection | Not answering | Kept as spent: it may have been billed |
| Timeout: transcribe 20 s, turn, speech and help 30 s, feedback 15 s | Took too long | Kept as spent |
| Success with an unusable answer | Broken answer | Charged at the reported usage |

We assume that a refused request costs nothing. LIVE-00 should check this against the dashboard.

## What is written

Adapters are in `src/providers/sarvam/`, tested in `tests/server/sarvam.test.ts` with answers in the shape of the public OpenAPI file. All of them have since met the real service on the development machine; the records are in `experiments/integration/`. **Not checked by a person:** how each voice sounds, and the Hindi, Telugu and Tamil wording.

## First request to the latest checkpoint of Sarvam's TTS model

`npm run smoke:tts` checks the private settings and shows the estimate. It sends nothing. With `--send --max-credits=N --balance=N` it sends exactly one short expressive line, records the status, time, warnings and request identifier in `private/smoke/`, and refuses to run again without `--again`. The owner approves the send in chat, and reads the balance before and after, because only the dashboard knows the real cost.

## Smoke test LIVE-00 (needs approval)

About 12 calls, estimated under 5 credits plus the unknown price of the latest checkpoint of Sarvam's TTS model:

1. One TTS call on `bulbul:v4-flash`, then transcribe that audio with Saaras (WAV accepted, word timestamps present).
2. Two structured turns on the conversations variant, in English and mixed Hindi-English (schema obeyed).
3. One Prism call with three questions.
4. Two latest TTS calls once its documentation is supplied.
5. Read the dashboard balance before and after, which also settles whether 1 credit equals ₹1.
