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
| **Landing threads** | As the page scrolls, threads travel as one, a signal passes, and they part in two. Each answer appears beside its own path, and both stay. The words come from a sample the real engine generates, checked by a test | Everything is shown at once |

**Landing map:** choosing a turn sends a signal from the start to that turn. The route is cobalt and thick, turns already visited stay in ink, and the rest are thin. Arrow keys move between turns, a tap selects, and the same map can be read as a list.

## Rules

1. Text is readable before any animation ends. Dialogue is never revealed letter by letter.
2. No loop runs while the user is reading or thinking. The thinking state is a text label with elapsed time.
3. Input is never blocked by animation.
4. Pages scroll natively. No scroll hijacking and no custom cursor.
5. Artwork moves only while it can be seen. It stops off screen, in a hidden tab, when "Pause motion" is pressed, and when the system asks for less motion. Slow drift draws about 30 pictures a second.
6. If pictures arrive late, the drawing first gives up sharpness and then its drift.
7. No sound plays without a user action.

## Artwork technique

| Option | For | Against | Decision |
| --- | --- | --- | --- |
| Canvas 2D | Simple, debuggable, works almost everywhere | Slow for very dense drawings | **Selected** for both maps |
| WebGL2 shader, no library | Very dense and smooth | Costly to debug; needs a still picture where it is missing | **Selected** for the hero and the threads |
| SVG | Accessible, crisp | Slow for thousands of characters | Not used. The working map uses the same renderer, with real buttons on top |
| DOM text | Selectable | Slow and noisy for screen readers | No |

**Why WebGL2.** At the reference's density, about 206 × 82 characters on a 2× screen, Canvas 2D took 20 ms for each picture at the lowest quality and 39 ms at the quality we wanted. A 60 Hz screen allows 16.7 ms.

**Measured on 25 December** (production build, headless Chromium using the owner's MacBook GPU, 2.5 seconds each):

| Case | Middle frame gap | 95th percentile | Main thread busy |
| --- | --- | --- | --- |
| 1440 × 900 at 2×, all three sections | 16.7 ms | 16.8 ms | 3 to 11% |
| 1920 × 1080 at 2×, all three sections | 16.7 ms | 16.8 ms | 4 to 11% |
| 390 × 844 at 3×, processor slowed four times | 16.7 ms | 16.8 ms | 1 to 10% |
| No graphics chip, 1440 × 900: hero and threads | 16.7 ms | up to 33 ms | 1 to 2% |
| No graphics chip, 1440 × 900: map | Slow for about two seconds, then it stops drifting | 133 ms | 1% |

These show that the page keeps up on this one computer. They are not measurements of a real phone, where the graphics chip is slower.

## Interaction details

- Press Speak once to start and once to stop. Hold-to-talk is not offered because it excludes some users.
- Switching between A and B in the Voice Lab keeps the playback position.
- Destructive actions ask once, naming what will be lost. Forking never needs confirmation, because it destroys nothing.
- After sending, the reply appears in the conversation at once, marked as sending.
