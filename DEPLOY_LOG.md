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
