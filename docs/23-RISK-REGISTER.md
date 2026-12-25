# 23. Risk register

P = probability, I = impact (H, M, L). Probabilities are judgements, not measurements. Review every evening.

## Act on these first

| ID | Risk | P / I | Detect | Prevent | Recover | Reduce scope |
| --- | --- | --- | --- | --- | --- | --- |
| R1 | Private TTS details leak through the public repo, video or logs | M / H | Terms scan before push; review of recordings | Private config, neutral labels, scan | Make the repo private, tell the organiser at once, rotate the key, rewrite history with approval | Remove the preview adapter from public code |
| R2 | Latest TTS documentation arrives late, or access fails | M / H | Not in `private/` by 26 Dec, noon | Ask today; build against the generic contract | Follow the stop rule in 16 | Voice Lab compares two Bulbul conditions |
| R3 | Expressive controls are missing or have no effect | M / M | Extreme-value test | UI built from `capabilities()` | S2 on Bulbul presets | Drop S2 and voice forks |
| R4 | Not enough time for everything | H / H | Gate missed in 25 | One vertical slice first; landing late | Apply the cut order in 02 | One scenario |
| R5 | Commits attributed to the wrong person | H / M | `git log --format='%an %ae'` before push | Local identity; check before first commit | Fix before pushing; after pushing, rewrite only with approval | None |
| R6 | Registered email not on the leaderboard (Luma shows closed) | L / H | Look today | None | Contact organisers on Discord | None |

## Technical

| ID | Risk | P / I | Detect | Prevent | Recover | Reduce scope |
| --- | --- | --- | --- | --- | --- | --- |
| R7 | Node breaks again | L / M | `node -v` at session start | Use the Node 24 path; no Homebrew upgrades | Official Node 24 archive unpacked in the user folder, with approval | None |
| R8 | Sarvam API outage | L / H | 5xx errors in logs | Clear errors, no automatic retry | Wait; demonstrate fixtures, labelled | Recorded real session replay |
| R9 | Invalid structured replies | M / M | Rate of repairs | Strict schema, Zod, small contract | Repair once; tool calling; fallback model | Fewer proposal fields |
| R10 | Replies are too slow | M / M | Median over 8 s | Short replies, no reasoning model in the loop | Text first, audio after; streaming | Voice on key turns only |
| R11 | Microphone fails on a browser | M / M | Manual matrix | WAV conversion, clear permission states | Typing | State supported browsers |
| R12 | Audio does not play | M / M | Rejected `play()` | Start after a gesture | Play button; retry | Text only |
| R13 | Artwork is slow or broken on phones | M / L | Frame time; phone check | Canvas 2D, capped cells | Static SVG | Remove it |
| R14 | Vercel limit or build failure | L / H | First deployment on 26 Dec | Small payloads | Roll back | Video plus repo |
| R15 | Browser differences | M / M | Manual checks | Standard APIs | Fix P0 paths only | List as untested |

## Money, people and process

| ID | Risk | P / I | Detect | Prevent | Recover | Reduce scope |
| --- | --- | --- | --- | --- | --- | --- |
| R16 | Unexpected price | M / M | Dashboard after LIVE-00 | 20-call cap on the latest voice | Recalculate the budget | Fewer clips |
| R17 | Credits run out | L / H | 402 errors; balance check | Session cap, reserve | Release the reserve; labelled fixtures | Close live demo |
| R18 | Claude usage runs out | M / H | Usage warning | Handoff kept current; small commits | Continue in a new session or ChatGPT from the handoff | Finish P0 only |
| R19 | Too few listeners | M / M | Fewer than 5 confirmed by 27 Dec | Invite people on 26 Dec | Shorten to S1 | Report as a pilot |
| R20 | GitHub login or wrong active account | L / M | `gh auth status` | Check before each push | Switch account; keep a `git bundle` backup | None |
| R21 | Submission form or platform fails | L / H | Early trial on 29 Dec | Finish by 6 PM | Screenshot; email and Discord message with links before the deadline | None |
| R22 | Pre-existing design breaks a rule | L / H | Rules Q2 | No copied assets | Change palette and type | None |
| R23 | Feedback sounds like a diagnosis | L / H | Review of question wording | Observable questions only | Remove the question | Quotes without judgements |
