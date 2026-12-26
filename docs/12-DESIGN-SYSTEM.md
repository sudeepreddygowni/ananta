# 12. Design system

Values are proposals to implement as custom properties in `src/app/tokens.css`. Contrast ratios were calculated, not estimated.

## Logo (frozen 25 December 2026)

The logo is the **Horizon mark**, chosen by the owner. Do not redraw it, add versions or change its proportions without the owner's approval.

- **Idea.** One point on the rim of a disc, and the paths that leave it. Each cut edge is a geodesic of the Poincaré disc, the same geometry as the network on the home page.
- **Two drawings.** The standard one, and one with wider cuts for 32 pixels and below. Both are in `src/components/Logo.tsx`.
- **Files.** `public/brand/` holds the symbol, wordmark and full logo in black, white and cobalt, plus the avatar and PNG icons. `src/app/` holds the adaptive favicon, the ICO fallback, the Apple icon and the social image.
- **Colour.** One flat colour at a time: `#111111`, `#f2f1eb` or `#1535ff`.
- **In the app.** The mark sits beside the name in the header. On the home page it sits alone in the corner, and the large name is unchanged.
- **Not checked.** The search for similar logos was visual only. It is not trademark clearance for the mark or the name.

## Colour

| Token | Value | Use | Contrast on paper |
| --- | --- | --- | --- |
| `--paper` | `#F2F1EB` | Default background | n/a |
| `--stone` | `#DADBD5` | Secondary surface, inactive areas | n/a |
| `--ink` | `#111111` | Text, rules | 16.7 |
| `--ink-2` | `#55554F` | Secondary text | 6.6 |
| `--ink-3` | `#6E6E68` | Large or incidental text only | 4.5 |
| `--cobalt` | `#1535FF` | The active thing, primary action, focus | 6.2 (5.1 on stone) |
| `--deep` | `#101B70` | The other branch in comparisons | 13.1 |
| `--alert` | `#B3261E` | Errors, recording | 5.8 |
| `--caution` | `#8A4B00` | Sample label, "Unclear" | 6.0 |

Cobalt means "active" and nothing else. Colour never carries meaning alone: branches also differ by line style (solid, dashed) and label (A, B). Light theme only in the MVP.

If the asset rule forbids reusing the palette, change the hex values here and recheck contrast. Nothing else depends on them.

## Two environments (25 December 2026)

| | Where | Look |
| --- | --- | --- |
| Brand | `/` | Unchanged: paper background, very large type, square bands, artwork |
| Workspace | Everything else, inside `AppShell` | Calm: `--surface` `#FBFAF6`, white input surfaces, `--line` hairlines, page titles up to 48 px |

Workspace tokens: `--surface`, `--wash` (hover, sidebar), `--tint` (your own words, selected), `--line`. Radii: `--r-s` 4, `--r` 6, `--r-l` 8, `--r-xl` 12 for the large input surfaces. Mono type is for measurements and labels of origin only. The sidebar is 236 px, 60 px when folded, folds by itself in a conversation, and is a drawer below 900 px.

**The Voice Lab** has a look of its own, approved by the owner on 25 December 2026 from a measured prototype (`src/features/lab/Frame.tsx`). It is not inside `AppShell`.

| Part | Rule |
| --- | --- |
| Frame | A strip of icons (56 px), a menu (248 px, folds away), one panel with 10 px corners. Settings (400 px, 328 below 1,440) stay beside the work from 1,000 px. Between 700 and 999 px they open as a drawer, below that as a sheet from the bottom |
| Controls | Pills of 36 px, chips of 28, thin pale borders. Under 1,000 px or for touch: 44 and 40 |
| Cobalt | One main button on a screen, the played part of a waveform, the voice mark, focus. A chosen answer gets a cobalt ring and cobalt words, never a filled block |
| Text | The line being spoken sits on the page, not in a box |
| Listening pages | The same look with no menu and no strip (`Sheet.tsx`), so nothing distracts or hints at a voice |

The values are custom properties on `.look` in `Frame.module.css`. Shared buttons read them, with the older look as the fallback, so other pages did not change.

**Prepare** has a look approved from a prototype on 26 December 2026 (`src/features/prepare/look.module.css`). It sits inside `AppShell` and borrows the Voice Lab's controls.

