# 13. Frontend architecture

## Routes

| Route | Purpose | Change from the proposal |
| --- | --- | --- |
| `/` | Explain and invite | None |
| `/scenarios` | Choose and configure on one page | Absorbs a separate setup step |
| `/simulation/[id]` | Hold the conversation; graph beside it | ID allows return after reload |
| `/review/[id]` | Explore, compare, replay, read feedback, export, delete | **Absorbs `/explore`.** A graph without feedback, or feedback without the graph, is half a screen |
| `/lab` | Create clips, compare, run listening tests | `/lab/listen` is a bare view for participants |
| `/research` | Method and actual findings | None |

Session IDs exist only in the user's browser. Opening another person's link shows "This session is stored on the device where it was made."

## Rendering

`/` and `/research` are static. The rest are client components inside a server-rendered shell, because sessions live in IndexedDB. No conversation content is ever rendered on the server or placed in a URL.

## State

```
SessionProvider  useReducer(sessionReducer)  nodes, current node, request status
    |-- writes each accepted node to IndexedDB before showing "saved"
    |-- one AbortController per request; leaving the page cancels it
AudioProvider    one HTMLAudioElement, current clip, measured level
```

Request status is one value, not several booleans:
`idle | recording | transcribing | confirming | thinking | voicing | speaking | failed(step)`.
Impossible combinations therefore cannot be represented.

## Conversation graph

- **Layout:** a hyperbolic tree. The current turn is at the centre, its past runs upward, and distant turns shrink towards the edge.
- **Rendering:** a Canvas 2D character renderer draws the links; real HTML buttons are the nodes. No graph library.
- **Keyboard:** the graph is one tab stop. Arrow keys move to parent, child and siblings; Enter opens; F forks.
- **Outline:** the same tree as nested lists, always in the page. It is the default below 600 px and available everywhere through "Show as list".
- **Node name read aloud:** "Turn 3, branch B, you said: I led the migration. Has feedback."

## Performance budget

| Measure | Budget |
| --- | --- |
| JavaScript on `/`, compressed | 160 KB including the framework |
| JavaScript on `/simulation` | 200 KB |
| Fonts on first load | 120 KB; Devanagari only when needed |
| Largest Contentful Paint, throttled mobile | 2.5 s |
| Layout shift | 0.05 |
| Artwork frame cost | 6 ms on the owner's MacBook Air; stops when off screen or the tab is hidden |

**Measured after Phase 02.6, 25 December 2026** (headless Chromium, 390 × 844, compressed transfer):

| Measure | Before | Now | Within budget |
| --- | --- | --- | --- |
| JavaScript needed to open `/` | 195 KB | 172 KB | **No**, 12 KB over. About 135 KB is the framework |
| JavaScript for other pages, fetched quietly afterwards | 12 KB | 51 KB | Not budgeted |
| Fonts on `/` | 187 KB | 87 KB | Yes |
| Fonts on `/scenarios`, which shows Devanagari | 381 KB | 172 KB | Devanagari only when needed |
| Layout shift | 0 | 0 | Yes |
| Largest Contentful Paint on the live site, 1.6 Mbps and processor slowed four times | 1.1 to 1.3 s | 1.1 to 1.2 s in five of seven loads. One took 4.3 s and one did not finish | **Not always**, see below |

The two slow loads came during heavy automated testing from one connection. Their cause is not known. Forty later loads without slowing all finished, the longest in 1.4 s.

**Phase 03A, 25 December 2026:** script files named in the page, compressed. `/` is unchanged at 203.5 KB. `/scenarios` went from 225.3 to 228.1 KB, `/simulation` from 236.9 to 240.1 and `/review` from 233.6 to 238.2. This count includes files fetched later, so it is higher than the table above.

**Live screens and coaching, 25 December 2026**, same count: `/` 204 KB, `/scenarios` 238, `/simulation` 251, `/review` 247, `/lab` 245, `/research` 183. The landing page did not grow. The others grew by about 10 KB each for live access, the summary and the new controls. `/simulation` is over its 200 KB budget by this wider count.

**Phase 05, 25 December 2026.** The landing page had grown back to 223 KB of scripts, because the sidebar loaded the live-access code and a money formatter pulled in every scenario. Both are fixed, and `tests/unit/weight.test.ts` fails if they return. Same count for every row: all script files fetched, compressed, 1440 × 900.

| Page | Before | After |
| --- | --- | --- |
| `/` | 223 KB | **167 KB.** 7 KB over the 160 KB budget. React and Next.js are about 130 KB of it |
| `/lab/study` | 290 KB | 202 KB |
| `/scenarios` | 283 KB | 282 KB, including pages fetched ahead |
| `/lab` | 269 KB | 268 KB, including pages fetched ahead |

What changed earlier: ₹ alone was fetching a 90 KB font file, so it now has its own 1 KB file. Devanagari keeps one weight. The landing page no longer loads validation or browser storage. Artwork timing is in [15](15-MOTION-AND-INTERACTION.md). Lighthouse and real devices have not been used.

## Fallbacks

| Missing | Result |
| --- | --- |
| JavaScript | Landing and research text come from the server. **Not built:** a notice in the app that it needs JavaScript |
| Canvas | No drawing. The buttons and the text list still work |
| WebGL2 | A still picture of the same drawing |
| Reduced motion | Final states appear at once; no scroll-linked movement |
| IndexedDB (blocked storage) | **Not built.** Planned: the session works in memory with a clear warning |
| Network | Current session stays readable and replayable; sending fails with a reason and keeps the words |

## Build order

1. Tokens, type, shell. 2. Audio and record controls with fixtures. 3. Simulation. 4. Graph and outline. 5. Review. 6. Scenarios. 7. Voice Lab. 8. Landing. 9. Research.

The landing page comes late on purpose. It is the easiest place to lose a day, and the simulation is what earns the "core feature works" points.
