# 15. Motion and interaction

Motion is used only to show **who is speaking**, **where you are** and **what just split**.

## Tokens

| Token | Value | Use |
| --- | --- | --- |
| `--fast` | 120 ms | Hover, press, focus |
| `--base` | 200 ms | Panels, state changes |
| `--move` | 420 ms | Graph recentre and fork |
| `--ease` | `cubic-bezier(.2, .8, .2, 1)` | Everything that moves |

Only `transform` and `opacity` animate in the app. The Web Animations API and CSS are enough; no animation library.

## Three signature moments

| Moment | Sequence | Reduced motion |
| --- | --- | --- |
| **Fork** (P0) | Later turns fade to 35%; the chosen turn moves to the centre; an open branch draws out; focus lands in the reply field. 420 ms in total, interruptible | Final layout appears at once, with the live message "New branch from turn 3" |
| **Speaking** (P0) | The active node and a level line follow the clip's measured loudness | A static "Speaking" label |
| **Landing network** (P1) | The sample session builds turn by turn as the page scrolls, then forks | Completed drawing |

## Rules

1. Text is readable before any animation ends. Dialogue is never revealed letter by letter.
2. No loop runs while the user is reading or thinking. The thinking state is a text label with elapsed time.
3. Input is never blocked by animation.
4. Pages scroll natively. No scroll hijacking and no custom cursor.
5. The landing artwork stops when off screen, in a hidden tab, or when frames exceed 12 ms for one second; it then stays as a still image.
6. No sound plays without a user action.

## Artwork technique

| Option | For | Against | Decision |
| --- | --- | --- | --- |
| Canvas 2D character grid | Simple, debuggable, works almost everywhere | Slower for very dense grids | **Selected**, at most 6,000 cells, device pixel ratio capped at 1.5 |
| WebGL2 shader | Very dense and smooth | Costly to debug; the reference failed on a mobile viewport | P2 |
| SVG | Accessible, crisp | Slow for thousands of characters | Used for the working graph |
| DOM text | Selectable | Slow and noisy for screen readers | No |

**Limit:** one build and two rounds of revision for the landing artwork. If it is not good by then, ship the static SVG drawing.

## Interaction details

- Press Speak once to start and once to stop. Hold-to-talk is not offered because it excludes some users.
- Switching between A and B in the Voice Lab keeps the playback position.
- Destructive actions ask once, naming what will be lost. Forking never needs confirmation, because it destroys nothing.
- After sending, the reply appears in the conversation at once, marked as sending.
