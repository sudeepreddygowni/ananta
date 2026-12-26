# 22. Deployment plan

Limits read from Vercel's documentation on 25 December 2026.

## Current state

| Item | Value |
| --- | --- |
| Live site | https://ananta-two.vercel.app (`ananta.vercel.app` belongs to someone else) |
| Project | `ananta`, under the owner's personal team, Hobby plan |
| Settings | Next.js, Node 24.x, functions in Mumbai (`bom1`) |
| Variables | `ANANTA_PROVIDER_MODE=mock` and `ANANTA_LIVE_ENABLED=false` in production, preview and development. No key is stored |
| Deployment method | Automatic. GitHub is connected, so **every push to `main` is published at once, without waiting for CI**. Run every check before pushing |
| Protection | Production address is public. Per-deployment addresses need a Vercel sign-in |

First seen on 25 December 2026, when commit `9c8f557` deployed itself.

**By hand**, if the connection fails, after CI passes on `main`:

```bash
git clone https://github.com/sudeepreddygowni/ananta.git /tmp/ananta-release && cd /tmp/ananta-release
vercel link --yes --project ananta --scope sudeepreddygowni && git checkout .gitignore
vercel deploy --prod --yes --scope sudeepreddygowni
ANANTA_E2E_URL=https://ananta-two.vercel.app npm run test:e2e   # from the working copy
```

## Limits

| Constraint | Documented value | Effect on us |
| --- | --- | --- |
| Request body | 4.5 MB | Largest upload is a 4 MB CV. Fine |
| Response body | 4.5 MB; streamed responses exempt | Largest clip is estimated at 1.5 MB. Return bytes, not base64 |
| Function duration, Hobby | 300 s default and maximum with Fluid compute | Our routes end by 45 s |
| Memory, Hobby | 2 GB, 1 vCPU | Fine |
| Runtime logs, Hobby | Kept 1 hour | Copy what matters into the build log |
| Password Protection | Paid (Pro) | Use our own demo code |
| Vercel Authentication | Available on Hobby | Good for previews. Not for production, because judges could not enter |

