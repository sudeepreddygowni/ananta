# 19. Security and privacy

## What we protect, in order

1. The Sarvam key and credits. 2. The private details of the latest checkpoint of Sarvam's TTS model. 3. People's voices and words.

## Data handling

| Data | Where it goes | Kept |
| --- | --- | --- |
| Voice recording | Browser → our server (memory only) → Sarvam | Dropped after transcription unless the user chooses to keep it in their browser |
| Transcript and replies | Same path, plus the browser's IndexedDB | Until the user deletes the session |
| Character audio | Browser's IndexedDB | Until the session is deleted |
| Listener ratings | Participant's browser, then a file they choose to send | Random code only |
| Server logs | Vercel runtime logs (1 hour on Hobby) | No content, see below |

| CV file | Browser → our server (memory only) → Sarvam Document AI. In the sample it is checked and dropped | Not kept by us. Sarvam: 8 days on one page, 45 on another |
| Details, the job, questions | This browser. The confirmed ones go to the model that writes questions and plays the character | Until "Delete these details", which also clears them from past conversations. Left out of the JSON export, except where the conversation itself mentions them |
| Translations | One line through our server to Sarvam. The result is kept in this browser | Until the conversation is deleted |

We have not verified how long Sarvam keeps submitted audio or text. The owner should check Sarvam's terms, and the consent text must not promise anything about Sarvam's retention.

Consent is shown before the first recording (wording in [14](14-SCREEN-SPECIFICATIONS.md)). No analytics, no trackers, no accounts.

## Controls

| Threat | Control |
| --- | --- |
| Key exposed | Server-only variables, never `NEXT_PUBLIC_`; lint stops the interface from importing server or provider code; secret scan before every push and in CI; a separate key for deployment, so it can be revoked alone |
| Latest TTS details exposed | Private config value; private word list scan (below); neutral labels; provider errors are never passed through. **The latest voice stays off on the public site until the organiser allows it (rules Q5)** |
| Credits drained by strangers | Public site uses fixtures. Live mode needs a demo code, a signed cookie and room in four budgets ([20](20-CREDIT-MANAGEMENT.md)) |
| Demo code guessed | 5 tries in 15 minutes for each visitor and 60 for everyone together, right or wrong; compared in constant time. A flood of wrong codes can lock others out for up to 15 minutes, which we accept |
| Access copied or kept too long | Signed cookie, HTTP-only, secure, same-site; ends after 2 hours; can be cancelled one at a time or all at once |
| Speech markup slipped into text | Refused for every voice, look-alike characters included. Markup comes only from the private configuration ([05](05-SYSTEM-ARCHITECTURE.md#delivery-without-markup-in-the-text)) |
| Provider warnings that quote private names | Only their number is logged |
| Same request sent twice | Each live request has an ID that can be reserved only once |
| Live mode half configured | Any missing or malformed setting refuses live requests. There is no partial mode |
| Oversized or fake audio | 1 MB limit counted while reading, whatever the header claims; WAV header parsed, duration computed by the server |
| Cross-site use of our API | `Origin` must match, and live requests must send it; same-site, HTTP-only cookie; no CORS headers |
| Prompt injection | Model has no tools or secrets; the reducer enforces limits; output checked against a schema |
| Script injection from model text | Rendered as text only; Content Security Policy without inline scripts where Next.js allows it |
| Abuse, harmful content | Two fixed scenarios, length limits, refusals handled; the character ends the conversation if abused |
| Hostile or disguised file | Type, size, pages and locks are read from the bytes on the server, before anything is sent or charged. We never open or show the document itself |
| Instructions hidden in a CV or job | Everything found is data to check. The model has no tools. `checkPlan()` drops questions with facts nobody gave, and text is shown as plain text |
| One person's document read by another | The ticket is encrypted, bound to that access, and useless after it ends |
| Real CVs sent too early | `ANANTA_DOCUMENTS_ALLOWED` is off. The server refuses real files whatever the page sends |
| Vulnerable dependency | Few dependencies, lockfile, `npm audit` in CI, reviewed by hand |
| Imported session file | Same schemas as any other input; size limit 5 MB. Import is P2 |

## Confidential-terms scan

`private/confidential-terms.txt` (ignored by Git) lists the model identifier, URL fragments and private field names. A pre-push script searches tracked files, commit messages and the production build for each term. It prints the **file name only, never the term**. CI cannot run this scan, because the list must not leave the machine. It must run before every push, screenshot and recording.

Before recording a video: use the deployed build, close developer tools, hide bookmarks and tabs, and confirm no private label is visible.

## What is stored where

| Place | Holds | Until |
| --- | --- | --- |
| This browser (IndexedDB) | Conversations, branches, feedback, character audio | The person deletes them or clears the browser |
| Our server, today | Nothing | |
| Our database, when live mode exists | Random access IDs, a keyed hash of the network address, counts, costs and times. **Never words or audio** | Not decided. Set a clean-up period before launch |
| Sarvam, today | Nothing. No request is sent | |
| Sarvam, when live mode exists | Audio and text of each turn, to produce the answer | Not verified. Say so, and promise nothing |

## Logging

Log: request ID, route, status, duration, character count, audio seconds, estimated credits, error code. Never log: text, transcripts, audio, headers, keys, request bodies, or anything that names the latest checkpoint of Sarvam's TTS model.

## Before any real CV

All three are still open. Until then the server refuses real files, and only invented people are used in development.

1. The owner turns off training in the Sarvam account settings, and we confirm that it covers API requests.
2. Sarvam says how long Document AI keeps a file, 8 days or 45, and whether a job can be deleted.
3. The owner approves switching it on.

## Responsible use

- The simulator never infers personality, emotion, health, honesty, caste, religion, gender, region or accent quality. Feedback questions cover observable content only, such as "Does the reply state a result?"
- There is no overall score and no pass or fail.
- The product says it is practice, not hiring, psychological or legal advice.
- Characters are fictional and unconnected to any real company. Voices are supplied by the API; no voice is cloned.
- A synthetic voice is always identified as synthetic.

## Release check

- [ ] Secret scan and confidential-terms scan are clean
- [ ] No key in the browser bundle (search the build output)
- [ ] Live routes refuse calls without access, over budget, or with the kill switch off (`tests/server/`)
- [ ] Deleting a session empties its IndexedDB records
- [ ] Logs from a full session contain no conversation text
