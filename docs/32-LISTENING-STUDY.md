# 32. Listening study: ready for listeners

For whoever runs the sessions. **Nobody has taken part, and there are no results.** The method is in [16](16-TTS-EXPERIMENT-PROTOCOL.md), the questions and the analysis in [17](17-EVALUATION-METHODOLOGY.md).

## What must happen first

1. The owner finishes the private review at `http://localhost:3200/lab/review`: eight pilot recordings, three pairs of question lists, and the scripts.
2. Someone fluent approves every Hindi and mixed line, word for word.
3. The other 30 clips are made, once. `npm run corpus` refuses until steps 1 and 2 are recorded.
4. `npm run corpus -- --inspect --play=http://localhost:3200` measures every clip and plays each to its end.
5. A fluent person listens for wrong words. One person, who isn't counted, tries the whole session.

## What is in place

| Part | Where |
| --- | --- |
| Instructions | The first page of `/lab/study`, and the sheet below |
| Consent | The same words on the page and below. A required box: 18 or older, has read it, agrees. A file without it is never counted |
| Blind, random order | Each person gets an order drawn from a stored seed. In every language each voice opens half the pairs. No voice is named in the page, its code or a file name |
| Attention checks | One about what a clip said, one about reading. Nobody is removed for failing |
| Same playback for all | One set of files. Both clips of a pair at the same loudness. Full level and normal speed, whatever was set elsewhere. A sound check first, by a speaker who isn't compared. The device is recorded |
| Questionnaire | Version 2, required answers only after both clips have played to the end |
| Anonymous code | Random, such as `L-3fa91c`. No name, email, address or recording |
| Collecting answers | Saved after each question in that browser. At the end, one file that is put in `experiments/listeners/`, which Git ignores |
| Export | `npm run study -- --out=NAME` writes JSON for other programs and a readable summary |
| Analysis | Counts only, by rules fixed before anybody took part. [17](17-EVALUATION-METHODOLOGY.md) |

## Limits to state with every result

- **The two sides are different speakers.** No speaker is available in both models. A preference is for a model together with its voice, never the model alone. The report says so at the top, by itself.
- One take of each line. Another take could sound different.
- People we know, 5 to 12 of them. The answers describe these listeners and nobody else.
- Blind to labels only. Someone may recognise a voice.

## Sheet for the person taking part

> **What you will do.** You hear short lines spoken by AI voices and say how they sounded. First one clip at a time, then in pairs. The page shows about how long it takes, usually 10 to 25 minutes, depending on the languages you choose.
>
> **Before you start.** Sit somewhere quiet and use headphones if you can. Choose only languages you understand well. Play the sound check, set a comfortable volume, then leave it alone.
>
> **What you agree to**
>
> - You will hear short lines spoken by AI voices, and say how they sounded to you. There are no right answers about taste.
> - We save your answers, the kind of device you listened on, the languages you chose, and a random code. No name, email, or recording of you.
> - You can stop at any time, without a reason. Unfinished answers are not counted.
> - Your answers stay in this browser until you save them as a file and hand it over. After that nobody can tell which file is yours, so ask for it to be deleted before you leave.
> - Counts, and comments without any name, may be published in a report about these voices.
>
> You must be 18 or older. Please don't write your name in a comment.

## One session, step by step

1. Fresh Chrome profile, headphones in, other sound off. Open `http://localhost:3200/lab/study?corpus=exp-1`.
2. Give the sheet and time to read it. Answer questions about the page, never about the voices.
3. The person does the sound check, ticks the box and starts. Sit where you can't see the screen.
4. At the end they press **Save my answers**. Move the file to `experiments/listeners/`. Write no name on it, and keep no list.
5. If they want it deleted, delete it now, in front of them.
6. Note only: started, finished or stopped early. Don't look at any result before the last session.
