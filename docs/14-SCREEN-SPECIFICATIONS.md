# 14. Screen specifications

**Shared by every screen.** Header with the wordmark, Practise, Voice Lab, Research. A source label appears whenever content is a fixture or uses the latest voice. Every action works by keyboard with visible focus. Errors say what happened and offer one next step. Reduced motion shows final states directly. In fixture mode, all screens work offline.

## `/` Landing

- **Purpose:** make the idea clear in ten seconds. **Primary action:** Start a conversation.
- **Order:** (1) wordmark, "Experience the conversation before it happens", primary action. (2) A sample exchange that forks, with real text the visitor can read and step through. (3) The Voice Lab question, with one comparison. (4) What ANANTA is not, and a closing action.
- **Layout:** full-width bands. The artwork never sits behind text.
- **Data:** one bundled fixture session, labelled as a sample.
- **States:** static, so no loading. If audio fails, the text exchange still tells the story.
- **Narrow:** the wordmark spans the width; the sample exchange becomes a vertical list.

## `/prepare` and its three tabs

| Address | What is there |
| --- | --- |
| `/prepare` | Three questions, the language they speak, three examples that fill in the form, and what is coming up |
| `/prepare/[id]` | Your situation on the left. Lines they might say on the right, five at most to rehearse |
| `/prepare/[id]/rehearse` | One line: hear it, answer, answer again, compare, keep one. `?line=` opens a certain one |
| `/prepare/[id]/card` | The page to take with you. Three parts can be edited, the rest comes from the other tabs |

## `/scenarios` Conversations

- **Purpose:** find a conversation. Six groups with numbered rows. A preview beside them on wide screens shows the goal, the people, the length and the languages.
- **States:** the last unfinished conversation can be resumed from the top. The label says whether samples or live models are in use.

## `/scenarios/[id]` Set up

- **Purpose:** start in under 30 seconds. **Primary action:** Begin conversation, always in reach on a phone.
- **Order:** who (with their voice and a first line to hear), language, hints, how much help. Difficulty, voice model and the language you answer in sit under "More choices".
- **Honesty:** only languages that work in this mode can be chosen, and the others are named as live only. A character without a recording says so.
- **Live:** an access code, then a consent box before Begin.

**About your own work,** the fifth kind of job interview. It opens inside setup, not on a page of its own.

- **Order:** add details (Choose your CV, Say it, or Type a line), check them in one editable list, paste the job, tick "I've checked these details", Write my questions. Begin stays off until the questions exist.
- **Unsure:** a detail that was hard to read says so and names its page. Contact, birth and family details are left out, and refused if typed.
- **Sample:** the details are an invented person, and the page says they are not from your file.
- **Live:** consent names Sarvam and up to 45 days. Files stay off until the owner opens them.
- **Afterwards:** the review adds "What the job asked for". "Delete these details" also clears them from past conversations.

**Translate** sits under a line in the conversation and the review. The translation opens below the original, with its source named and "Not checked by a person". Challenge has none until it is over.

## `/sessions`, `/settings`, `/help`

- Sessions lists every saved conversation with Continue, Review and Delete. Settings holds sound, explanation language, motion, live access and deletion of everything. Help explains the parts of a conversation, the keyboard and what the labels mean.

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

- **Purpose:** hear a voice, compare two, and judge them fairly. Four sections and a page for the person's own results, listed in the Lab's own menu. Below 1,200 px they are a row at the top of the page.

| Section | Address | Primary action |
| --- | --- | --- |
| Speech Studio | `/lab` | Play the line. Live: Generate speech |
| Compare Voices | `/lab?tab=compare` | Play A, then B. Live: Generate both clips |
| Blind Listening | `/lab?tab=listen` | Start with n lines |
| Listening Study | `/lab/study` | Its own page, with nothing around it. Three steps before the first question: the terms, about you, sound check and agreement |
| Results | `/lab?tab=results` | Export |

- **Layout:** the work in the middle, its settings on the right from 1,000 px. On a smaller screen a button named Settings opens the same settings over the page. The Studio and Compare share one line of text.
- **Settings** come only from `capabilities()`. An unsupported control is absent. A model nobody can use yet is in the menu with its reason, and can't be chosen. So is live sound where it is closed. Listening speed and volume belong to this device, not to the voice.
- **Player:** real peaks, position and length, seeking by pointer and by arrow keys (one second), play from the start. A download exists only for released voices. One sound at a time, and leaving stops it.
- **Words without a recording,** in the sample version: no player and no button that looks as if it could make one. The screen says so and offers a recorded line.
- **Live:** nothing is made without a press, the price is beside the button, and a price that is not published is said. A clip already made in this browser comes back without a new call. A failure says so and plays nothing in its place.
- **Compare** says in words what differs: the speaker, the model, the settings, or several at once. Only the same person's voice in two models is called a comparison of models. Lengths, waits and credits are under Clip details.

## `/lab/listen` Participant view

- **Purpose:** collect unbiased ratings. **Primary action:** Submit answer.
- Consent, then one trial per screen, with no model names, no settings and no navigation. Both clips must be played before answering. Progress reads "Trial 3 of 12". At the end, the participant downloads a results file or copies a code to send to the owner; nothing is uploaded.
- A closed tab resumes at the same trial. "Leave the test" goes back to the setup, which offers to continue it.

## `/research` Findings

- **Purpose:** show method and results honestly. **Primary action:** read; secondary, download data.
- **Order:** question, method, what we found, limits, data.
- **Until results exist:** "No results yet. This page describes the method." Never use placeholder charts.
- Every figure states the number of listeners and trials beside it. Charts have a table alternative.
- Nothing about the latest checkpoint of Sarvam's TTS model beyond what the organiser approves.
