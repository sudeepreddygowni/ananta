# 29. Handoff

**Updated:** 25 December 2026, morning IST. **Phase:** 00 complete, awaiting approval. **Credits used:** 0.

## State

Planning documents exist. There is no code, Git repository, package, deployment or remote.

## Decisions needed from the owner

| # | Decision | Needed for | Default if unanswered |
| --- | --- | --- | --- |
| 1 | Approve Phase 01 | Any code | Wait |
| 2 | Commit email for `sudeepreddygowni`. GitHub's private address is used | First commit, today | Do not commit |
| 3 | May the repository be created publicly today, after a scan? | Streak and "Started" points | Commit locally only |
| 4 | Is `ananta-002-horizon.html` the right reference? | Design direction | Assume yes; copy nothing |
| 5 | Latest TTS documentation, saved in `private/` | Voice Lab | Build against the generic contract |
| 6 | Discord `#rules`: Q1 to Q4 and Q7 in [04](04-HACKATHON-RULES.md) | Asset reuse, submission | Strictest reading |
| 7 | Ask the organiser Q5 and Q6 | Public demo | Show nothing of the latest TTS model |
| 8 | Is your registered email on the leaderboard? | Any points | None; check today |
| 9 | Approve LIVE-00: about 12 calls, under 10 credits | Phase 03 | No live calls |

## Blockers

None for Phase 01 except decisions 1 and 2. Phase 03 needs 5 and 9.

## Start of every session

```bash
cd ~/Documents/ananta && export PATH="/opt/homebrew/opt/node@24/bin:$PATH" && node -v
```

Expected: `v24.24.0`. Then read `CLAUDE.md` and this file.

## Next task

Phase 01, task 1.1 in [24](24-IMPLEMENTATION-PLAN.md): set the local identity, initialise Git, scan, and commit the planning documents.

## Read only what you need

| Working on | Read |
| --- | --- |
| Engine, schemas | 07, 09 |
| Recorder, player | 08 |
| Any screen | 12, 14, then 15 |
| Sarvam adapters | 06, 20 |
| Voice Lab | 16, 18 |
| Tests, release | 21, 22, 19 |
