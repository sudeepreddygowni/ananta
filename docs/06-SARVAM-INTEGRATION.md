# 06. Sarvam integration

Read from public documentation on 25 December 2026. **No authenticated call has been made.** "Documented" is not the same as "observed"; the smoke test at the end settles the difference.

Base URL `https://api.sarvam.ai`. Header `api-subscription-key`. SDK `sarvamai` (npm).

## Saaras v4: speech to text

| Item | Documented | Our use |
| --- | --- | --- |
| Endpoint | `POST /speech-to-text`, multipart | Through the SDK, on the server |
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

## Sarvam's latest TTS model: contract to be filled

Everything about it is **unverified**. The adapter reads a private JSON object from `SARVAM_LATEST_TTS_CONFIG`:

```ts
type LatestTtsConfig = {
  url: string; model: string;
  fields: { text: string; language: string; voice: string; model: string }; // request field names
  audioPath: string;                    // where audio sits in the response
  voices: Record<"en-IN" | "hi-IN", string[]>;
  controls: { id: string; field: string; kind: "range" | "choice"; min?: number; max?: number; options?: string[]; default: number | string }[];
  maxChars: number;
};
```

The public code knows only this generic shape. Real names never enter the repository. In public builds, controls are shown under neutral labels ("Delivery A", "Delivery B") unless the organiser permits more. If the interface is not simple JSON over HTTP, the adapter needs redesign and must stay private until approved.

**Needed from the owner, placed in `private/`:** endpoint and auth; request and response examples; languages; voices; delivery controls; text limit; streaming; rate limit; price; and what may be shown publicly (rules Q5 and Q6).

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

| Status | Meaning | Action |
| --- | --- | --- |
| 400, 422 | Bad request | No retry; log the field, not the content |
| 402 | Credits exhausted | Stop live mode; show a clear message |
| 403 | Bad key | Stop live mode |
| 429, 503 | Rate limit or overload | One retry; honour `Retry-After`, otherwise wait 1 to 2 s |
| 500, 502 | Server fault | One retry after 1 s |
| Timeout | Speech to text 20 s, turn 30 s, speech 30 s, Prism 15 s | No automatic retry for speech synthesis, since it may have been billed |

## Smoke test LIVE-00 (needs approval)

About 12 calls, estimated under 5 credits plus the latest TTS model's unknown price:

1. One TTS call on `bulbul:v4-flash`, then transcribe that audio with Saaras (WAV accepted, word timestamps present).
2. Two structured turns on the conversations variant, in English and mixed Hindi-English (schema obeyed).
3. One Prism call with three questions.
4. Two latest TTS calls once its documentation is supplied.
5. Read the dashboard balance before and after, which also settles whether 1 credit equals ₹1.
