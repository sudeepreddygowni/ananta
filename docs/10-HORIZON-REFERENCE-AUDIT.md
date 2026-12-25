# 10. Horizon reference audit

**File audited:** the private Horizon file (597,443 bytes, SHA-256 starts `f0df2086`). `horizon-reference.html` was **not** in the project folder. This file calls itself "ANANTA 002 HORIZON" and matches the description, so we treated it as the reference; the owner should confirm. The original was not modified. A scratch copy was served locally and viewed in the built-in browser.

## What it is

A complete offline site for a different product idea: a question-and-evidence workspace with sample material about village water. It is a compiled React build in one file, so the original source is not available.

| Aspect | Finding |
| --- | --- |
| Type | Inter Tight (variable, subset) and a JetBrains Mono subset named "Ananta Mono". Weights 400 to 600. Display tracking down to −0.06em, line height from 0.86 |
| Colour | Paper `#F2F1EB`, stone `#DADBD5`, cobalt `#1535FF`, deep blue `#101B70`, ink `#111111` |
| Layout | Full-bleed sections; one 5fr/7fr grid; side margin `clamp(18px, 2.8vw, 44px)`; wordmark sized `min(25.8vw, 62svh)` |
| Breakpoints | 360, 600, 700 and 900 px, plus aspect ratio 4/5 and heights under 800 px |
| Artwork | One fixed WebGL2 canvas. A shader draws a repeating hyperbolic network inside a circle, then maps brightness to a grid of characters |
| Behaviour | Drag to move through the network; choosing a node recentres it; a wave travels along links; colours invert by section |
| Page length | 6,713 px at 1440 × 900, in five sections |
| Dependencies | React, React DOM, Motion, Hugeicons, four React Bits components (DecryptedText, LineSidebar, LatticeLoader, SwipeToast) |
| Licences | MIT, SIL OFL for fonts, and **MIT + Commons Clause** for React Bits (use in a product is allowed; redistributing components is not) |

## Accessibility

Good: skip link, reduced-motion rules, labelled inputs, live region, decorative canvas hidden from assistive technology, no sideways scroll at 390 px.

Contrast on paper, calculated: ink 16.7, deep blue 13.1, cobalt 6.2, `#55554F` 6.6, `#6E6E68` 4.5. All pass AA for body text. `#A7A8A2` at 2.1 must not carry text.

Limits: network positions have no text equivalent beyond a list of joined nodes, and body text over the artwork relies on careful placement.

## Performance and defects observed

- The canvas renders at 1800 × 1125 for a 1440 × 900 view.
- Median frame time while scrolling was about 33 ms. The browser pane was hidden and may throttle, so **treat this as a hint, not a benchmark**.
- **At 390 × 844 the hero rendered black twice, with near-invisible text.** **Cause, found in Phase 01:** Horizon draws only when something changes, on an opaque WebGL canvas that does not keep its last frame. In the embedded browser pane, which was hidden and throttled, that one frame was dropped and the canvas stayed black until the next draw. Chromium and WebKit phone contexts render it correctly, and forcing one redraw fixed it in the pane. The artwork was not at fault.
- Fonts and code are inline, so nothing is cached between pages.

## What we take, as principles only

1. **"Whichever point you stand on is the centre."** This is a precise description of a branching conversation, and it becomes our graph behaviour.
2. One dominant idea per screen, at very large scale.
3. A single accent colour that always means "active".
4. Artwork made of characters, so it looks computed rather than decorated.
5. Hard edges, rules instead of cards, almost no rounding.

## What we do differently

| Horizon | ANANTA |
| --- | --- |
| The network is an infinite pattern with labels placed on it | The graph is the user's actual session |
| WebGL2 required for the look | One Canvas 2D character renderer for the artwork and the working map. A 2D canvas keeps its last picture, so it cannot go black. Real buttons and a text list carry the content |
| Latin type only | Latin and Devanagari designed together |
| Text over artwork | Text always on a solid surface |
| Movement on pointer only | Movement from real audio and real branching |

## Provenance

On 25 December the organiser told the owner to include the interface in the commits of the hackathon repository. The owner approved a Horizon-inspired frontend on that basis.

| Item | Origin | In this repository |
| --- | --- | --- |
| The Horizon file | Design study made before the hackathon. Creation date not claimed here | No. The original is kept unchanged, outside the repository |
| Palette, type pairing, scale, "where you stand is the centre", hyperbolic network drawn in characters | Horizon | Yes, as design principles and colour values |
| Hyperbolic geometry, endless tree, character renderer, map layout, every screen and all copy | Written during the hackathon, from 25 December 2026 | Yes. The commits show when |
| Horizon source, shader, images, embedded fonts, React Bits components | Horizon | No. None was copied |
| Fonts | Google Fonts, SIL Open Font License | Loaded by `next/font` at build time |