| Part | Rule |
| --- | --- |
| Head | The person's own words as the title, who and when under it, then three tabs: Prepare, Rehearse, Take it with you |
| Cobalt | One main button on a screen, the open tab, the tick on a finished line |
| Chosen answer | An ink ring and "On your card". Not a colour alone |
| Live AI | One strip under the tabs: the agreement, credits left, and leaving. It isn't there when live AI is closed to everyone. Suggested lines and AI voices are always marked |
| The card | One sheet. It prints on one A4 page with no buttons, hints or empty parts |

The conversation map is a dial (`src/features/graph/layout.ts`). Rings are turns and all touch where the conversation began, a branch leaves at an angle, and the arcs outside are the topics covered. It draws saved turns only and moves only when something changes.

## Type

| Role | Family | Size | Line height | Tracking |
| --- | --- | --- | --- | --- |
| Display | Inter Tight 560 | `clamp(44px, 8.8vw, 164px)` | 0.93 | −0.05em |
| Title | Inter Tight 540 | `clamp(28px, 3.4vw, 58px)` | 1.05 | −0.035em |
| Line (the spoken words) | Inter Tight 480 | `clamp(22px, 2.2vw, 34px)` | 1.3 | −0.015em |
| Body | Inter Tight 400 | 17px | 1.5 | 0 |
| Label | Inter Tight 520 | 14px | 1.35 | 0 |
| Data | JetBrains Mono 400 | 13px | 1.45, tabular figures | 0 |

**Devanagari uses Anek Devanagari** in one weight (480), loaded only when Hindi is on screen. Rules for Indic text: no negative tracking, line height at least 1.5 (1.35 for display), size about 1.08 times the Latin, and `lang="hi"` set on every Hindi element. Every font is served from our own site.

## Space and layout

- Scale: 4, 8, 12, 16, 24, 32, 48, 72, 112 px. Side margin `clamp(18px, 2.8vw, 44px)`.
- 12 columns above 900 px; 4 columns below.
- Text measure 60 characters or fewer.
- Structure comes from rules (1 px ink) and space. No shadows. Buttons have small corners: 4 px for compact controls (`--r-s`), 6 px for buttons (`--r`), 8 px for the one main action, recording and dialogs (`--r-l`). On the landing page, panels and bands stay square. No pills. Set by the owner on 25 December 2026.

## Breakpoints

600, 900 and 1280 px. Layouts are also checked at heights under 700 px, because the simulation must fit without scrolling to the reply controls.

## Components

| Component | States that must exist |
| --- | --- |
| Button (primary, secondary, text) | rest, hover, focus, active, disabled, busy |
| Record control | idle, asking permission, recording with countdown, processing, denied, unavailable |
| Audio player | empty, loading, ready, playing, ended, error |
| Line (one speaker's words) | current, past, dimmed, quoted as evidence |
| Map point | current, on path, other branch, open fork |
| Status line | waiting, speaking, recording, transcribing, thinking, looking back, branching, problem, finished |
| Judgement row | clear, unclear, dropped (not rendered) |
| Source label | Sample, Live, Latest voice |
| Field, select, segmented control | rest, focus, error, disabled |
| Notice | info, error with an action |

Touch targets are at least 44 × 44 px. Focus is a 2 px cobalt outline with a 2 px offset; on cobalt backgrounds it is paper.

## React Bits

Checked against the official repository at commit `fe3cfe8`. Licence: MIT + Commons Clause, which allows use inside a product.

| Component | Exists | Finding | Decision |
| --- | --- | --- | --- |
| DecryptedText | Yes | Needs `motion`; handles reduced motion | Skip: scrambled words hurt reading |
| LineSidebar | Yes | No extra dependency; no reduced-motion handling | Skip: our graph outline does this job |
| VoicePill | Yes | Needs Hugeicons; no reduced-motion handling | Skip: our recorder has more states |
| ScrubField, ChapterRail | Yes | Need `motion` | Skip |
| BranchedMenu | Yes | A menu, not a data graph | Skip |

**Decision: use none in P0.** Each would add a dependency for something small that we need to control closely. If one is added later, record its name, commit, licence and changes here.
