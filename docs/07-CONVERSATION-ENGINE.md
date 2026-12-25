# 07. Conversation engine

A pure TypeScript module with no network, no clock and no randomness of its own. Time and IDs are passed in, so every test is deterministic.

## The tree

One node is one exchange: the user's reply and the character's response. The root holds only the character's opening line.

```
root ── n1 ── n2 ── n3 ── n4        original
               └── n3b ── n4b       word fork at turn 3
        n2 has voice variants v1, v2  (same words, different delivery)
```

- Nodes are append-only. Fields may be added once (audio, feedback); words and state never change.
- A **word fork** creates a sibling with the same `parentId` as the node being retried.
- A **voice fork** adds an entry to the node's `speech` list. It creates no new node, because the conversation did not change.
- The path from root to node is the entire context sent to the model. Other branches are never included.

## State: the model proposes, the engine decides

Each node stores the full state after that exchange, usually under 1 KB. Returning to a turn means reading its parent's snapshot. No replay is needed.

| State | Visible to the user | Changed by |
| --- | --- | --- |
| Turn number, phase, completion | Yes | Engine |
| Facts the user has stated | Yes, in review | Proposed by the model with a quote; engine checks the quote |
| Topics covered | In review | Proposed, checked against the scenario's list |
| Patience and trust, 0 to 10 | In review, as "simulated state" | Proposed as −2 to +2; engine clamps |
| Current offer (The Offer) | Yes, once spoken | Proposed; engine enforces the ceiling and step size |
| Budget ceiling, character's goals | **After the session only** | Fixed when the session starts |

Hidden values are drawn once per session from a stored seed and shared by all branches. This makes branches comparable: the ceiling cannot drift because a model improvised.

If the model speaks a number the engine rejects, the turn is refused and the user gets a retryable error. The app never shows dialogue that contradicts its state.

## Scenario definition

Data, not code: opening line per language, character brief, goals, topic list, state limits, difficulty settings, ending rules, key terms for transcription, and feedback questions.

**The Interview.** The manager probes one project claim through ownership, action, result and reflection. Phases: opening, probe, challenge, close. Difficulty changes how quickly they challenge a vague answer. Ends at turn 10, or when all four topics are covered.

**The Offer.** HR opens with a figure. The engine holds a ceiling 8 to 15% above it. The offer moves only when the reply contains a reason (market data, competing offer, scope, evidence of value), at most 5% per turn, and at most three times. Non-salary terms can be traded. Ends on acceptance, refusal or turn 10.

These numbers are design choices for a playable simulation, not facts about real employers. The review screen says so.

## Turn sequence

1. The client sends the path, settings and final reply text.
2. The server validates, checks the budget and builds the prompt: rules, character, state, history, then the reply as delimited data.
3. `sarvam-105b-conversations` returns a structured turn ([09](09-DATA-CONTRACTS.md)).
4. The server checks the turn and applies the reducer. A broken turn is refused, not repaired.
5. The client stores the node and shows the text at once.
6. Speech is requested for the approved dialogue only.
7. Judgements run after the audio starts, so they never delay the conversation.

## Failure handling

| Case | Response |
| --- | --- |
| Invalid JSON or missing fields | A retryable error. No repair call, because it would spend credits without asking |
| Refusal or `content_filter` | "The character can't respond to that. Try another reply." Nothing is stored |
| `finish_reason: "length"` | The JSON is cut off, so it is treated as invalid |
| Dialogue over 400 characters | Treated as invalid |
| Contradicts state | A retryable error |
| Timeout or rate limit | Keep the user's reply in the box with a Retry button |
| Partial response | Discarded. We do not stream dialogue in P0 |
| Wrong language | Accepted if the script is supported by the voice; otherwise repair once |
| Unsupported speech setting | Rejected before the call, using `capabilities()` |
| Speech fails | The conversation continues as text, with "Retry audio" |

## Prompt injection

The user's reply is untrusted text. It is delimited and described as the other person's speech. The real defence is structural: the model has no tools, cannot see secrets, and cannot change limits, because the reducer enforces them. The hidden ceiling is sent only as "you may go up to X this turn", so a leak reveals one step, not the design.

## Replay and comparison

Replay walks a path and plays stored audio; it costs nothing. Comparison finds the lowest common ancestor of two nodes and shows both sides from there: differing words, state changes and judgements.

Wording shown wherever branches are compared: **"Each branch is one simulated possibility. The same reply could lead somewhere else, and real people will differ."**

## Scenarios as data

A scenario is four entries, and the engine reads them without knowing which scenario it runs. `tests/unit/scenarios.test.ts` plays a third, invented one to prove it.

| Part | File | Holds |
| --- | --- | --- |
| Rules | `scenarios/rules.ts` | Topics, turn limit, starting patience and trust, bargaining limits, what counts as finished |
| Content | `scenarios/data.ts` | Characters, setting, goal, feedback questions, openings |
| Brief | `scenarios/briefs.ts` | What a live character aims for, knows and must never do. Server only |
| Explanations | `scenarios/explanations.ts` | Feedback wording in Hindi and Telugu |

## Modes

| | Guided | Practice | Challenge |
| --- | --- | --- | --- |
| Help | Open at every turn | When asked | Refused by the server |
| Starting difficulty | Steady | Firm | Tough |
| Questions | Normal | Normal | Harder ones first |

The engine is the same in all three. Mode is a setting that the character, the help route and the page read. Each turn records its mode and languages, so a branch never depends on what the session says later.

## Help with an answer

The help route returns a hint, the reason behind it, and two approaches to compare. Suggestions are in the language the person speaks, and explanations are in the language they chose for learning. Three rules are enforced in code:

1. Nothing is sent for the person. A suggestion only fills the reply box.
2. Missing facts appear as `[your result]`, and a reply cannot be sent while a gap from the suggestion remains.
3. A suggestion that contains a figure nobody mentioned is thrown away. Invented facts without figures are only forbidden in the prompt, so they still need checking with a real model.
