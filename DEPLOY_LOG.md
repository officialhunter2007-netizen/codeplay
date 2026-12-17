# Deployment log

## Pre-deployment backup

- Date: 2026-12-17 (UTC+1 local; backup ~00:24 UTC)
- Tag on `main`: `pre-teacher-v2-2026-12-17` (`2e8df2d`)
- Backup directory: `backups/pre-teacher-v2-2026-12-17/`
- Contents: previous `dist`, `flags.json`, PM2 metadata (`pm2-jlist.json`, `dump.pm2`)
- Student logs were not modified.

## Deployment 1 — initial teacher-v2 production rollout

- Time: 2026-12-17 ~00:31–00:35 UTC
- Git: `main` merge commit `b9213af`; deployment commit `732a63e`
- Flags: all ten teacher flags switched to `on` in `config/flags.json`
- Build: `npm run build` passed (design tokens, TypeScript, Vite)
- PM2: restarted `codeplay-app`; health returned `{"status":"ok"}`
- Served bundle: `assets/index-Dkch5Qb2.js`
- Smoke: first six desktop scenarios passed; mobile 390px was blocked by the floating reviewer bar. Fixed and redeployed below.

## Deployment 2 — mobile reviewer-bar fix

- Time: 2026-12-17 ~00:46 UTC
- Commit: `4bfa8a3` (`Keep reviewer bar compact on mobile lessons`)
- Flags: all ten `on`
- Build: passed
- PM2: restarted `codeplay-app`; health `{"status":"ok"}`
- Served bundle: `assets/index-C6wCkmvq.js`
- Smoke: 7/7 cases completed after the fix. Discovered wrong highlight in division-by-zero state (`#include` inherited from legacy path).

## Deployment 3 — runtime diagnostic highlight fix

- Time: 2026-12-17 ~00:50 UTC
- Commit: `0e8eea9` (`Avoid stale legacy highlight for runtime diagnostics`)
- Flags: all ten `on`
- Build: passed
- PM2: restarted `codeplay-app`; health `{"status":"ok"}`
- Served bundle: `assets/index-DXz4NqEp.js`
- Smoke: 7/7 passed. Discovered missing highlight on the `Cout` misspelling.

## Deployment 4 — Cout highlight fix (current)

- Time: 2026-12-17 ~00:54 UTC
- Commit: `ab90979` (`Highlight misspelled Cout token in v2 diagnostics`)
- Flags: all ten `on`
- Build: passed (design tokens, TypeScript, Vite)
- PM2: restarted `codeplay-app`; health `{"status":"ok"}`
- Served bundle: `assets/index-D6WNmS8z.js`
- Smoke: 7/7 passed with screenshots under `test-results/production-smoke/`:
  - `reference.png`: level 1, full `"عم"رو"` highlight, no legacy text.
  - `valid.png`: valid program runs and advances to `name-success`.
  - `stream-direction.png`: `cout >>` guided correctly.
  - `capital-cout.png`: `Cout` highlighted and explained.
  - `division-zero.png`: runtime division-by-zero message, no stale highlight.
  - `cin.png`: interactive terminal accepted input and printed `14`.
  - `mobile-390-reference.png`: mobile 390px reference case with level-1 message and full highlight.
- Log monitoring: 2026-12-17 00:56:13–01:06:13 UTC (600 seconds): `newLines=0`, `matchedErrors=0`, `clean=true`. No server errors appeared during the monitoring window.

## Deployment 5 — single-voice diagnostics, hidden-plan UI, message lint

- Time: 2026-12-17 03:31:37+01:00
- Commit: `0232d46` (`Unify result diagnostics and wire hidden fix plans into production UI`)
- Flags: all ten `on`
- Build: passed including `lint:messages` and design tokens
- PM2: restarted `codeplay-app`; health `{"status":"ok"}`; served bundle `assets/index-DBFUuv5E.js`
- Verification: unit tests 506+ passed in affected suites, golden 150/150, visual 7/7. Five-error production smoke detected brief legacy panel text while hidden plan was pending.

## Deployment 6 — provisional TeacherDecision message during hidden-plan wait (current)

- Time: 2026-12-17 03:37:50+01:00
- Commit: `96970eb` (`Show TeacherDecision message while hidden plan is pending`)
- Flags: all ten `on`
- Build: passed including `lint:messages`
- PM2: restarted `codeplay-app`; health `{"status":"ok"}`; served bundle `assets/index-C7toP-w7.js`
- Production multi-error smoke (public Tailscale URL):
  - Round 1 screenshot: `test-results/production-smoke/multi-round1.png`
  - Round 2 screenshot: `test-results/production-smoke/multi-round2.png`
  - Round 1: count **5**, 5 highlights (2 glow, 3 soft), panel message equals teacher message, raw compiler hidden and sanitized in collapsed details.
  - Round 2 after fixing Cout: “أصلحت كلمة Cout في السطر 5. بقي 4 مواضع…” with 4 highlights (2 glow, 2 soft), panel/teacher identical.
  - All ten flags returned `true`.

## Deployment 7 — DeepSeek-V4.1-Flash-1214 + count/elimination fixes

- Time: 2026-12-17 04:47:03+01:00
- Commit: `c56a144` (`Switch teacher to DeepSeek-V4.1-Flash-1214 and tighten hidden-plan counts`)
- Flags: all ten `on`
- Build: passed; PM2 restarted; health `{"status":"ok"}`; `/api/metrics` confirmed provider `deepseek`, model `deepseek/deepseek-v4.1-flash-1214`.
- Verification: QuoteCount 20/20, TeacherCore 64/64, PromptConsistency 3/3, Flags/Verification 7/7.

## Deployment 8 — thinking disabled and final quality gates

- Time: 2026-12-17 05:38:43+01:00
- Commit: `2a986b2` (`Tune DeepSeek thinking and finalize teacher-v2 quality gates`)
- Flags: all ten `on`
- Build: passed (`lint:messages` included); PM2 restarted; health `{"status":"ok"}`.
- Production smoke refreshed for all seven baseline cases, five-error steady rounds, and struggling/flying rounds. `REVIEW_QUEUE.md` generated with 50 synthetic conversations; mutation-quality 2000-case report generated.

## Deployment 9 — diagnostic range merge fix (current)

- Time: 2026-12-17 05:58:50+01:00
- Commit: `a146db3` (`Fix diagnostic range merging and document final gate status`)
- Flags: all ten `on`
- Build: passed; PM2 restarted; health `{"status":"ok"}`; served bundle `assets/index-D-SJ6Qz3.js`.
- Production verification: seven baseline smoke cases pass; five-error round 1 shows count 5 and line-sorted batch (line 5 then line 9), round 2 shows `cot` correctly; struggling and flying smoke checks all true; panel/teacher diagnostic equality true.
