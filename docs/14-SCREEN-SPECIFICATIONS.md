# 14. Screen specifications

**Shared by every screen.** Header with the wordmark, Practise, Voice Lab, Research. A source label appears whenever content is a fixture or uses the latest voice. Every action works by keyboard with visible focus. Errors say what happened and offer one next step. Reduced motion shows final states directly. In fixture mode, all screens work offline.

## `/` Landing

- **Purpose:** make the idea clear in ten seconds. **Primary action:** Start a conversation.
- **Order:** (1) wordmark, "Experience the conversation before it happens", primary action. (2) A sample exchange that forks, with real text the visitor can read and step through. (3) The Voice Lab question, with one comparison. (4) What ANANTA is not, and a closing action.
- **Layout:** full-width bands. The artwork never sits behind text.
- **Data:** one bundled fixture session, labelled as a sample.
- **States:** static, so no loading. If audio fails, the text exchange still tells the story.
- **Narrow:** the wordmark spans the width; the sample exchange becomes a vertical list.

## `/scenarios` Choose and set up

- **Purpose:** start in under 30 seconds. **Primary action:** Begin conversation.
- **Order:** two scenarios as large text rows; then language; then how much help; then Begin. Character, difficulty, the language you answer in and the language of explanations sit under "More choices", with defaults that work.
- **Now, on fixtures:** the text says typing always works, when the microphone turns on, that recordings are dropped, and that nothing goes to an AI provider.
- **Consent text for live mode:** "Your voice is sent to Sarvam AI to be transcribed. We don't keep the recording. Your conversation is saved only in this browser."
- **Data:** scenario files, `GET /api/capabilities`.
- **States:** if live mode needs a code, show one field and a "Use the sample version" option. If capabilities fail, offer fixtures. The latest voice is hidden when not configured.
- **Earlier sessions:** a plain list with Continue and Delete. Empty: "Conversations you practise will appear here."

## `/simulation/[id]` Conversation

- **Purpose:** hold the conversation. **Primary action:** Speak.
- **Wide layout:** left 7 columns: the character's current line, large; your last reply above it, smaller; reply controls fixed at the bottom. Right 5 columns: graph, turn count, visible facts such as the current offer.
- **Narrow layout:** line and controls only; the graph opens as a full-height panel.
- **Reply controls:** Speak, or Type instead. After speaking: editable transcript, Send, Record again.
- **Help:** "Help me answer" opens a hint, two approaches and an example. Guided opens it at every turn; Challenge has none.
- **On earlier turns:** "Try this turn again", which opens an empty branch.
- **Loading:** named steps, with elapsed time after 4 seconds. The user's words stay visible.
- **Errors:** microphone refused → typing opens with instructions. Transcription failed → recording kept in memory for one retry. Turn failed → reply stays in the box. Voice failed → text continues with "Retry audio". Budget reached → "This session has reached its limit. Your conversation is saved."
- **Ending:** "Review this conversation" replaces the reply controls.
- **Keyboard:** Space toggles recording when focus is not in a field; Escape cancels; focus moves to the new line only if the user has not moved it. New lines are announced politely.

## `/review/[id]` Review

- **Purpose:** learn from it and try again. **Primary action:** Try a turn again.
- **Order:** (1) outcome in one factual sentence, for example "The offer moved from ₹9.0 to ₹9.4 lakh in 7 turns". (2) graph. (3) selected turn with feedback. (4) hidden goals and limits, now revealed. (5) export and delete.
- **Feedback row:** the question, answer or "Unclear", the quote, and "How sure: 86%".
- **Compare:** choose two branches; they align at the fork with the differing words marked, then state changes, then judgements. The "one simulated possibility" sentence is always present.
- **Replay:** plays a path from any turn using stored audio.
- **States:** feedback still running → rows appear as they arrive. No evidence → "Nothing in this turn could be judged with evidence." One branch only → compare is replaced by an invitation to fork. Session not found → explanation and a link to start.
- **Delete:** names what will be removed and asks once. **Narrow:** outline first, turn details below.

## `/lab` Voice Lab

- **Purpose:** compare voices under controlled conditions. **Primary action:** Generate pair.
- **Three tabs.** *Compare:* script, language, two conditions side by side, shared playback with instant switching at the same position. *Listen blind:* trials with ratings. *Results:* table, export.
- **Every clip shows:** condition, settings, characters, latency, duration, estimated credits, source.
- **Controls** come only from `capabilities()`. Unsupported ones are absent, not disabled.
- **Before any live generation:** "This will generate 2 clips, 320 characters, about 1 credit." If the latest voice price is unknown, say "price unknown for the latest voice".
- **States:** no clips → one suggested script. One side fails → keep the other, record the failure, allow a retry. Latest voice not configured → the stable voice can still be compared across two settings.

## `/lab/listen` Participant view

- **Purpose:** collect unbiased ratings. **Primary action:** Submit answer.
- Consent, then one trial per screen, with no model names, no settings and no navigation. Both clips must be played before answering. Progress reads "Trial 3 of 12". At the end, the participant downloads a results file or copies a code to send to the owner; nothing is uploaded.
- A closed tab resumes at the same trial.

## `/research` Findings

- **Purpose:** show method and results honestly. **Primary action:** read; secondary, download data.
- **Order:** question, method, what we found, limits, data.
- **Until results exist:** "No results yet. This page describes the method." Never use placeholder charts.
- Every figure states the number of listeners and trials beside it. Charts have a table alternative.
- Nothing about the latest TTS model beyond what the organiser approves.
