# 22. Deployment plan

Limits read from Vercel's documentation on 25 December 2026.

## Current state

| Item | Value |
| --- | --- |
| Live site | https://ananta-two.vercel.app (`ananta.vercel.app` belongs to someone else) |
| Project | `ananta`, under the owner's personal team, Hobby plan |
| Settings | Next.js, Node 24.x, functions in Mumbai (`bom1`) |
| Variables | `ANANTA_PROVIDER_MODE=mock` and `ANANTA_LIVE_ENABLED=false` in production, preview and development. No key is stored |
| Deployment method | By command, from a clean clone of `main`. **Pushing does not deploy yet** |
| Protection | Production address is public. Per-deployment addresses need a Vercel sign-in |

**To turn on automatic deployment:** the owner connects GitHub at Vercel → Account Settings → Authentication, as `sudeepreddygowni`, and gives Vercel access to only the `ananta` repository. Then connect the repository under the project's Settings → Git, with `main` as the production branch.

**Until then**, after CI passes on `main`:

```bash
git clone https://github.com/sudeepreddygowni/ananta.git /tmp/ananta-release && cd /tmp/ananta-release
vercel link --yes --project ananta --scope sudeepreddygowni && git checkout .gitignore
vercel deploy --prod --yes --scope sudeepreddygowni
ANANTA_E2E_URL=https://ananta-two.vercel.app npm run test:e2e   # from the working copy
```

## Limits

| Constraint | Documented value | Effect on us |
| --- | --- | --- |
| Request body | 4.5 MB | Largest upload is about 0.9 MB. Fine |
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

## Release steps

1. CI green, secret and confidential-terms scans clean.
2. Deploy a preview. Check E2, E5 and E9 by hand on a phone and a laptop.
3. Promote to production.
4. Smoke test production: landing, one fixture session, one live turn with the code, one lab pair.
5. Record the commit, URL and result in the build log.

First production deployment: **25 December**, a day early.

## Live access on the public site: prepared, not active

Nothing below is on Vercel. `private/production.env` (ignored by Git) holds separate secrets, a separate database user and small limits: 120 credits in total, counting what development already used, 6 for each access, 4 for each conversation, 1 for each request. The database user can count and stop spending. It cannot delete records, change tables or create anything.

`npm run production -- check` lists what is ready and what blocks it. Two things block it on purpose: a separate Sarvam key, and `LIVE_SCOPE`.

**To activate, after the owner's yes:**

1. The owner creates a separate Sarvam key and adds it to `private/production.env`.
2. Set `LIVE_SCOPE` to `"all"`, run every check, and push.
3. The owner adds the values in Vercel, Production only, each marked sensitive. Preview stays in mock mode.
4. `npm run production -- check` shows no blocked line. Then `npm run db -- on`, and deploy.
5. Hold one short conversation, then compare `npm run db -- status` with the Sarvam dashboard.

**To stop:** `npm run db -- off` stops every live call at once, on the site and on this machine, without a deployment. Then revoke the Sarvam key, or set `LIVE_SCOPE` back and deploy. While the site is live, don't use `npm run live`: closing it switches the site off too.

## Rollback

Use Instant Rollback to the last good deployment (`vercel rollback <deployment address> --scope sudeepreddygowni`), then smoke test. Tag each good release `good-YYYYMMDD-HHMM`. For a credit or confidentiality incident: `npm run db -- off`, then revoke the Sarvam key, then roll back.

## If Vercel blocks something

| Problem | Simpler option |
| --- | --- |
| Slow or blocked live calls | Record the demo locally; the public site stays in fixture mode |
| Large audio | MP3 at a lower bitrate, or streamed response |
| Account or build failure | Submit the repository with setup steps and a video; the rules accept a working link **or** a demo video for "Shipped" points |
