# 18. Experiment dataset plan

All scripts are original and fictional. S1 lines exist as Bulbul recordings in the sample. No audio from the latest model exists, and none for S2. **Hindi text is a draft and must be checked by a fluent speaker before it is frozen.** Hindi words use Devanagari and English words use Latin script, as Sarvam's documentation recommends.

## S1: 12 scripts

Each is a line the characters could really say, about 90 to 130 characters.

| ID | Tests | Script |
| --- | --- | --- |
| EN-1 | Polite challenge | You said the team improved the process. I'd like to know what you did yourself. Which part would not have happened without you? |
| EN-2 | Numbers, currency | The offer is ₹9,40,000 a year, with a joining bonus of ₹50,000. That is 8% above where we started this conversation. |
| EN-3 | Acronyms, names | Ms. Raghunathan from HR will share the CTC breakup, including PF and ESOPs, by 4:30 PM on Friday. |
| EN-4 | Hesitation, bad news | I hear you. Honestly, I'm not sure I can go higher. Let me think about what else might be possible. |
| HI-1 | Polite challenge | आपने कहा कि टीम ने काम समय पर पूरा किया। मैं जानना चाहती हूँ कि उसमें आपकी अपनी भूमिका क्या थी? |
| HI-2 | Numbers, currency | हमारा प्रस्ताव सालाना नौ लाख चालीस हज़ार रुपये का है। इसमें पचास हज़ार रुपये का जॉइनिंग बोनस अलग से है। |
| HI-3 | Conjuncts, formal words | आपका दृष्टिकोण स्पष्ट है, लेकिन निर्णय लेने से पहले मुझे आपके पिछले अनुभव का एक ठोस उदाहरण चाहिए। |
| HI-4 | Warm reassurance | घबराइए मत, आराम से सोचकर बताइए। गलत जवाब जैसा कुछ नहीं है, मैं बस आपकी सोच समझना चाहती हूँ। |
| MX-1 | Mixed, everyday | आपका resume अच्छा है, लेकिन इस project में आपने exactly क्या किया, वो थोड़ा detail में बताइए। |
| MX-2 | Mixed, money | देखिए, इस role के लिए budget fixed है। Salary में ज़्यादा flexibility नहीं है, पर joining bonus पर बात हो सकती है। |
| MX-3 | Mixed, technical | जब production में bug आया, तब आपने rollback किया या hotfix deploy किया? और customer को किसने inform किया? |
| MX-4 | Mixed, switch mid-sentence | That's a fair point, लेकिन मुझे finance team से approval लेना पड़ेगा, so give me one day. |

## S2: 4 lines, three deliveries each

Words that can carry any tone, so the meaning does not give the answer away.

| ID | Line |
| --- | --- |
| D-1 | Tell me what happened after that. |
| D-2 | That is not the figure we discussed. |
| D-3 | ठीक है, आगे बताइए। |
| D-4 | आप यह फ़ैसला कब तक ले सकते हैं? |

## S3: 3 dialogue excerpts

Six turns each, with about 500 characters spoken by the character, taken from the scenario fixtures: X-1 The Interview in English; X-2 The Offer in mixed Hindi-English; X-3 The Interview in Hindi. The user's lines appear as text. The contextual version uses the delivery the engine chose for each turn, fixed before anyone listens. Written in Phase 02 with the fixtures.

## Pronunciation checklist

A fluent speaker marks each item correct, wrong or unsure, in the S1 clips:

₹9,40,000 · 8% · ₹50,000 · 4:30 PM · Raghunathan · HR · CTC · PF · ESOPs · नौ लाख चालीस हज़ार · दृष्टिकोण · निर्णय · ज़्यादा · फ़ैसला (S2) · resume · exactly · budget · rollback · hotfix · approval

## Optional larger set (P2)

| Addition | Size | Why |
| --- | --- | --- |
| Telugu | 4 scripts | Only if a fluent listener is available |
| Long dialogue | One 10-line exchange × 2 systems | Does the voice stay the same person? |
| `bulbul:v3` as a third system | 12 clips | Shows the direction of change across versions |
| Pace extremes | 6 clips | Checks that controls stay intelligible |

Roughly 5,000 more characters in total, to be counted once written. Requires separate approval.

## Files

```
experiments/protocol.json            conditions, seeds, versions (public parts)
experiments/scripts.json             the text above, with hashes
experiments/results/                 ratings and tables cleared for publication
experiments/audio|runs|listeners/    ignored by Git
```
