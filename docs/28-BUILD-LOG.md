# 28. Build log

Newest first. Record facts only: what was done, the evidence, and what failed.

## Credit ledger

| Date | Run | Estimated | Actual (dashboard) | Approved by |
| --- | --- | --- | --- | --- |
| 25 Dec 2026 | Phase 00 | 0 | 0 by design; dashboard not checked | n/a |
| 25 Dec 2026 | Phases 01, 02 and 02.5 | 0 | 0 by design: no adapter exists and no key was used; dashboard not checked | n/a |

## Verified requirements

See the status table in [02](02-PRODUCT-REQUIREMENTS.md).

## Dependencies added

| Package | Reason |
| --- | --- |
| next, react, react-dom | The app |
| zod | One definition for every contract, checked at run time |
| idb | Small promise wrapper for IndexedDB |
| typescript 6.0.2, eslint 9, eslint-config-next, type packages | Checks. TypeScript 7 and ESLint 10 did not work with the Next.js lint rules |
| vitest, fake-indexeddb | Unit and storage tests |
| @playwright/test, @axe-core/playwright | Browser and accessibility tests |

## 25 December 2026: Phases 01, 02 and 02.5

**Done**

- Engine, contracts, mock providers and API routes; every screen in [14](14-SCREEN-SPECIFICATIONS.md); browser tests; publication scanner.
- Published `main`, added CI and deployed to https://ananta-two.vercel.app in mock mode.

**Evidence for commit `86888db`**

| Check | Result |
| --- | --- |
| Unit and integration | 133 passed |
| Browser tests, local production build | 35 passed in one run |
| Browser tests, live site | 35 passed |
| GitHub Actions, first run (51724809940) | Both jobs passed |
| Scan of files, bundle and history | 0 problems. No private terms were listed, so only general patterns were checked |
| Fresh clone: install, audit, checks | Passed, 0 known vulnerabilities |
| Vercel | Built in 32 s on Node 24. Commit recorded by Vercel matches |
| Runtime logs after the test run | 241 entries, all information level. The entries read contained no conversation text |

**Found and fixed on the way**

- The workspace grew with its transcript and pushed the reply box off small screens.
- The microphone could stay on if the page was left during the permission question, or if recording could not start.
- A turn reopened from the review could be answered twice after a refresh.
- Audio still loading could be saved again after its conversation was deleted.
- A damaged saved turn could leave later turns without a parent.
- The artwork redrew an unchanged picture 60 times a second.

**Surprises**

- One browser test (E4c) timed out once while the computer was overloaded: the browser stopped drawing before the test reached the feature. It then passed 54 times out of 54 together with its neighbours, and in every later run.
- Vercel could not link the repository, because the account has no GitHub connection. The first deployment was made by command instead.
- `ananta.vercel.app` was already taken.

**Not done**

- The branch was reviewed by its author only, not by a second reviewer.
- Real microphone, real phones, Safari, Firefox and screen readers are untested.

## 25 December 2026: Phase 00

**Done**

- Checked the machine. Node 26 from Homebrew aborts: it needs `libllhttp.9.4.dylib` and 9.5.0 is linked. **`node@24` was already installed and works** (24.24.0, npm 11.21.3). Nothing was installed or repaired.
- Read the hackathon page, FAQ and Luma page. Discord was not read.
- Read Sarvam's public documentation, OpenAPI file and public model list, all without a key.
- Read research and competitor pages. Blocked: the ThePrint and YourStory articles. The two PMC papers were read as abstracts through Europe PMC.
- Audited the private Horizon file from a scratch copy.
- Wrote the planning documents.

**Not done**

- No Git repository was created, because the author email is not confirmed.
- No packages were installed. No code was written. Nothing was published.

**Surprises**

- The project folder was empty; the owner supplied the Horizon file separately.
- The Horizon page rendered black at 390 × 844 in the built-in browser. Cause unknown.
- Sarvam Prism fits our feedback design better than asking a chat model to grade.
