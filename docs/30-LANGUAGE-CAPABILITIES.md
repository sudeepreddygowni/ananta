# 30. Language capabilities

`src/features/languages/registry.ts` is the source of truth, and `tests/unit/languages.test.ts` checks it. Read from Sarvam's public documentation on 25 December 2026.

**Documented means Sarvam's pages say so. Tried once for real in all 12:** speech to text, conversation and the released voice ([record](../experiments/integration/2026-12-25.md)). Nobody fluent has judged them, and the latest checkpoint of Sarvam's TTS model has spoken a few lines in English, Hindi, mixed Hindi and English, and Telugu.

| Languages | Speech to text | Dialogue | Released voice | Latest TTS model | In the app today |
| --- | --- | --- | --- | --- | --- |
| English, Hindi, Telugu | Documented | Documented | Documented | Private | Complete on fixtures, ready for live |
| Hindi and English mixed | Documented | Documented | Documented, sent as Hindi | Private | Complete on fixtures, ready for live |
| Tamil, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi, Odia | Documented | Documented | Documented | Private | Opening lines and adapters only. Offered in live mode, never on fixtures |
| Assamese, Urdu, Nepali, Konkani, Kashmiri, Sindhi, Sanskrit, Santali, Manipuri, Bodo, Maithili, Dogri | Documented | Not documented | Not documented | Private | No |

**By scenario.** The sample version has the job interview and the salary offer in English, Hindi, Telugu and the mix. The nine newer scenarios have a sample in English only, with hints and feedback in English. In live mode they are offered in all 12, and their opening lines outside English are unchecked drafts. `sampledIn()` in the registry decides this.

## Validation matrix

| Languages | Documented | Implemented | Smoke-tested | Human-evaluated |
| --- | --- | --- | --- | --- |
| English, Hindi, Telugu, Hindi and English | Yes | Yes | Once, released models | **No** |
| Tamil, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi, Odia | Yes | Live path only | Once, released models | **No** |

The Research page shows the same table from the registry. `SMOKE_TESTED` and `HUMAN_EVALUATED` change only with a record.

**Private** means the documentation is not public, so this page and the code do not say. The server reads the languages from its private configuration, and refuses any that is not listed with a named voice.

**An assumption:** the dialogue model's page says it covers the ten most-spoken Indian languages and English, without naming them. We take these to be the ten the released voices support.

**Hints and feedback on fixtures** are written in English, Hindi and Telugu. The Hindi and Telugu text is a draft that no fluent reader has checked.

**Translating a line** (Mayura) offers the same languages, on request, in live mode. In the sample it works only where we have already written the same line in two languages. Tried once each into Telugu, Hindi, Tamil in Latin letters, mixed Hindi and English, and twice into English ([record](../experiments/integration/2026-12-25-products.md)). Feedback is never translated into a language where we have our own wording. **A CV or a spoken description** can be in any of them. The sample writes questions in English only.

## Four separate choices

| Choice | Meaning | If not set |
| --- | --- | --- |
| Interface | Buttons and messages. English only for now | English |
| Input | What the person speaks or types | The character's language |
| Character | What the character speaks | English |
| Explanation | Hints and feedback | English |

A Telugu speaker can practise an English interview and read every hint in Telugu. Changing the explanation language never touches the conversation, and each turn stores the languages it was played in.

The server never swaps one language for another. If any choice is not ready, the request fails with `unsupported_language`. If a language has text but no confirmed voice, the plan says the replies can be read but not heard.

## To open another language

1. Have a fluent person write or check the openings, lines, examples and hints.
2. Listen to its voice and record the result in `experiments/`.
3. Add it to `PLAYABLE` or `EXPLAINED_IN`. The tests then require every line to exist.