Sources: [functions](https://vercel.com/docs/functions/limitations), [duration](https://vercel.com/docs/functions/configuring-functions/duration), [limits](https://vercel.com/docs/limits), [Hobby](https://vercel.com/docs/plans/hobby).

**Not confirmed:** writable disk behaviour (we write nothing to disk), whether rate-limiting rules exist on Hobby, and Hobby's terms for this kind of use. The owner should check the last one.

## Original setup plan

1. Create the GitHub repository under `sudeepreddygowni` and connect it to a new Vercel project.
2. Node 24.x in `package.json` `engines` and in project settings. No custom build command.
3. Region: Mumbai (`bom1`) for functions if Hobby allows choosing it, since users and probably the API are in India. Measure it; do not assume.
4. Route handlers use the Node runtime with an explicit `maxDuration`.
5. Variables: all values from `.env.example`, in Production only. **Preview deployments stay in mock mode with no key.** Mark the key and latest TTS config as sensitive.

## Releasing Phase 06B

Approved by the owner on 25 December 2026, in sample mode only.

1. `db/migrations/0002_services.sql` is applied to the shared database. Before that it was tried there inside a transaction and rolled back, and the released version passed its own 78 tests on the new table. A second run changes nothing. All 136 records stayed the same.
2. The branch passed CI and was merged into `main`, which published it: `bfabc5a`.
3. The public site gets the sample version of the new features: an invented person, no uploads kept, no key. Live mode stays off.
4. Roll back to `6c122aa` if needed. That version accepts conversations made with a plan and ignores the plan. This was checked against its data rules, not in its interface.

## Releases

| Release | Commit | Roll back to |
| --- | --- | --- |
| Release 1 of Prepare, 26 December 2026 | `52429c0` | `814b3f6` |

## Release steps

1. CI green, secret and confidential-terms scans clean.
2. Deploy a preview. Check E2, E5 and E9 by hand on a phone and a laptop.
3. Promote to production.
4. Smoke test production: landing, one fixture session, one live turn with the code, one lab pair.
5. Record the commit, URL and result in the build log.

First production deployment: **25 December**, a day early.

## Live access on the public site: prepared, not active

Nothing below is on Vercel. `private/production.env` (ignored by Git) holds separate secrets, a separate database user and small limits: 120 credits in total, counting the 72.65 already used, which must be reviewed first, 6 for each access, 4 for each conversation, 1 for each request. The database user can count and stop spending. It cannot delete records, change tables or create anything.

`npm run production -- check` lists what is ready and what blocks it. Two things block it on purpose: a separate Sarvam key, and `LIVE_SCOPE`.

### Settings proposed for judges

A proposal, not active. It needs the owner's own yes. `tests/server/judges.test.ts` rehearses these limits against the real spending SQL in a database on this machine.

| Order | Setting | Value |
| --- | --- | --- |
| 1 | `ANANTA_PROVIDER_MODE` | `live` |
| 2 | `ANANTA_LIVE_ENABLED` | `true` |
| 3 | `ANANTA_GLOBAL_BUDGET_CREDITS` | **What is already counted, plus 60.** Read it that day with `npm run db -- status`. The total counts everything ever spent, so 60 alone would refuse the first judge |
| 4 | `ANANTA_ACCESS_BUDGET_CREDITS` | 15 for each code entry |
| 5 | `ANANTA_SESSION_BUDGET_CREDITS` | 10 for each preparation or conversation |
| 6 | `ANANTA_REQUEST_BUDGET_CREDITS` | 1 for each request |
| 7 | `ANANTA_SESSION_SECRET`, `ANANTA_DEMO_CODE`, `ANANTA_DATABASE_URL` | From `private/production.env`, never the ones this machine uses |
| 8 | `SARVAM_API_KEY` | A separate key, made and entered by the owner, so that it can be revoked alone. Automatic recharge must be off |
| Leave out | `SARVAM_LATEST_TTS_CONFIG`, `ANANTA_RESEARCH_CODE`, `ANANTA_RESEARCH_BUDGET_CREDITS`, `ANANTA_DOCUMENTS_ALLOWED` | |

`private/production.env` still holds the smaller limits below. Afterwards this machine stays in sample mode: its live use would come out of the same 60, and closing `npm run live` would switch the site off.

**Activation checklist.** Nothing here has been done. Each line needs the one above it.

| # | Step | Who | Done when |
| --- | --- | --- | --- |
| 1 | Say yes to public live access, and to a figure in credits | Owner | Written in chat |
| 2 | Create a separate Sarvam key with no automatic top-up, and put it in `private/production.env`. Never in chat | Owner | `npm run production -- check` accepts the settings |
| 3 | Decide who gets the access code: judges only, by private message. One code opens 6 credits for 2 hours | Owner | Decided |
| 4 | Confirm the site's own limited database user: it can count and stop, not delete or change tables | Claude | The same command says ready |
| 5 | Set `LIVE_SCOPE` to `"all"`, change its test, run every check, push, wait for CI | Claude | CI green, site still in sample mode |
| 6 | Add the values in Vercel, Production only, marked sensitive. Preview stays in mock mode | Owner | `production -- check` has no blocked line |
| 7 | Redeploy, then `npm run db -- on` | Claude | `/api/access` answers `available: true` |
| 8 | Smoke test: a wrong code is refused, one short conversation works, leaving works | Claude, then owner | About 1 credit in `npm run db -- status` |
| 9 | Compare that figure with the Sarvam dashboard | Owner | They agree, or step 10 |
| 10 | Rehearse the stop: `npm run db -- off`, see a live call refused, then `on` | Claude | Refused within one request |

**While it is on:** `npm run db -- status` morning and evening, beside the dashboard. Vercel keeps logs for one hour on this plan. They hold request identifiers, limits and costs, never words. The limits refuse a call whatever happens to the site's code, because each one is checked in one database statement.

**To stop:** `npm run db -- off` stops every live call at once, on the site and on this machine, without a deployment. Then revoke the Sarvam key, or set `LIVE_SCOPE` back and deploy. While the site is live, don't use `npm run live`: closing it switches the site off too.

## Rollback

Use Instant Rollback to the last good deployment (`vercel rollback <deployment address> --scope sudeepreddygowni`), then smoke test. Tag each good release `good-YYYYMMDD-HHMM`. For a credit or confidentiality incident: `npm run db -- off`, then revoke the Sarvam key, then roll back.

## If Vercel blocks something

| Problem | Simpler option |
| --- | --- |
| Slow or blocked live calls | Record the demo locally; the public site stays in fixture mode |
| Large audio | MP3 at a lower bitrate, or streamed response |
| Account or build failure | Submit the repository with setup steps and a video; the rules accept a working link **or** a demo video for "Shipped" points |
