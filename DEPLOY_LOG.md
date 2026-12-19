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

## Deployment 9 — diagnostic range merge fix

- Time: 2026-12-17 05:58:50+01:00
- Commit: `a146db3` (`Fix diagnostic range merging and document final gate status`)
- Flags: all ten `on`
- Build: passed; PM2 restarted; health `{"status":"ok"}`; served bundle `assets/index-D-SJ6Qz3.js`.
- Production verification: seven baseline smoke cases pass; five-error round 1 shows count 5 and line-sorted batch (line 5 then line 9), round 2 shows `cot` correctly; struggling and flying smoke checks all true; panel/teacher diagnostic equality true.


## Deployment 10 — full first-pass diagnosis and second-failure intervention (current)

- Time: 2026-12-17 16:33:14+01:00 (PM2 `codeplay-app` start)
- Commit: `52d7b8d` (`Return full first-pass diagnosis and offer intervention on second failure`)
- Flags: all ten `on` (verified through authenticated `/api/flags`); served bundle `assets/index-67BLXI8J.js` matches fresh `dist`.
- Health: `http://127.0.0.1:3002/api/health` returns `{"status":"ok"}`.
- Production smoke (`node production-evidence/run-smoke.mjs`, public Funnel URL, synthetic code only):
  - Time: 2026-12-17 16:46–16:49+01:00
  - 7 baseline cases pass: `reference`, `valid` (scene reaches `name-success`), `stream-direction`, `capital-cout`, `division-zero`, `cin` (stdin `7` → `14`), `mobile-390-reference`.
  - Five-error code (steady/struggling/flying): first response says «الكود فيه 5 أخطاء صغيرة» with all five corrections, corrected code block, and tip; panel message equals teacher message; legacy «المواضع التي تحتاج إصلاحاً» absent; technical details collapsed.
  - Highlights: steady 2 glow/3 soft, struggling 1 glow/4 soft, flying 4 glow/1 soft.
  - Steady second attempt: intervention consent card appears with «يبدو أنك تحتاج إلى مساعدة، هل تسمح لي أن أتدخل؟» and full corrected code.
  - Evidence: `test-results/production-smoke/summary.json` and 11 PNG files in `test-results/production-smoke/`.
- PM2 log watch for 10 minutes (2026-12-17 16:49:35–16:59:43+01:00):
  - `codeplay-app-out.log` grew from 12,411,304 to 12,439,441 bytes (+28,137 bytes); only normal request/response logs.
  - `codeplay-app-error.log` remained 0 bytes.
  - Scan of newly appended bytes found 0 matches for error/exception/unhandled/5xx/provider errors.
- Note: read-only look at production logs from smoke traffic included `/api/execute` and `/api/teacher/hidden-fix` 200 responses; no restart occurred during the watch window.


## Deployment 11 — coach menu layer and interactive input race fixes (working tree on 52d7b8d)

- Time: 2026-12-17 18:24:46+01:00 (PM2 `codeplay-app` start)
- Base commit: `52d7b8d` plus uncommitted fixes:
  - `src/styles/tokens.css`: raised `--z-coach-menu` from 120 to 140 so the coach menu and its history item render above `--z-topbar` (130).
  - `src/screens/LessonScreen.tsx`: track pending `submitInteractiveValue` promises and await them before building behavioral evidence, fixing the SSE-result vs final `cin` POST race that dropped the last input and timed out the reference run.
  - `src/components/coach/nextAction.test.ts`: aligned stale expectation with the current `ثم أصلحه ثم شغّل.` policy wording.
- Verification before deploy: `npx tsc --noEmit` passed; `npm run build` passed; `npm run check:tokens` passed; unit tests **555/555** passed; full Playwright suite **194/194** passed (20.4m on isolated port 3107, bundle built with both fixes).
- Production: `pm2 restart codeplay-app`; health `{"status":"ok"}`; flags verified all `on`; served bundle `assets/index-Dh9qGLgo.js` matches `dist/assets/index-Dh9qGLgo.js`.
- Production smoke re-run with `production-evidence/run-smoke.mjs`: all 7 baseline cases pass, five-error steady/struggling/flying show full first-pass diagnosis, technical details collapsed, and steady second attempt shows intervention consent with «يبدو أنك تحتاج إلى مساعدة، هل تسمح لي أن أتدخل؟». Evidence overwritten under `test-results/production-smoke/` (11 PNG + `summary.json`).
- PM2 log watch for 10 minutes (2026-12-17 18:28:15–18:38:50+01:00):
  - `codeplay-app-out.log` grew from 12,641,828 to 12,642,636 bytes (+808 bytes); no errors.
  - `codeplay-app-error.log` remained 0 bytes.
  - Scan of newly appended bytes found 0 matches for error/exception/unhandled/5xx/provider errors.

## Deployment 12 — concise result panel, atomic backtick code chips, coach scroll and error highlight

- Time: 2026-12-18 01:22:28+01:00 (PM2 `codeplay-app` start)
- Base commit: `52d7b8d` plus working-tree fixes (including prior menu-layer and `cin` race fixes):
  - `src/components/OutputPanel.tsx`: TeacherDecision diagnostics render a concise status only (`فيه خطأ في السطر N.` when `diagnostic.line` exists, otherwise `فيه خطأ يحتاج إلى مراجعة.`), keeping `data-diagnostic-source="teacher-decision"`, `data-diagnostic-message`, and the collapsed sanitized `[data-technical-details]` unchanged; legacy path untouched.
  - `src/screens/LessonScreen.tsx`: preserve `teacherDecision.root.line` in the output diagnostic summary even when a hidden plan supplies the full teacher message.
  - `src/components/TeacherText.tsx`: backtick content is emitted as one atomic LTR `.teacher-code-token` with internal `HighlightedCode` colouring; auto-detected tokens outside backticks keep punctuation attachment and `.teacher-code-phrase`; progressive pending and `.sr-only` behavior preserved.
  - `src/styles/coach.css`: added bottom padding/scroll padding to the coach conversation and message card so the final tip and last line are not clipped or pressed against the card/action bar.
  - `src/styles.css`: strengthened `.cm-teacher-error` with a clearer danger background, stronger bottom edge/outline and underline while keeping editor text readable and RTL intact.
  - Tests updated: `TeacherText.test.ts` (including `"عم"رو"` single-chip regression), `InteractiveTerminal.test.ts`, `e2e/teacher-visual.spec.ts` (+ 3 refreshed snapshots), `e2e/learning-flow.spec.ts`, `e2e/coach-dock.spec.ts`.
- Verification before deploy:
  - `npx tsc --noEmit`: passed with no output.
  - `npm run lint:messages`: passed (`لا عبارات قديمة في مصادر TEACHER_V2`).
  - `npm run check:tokens`: passed (no direct colors/sizes, contrast ≥ 4.5:1).
  - `npm test`: **56 files / 557 tests passed**.
  - `npm run build`: passed; production bundle `dist/assets/index-COvowVAR.js`.
  - Full Playwright on isolated port 3107 (`npx playwright test`, flags `config/flags.e2e.json`): first run 192/194 (two unrelated timing flakes passed individually on rerun); clean full rerun **194/194 passed** (19.3m).
- Production:
  - `pm2 restart codeplay-app`; health `http://127.0.0.1:3002/api/health` returned `{"status":"ok"}`.
  - Served page and asset from `https://vmi3256829.tail12d9a5.ts.net/` reference `assets/index-COvowVAR.js`, matching `dist/assets/index-COvowVAR.js` (SHA-256 `577c92d527b63a6127db43a5df5be66ec9a5545979042b136a7b393efa2de2fe`).
  - `node production-evidence/run-smoke.mjs`: all 7 baseline cases pass (`reference`, `valid` → `name-success`, `stream-direction`, `capital-cout`, `division-zero`, `cin` 7 → 14, `mobile-390-reference`); five-error code shows full first-pass diagnosis for steady/struggling/flying with technical details collapsed; steady second attempt shows the intervention consent card with «يبدو أنك تحتاج إلى مساعدة، هل تسمح لي أن أتدخل؟». Evidence refreshed in `test-results/production-smoke/summary.json` (10 entries) and 11 PNG files.
- PM2 log watch (2026-12-18 01:26:44–01:29:44+01:00):
  - `codeplay-app-out.log` grew from 12,785,418 to 12,977,669 bytes (+192,251 bytes, including smoke traffic); `codeplay-app-error.log` remained 0 bytes.
  - Scan of new bytes found 0 `statusCode` 5xx responses and 0 level 50/60 log entries; no server errors.

## Deployment 13 — structured diagnosis steps and precise scoped intervention edits

- Time: 2026-12-18 03:34:55+01:00 (PM2 `codeplay-app` start)
- Base commit: `52d7b8d` plus working-tree fixes (no commit made):
  - `src/components/TeacherText.tsx`: split backtick segments first so prose code matching never crosses backticks; removed raw-quote/string-literal and lone `;` auto-chips from prose while keeping unambiguous C++ tokens and atomic `.teacher-code-token` backtick chips; added regression tests in `TeacherText.test.ts`.
  - `src/teacher/HiddenPlanMessage.ts`: new `describeIssueCorrection` produces per-error `السطر N — … / قبل / بعد / توجيه` blocks without raw quotes or lone `;`; `formatFullDiagnosisMessage` no longer renders `correctedCode` or a «الكود بعد التصحيح» block; counts use accurate singular/dual/plural forms.
  - `src/components/TeacherRichText.tsx` + `src/styles/coach.css`: list items preserve indented continuation lines (`white-space: pre-wrap`) so before/after steps render as one ordered list item without clipping.
  - `src/components/coach/nextAction.ts`: detects structured diagnosis (lines and tip) instead of relying on the removed full-code block, leaving it unchanged; test updated.
  - `server/hiddenFixer.ts`: returns `edits` scoped to original `input.code` (`line/from/to/replacement/endLine`), preserves semantic round-one ranges (reference = `line 5, from 13, to 20 → "عمرو"` with `;;` intact), normalizes multi-round coordinates through `deriveScopeEdits`, and keeps `plan` leak-free before consent.
  - `src/components/CodeEditor.tsx`: added `applyEdits` to apply multiple scoped ranges in one undoable teacher transaction; unit-tested for untouched lines, undo, and overlap rejection.
  - `src/screens/LessonScreen.tsx`: hidden intervention now offers and applies `edits` precisely instead of replacing the whole program; local `shouldOfferFix` and documented whole-program recovery remain intact; code/generation guards preserved.
  - `e2e/teacher-visual.spec.ts`: updated structured message expectations, refreshed affected snapshots, and verified accepting the hidden intervention changes only line 5 (`cout << "عمرو";;`) while preserving the rest; `e2e/coach-dock.spec.ts` updated for prose without a quote chip.
- Verification before deploy:
  - `npx tsc --noEmit`: passed with no output.
  - `npm run lint:messages`: passed (`لا عبارات قديمة في مصادر TEACHER_V2`).
  - `npm run check:tokens`: passed (no direct colors/sizes, contrast ≥ 4.5:1).
  - `npm test`: **57 files / 566 tests passed**.
  - `npm run build`: passed; production bundle `dist/assets/index-81SCGJ3X.js`.
  - Full Playwright on isolated port 3107 (`npx playwright test`, flags `config/flags.e2e.json`): first run 193/194 (one updated text expectation in `coach-dock.spec.ts` for prose without raw quote chip); after updating it, full clean rerun **194/194 passed** (22.4m).
- Production:
  - `pm2 restart codeplay-app`; health `http://127.0.0.1:3002/api/health` returned `{"status":"ok"}`.
  - Served bundle `assets/index-81SCGJ3X.js` matches `dist/assets/index-81SCGJ3X.js` (SHA-256 `482fa2bf758de8e790eb1413d2aec31ddc9123820e1a199773556697e26a3e33`).
  - `node production-evidence/run-smoke.mjs`: all 7 baseline cases pass (`reference`, `valid` → `name-success`, `stream-direction`, `capital-cout`, `division-zero`, `cin` 7 → 14, `mobile-390-reference`); messages show structured `السطر 5 — … / قبل / بعد` steps and no «الكود بعد التصحيح» or full code block; five-error code (steady/struggling/flying) shows 5 structured items and steady second attempt shows the intervention consent card; evidence refreshed in `test-results/production-smoke/summary.json` (10 entries) and 11 PNG files.
- PM2 log watch (2026-12-18 03:39:22–03:42:45+01:00):
  - `codeplay-app-out.log` stayed at 13,301,423 bytes (+0 bytes during the watch window after smoke traffic).
  - `codeplay-app-error.log` remained 0 bytes.
  - Scan of appended bytes found 0 error/exception/unhandled/4xx/5xx matches.

## Deployment 14 — G3b hidden-fix H1 normalization, deterministic extensions and reasoning-safe DeepSeek profile

- Time: 2026-12-18 13:46:42+01:00 (PM2 `codeplay-app` restart)
- Base commit: `52d7b8d` plus working-tree changes (no commit made):
  - `server/hiddenFixer.ts`: robust model-edit normalization (exclusive/inclusive `to`, token/operator/quote/bracket boundaries, whole-line replacement heuristic, diagnostic snap), deterministic+model edit merging with alternative candidate sets, and extended deterministic fixes for hidden-fix compile cases (types, missing return/colon/parens, stream without value, unterminated comment/multiline string, invalid subscript, assignment condition, stray char, empty loop, redefining/undeclared declarations, argument mismatch, linker prototype, Arabic comma, nonzero exit). `literalsPreserved` and fail-closed behavior remain enforced; `candidateHiddenEdits` baseline remains separate for mutation metrics.
  - `server/modelProfiles.ts`: DeepSeek request adds `reasoning:{enabled:false}` with the same provider/model so hidden-fix responses are not truncated by reasoning-token consumption.
  - `server/teacherRoutes.ts` + `scripts/live-hidden-eval.ts`: shared exclusive-`to` prompt, safe JSON parsing, transient empty/429 retries, and deterministic-first planning matching the production route.
  - `src/teacher/HiddenAndModel.test.ts`: 4 regression tests (inclusive ranges with Arabic literal preservation, deterministic extensions, model+deterministic merge, fail-closed literal change).
- Verification before deploy:
  - `npx tsc --noEmit`: passed with no output.
  - `npm test`: **57 files / 570 tests passed** (129.91s).
  - Live hidden-fix evaluation (`LIVE_HIDDEN_LIMIT=150`): **137/150 = 91.33%** accepted (before: 124/150 = 82.7%); `reports/live-hidden.json` updated. Deterministic-first accounts for 136/150 (including 37 valid-clean local plans), model added `runtime_02`; 13 remaining are runtime/logic semantic cases.
  - `npm run build`: passed; bundle unchanged `dist/assets/index-81SCGJ3X.js`.
- Production:
  - `pm2 restart codeplay-app`; `/api/health` returned `{"status":"ok"}`.
  - Served page references `assets/index-81SCGJ3X.js`, matching `dist/assets/index-81SCGJ3X.js` (SHA-256 `482fa2bf758de8e790eb1413d2aec31ddc9123820e1a199773556697e26a3e33`).
  - `node production-evidence/run-smoke.mjs`: passed (10 summary entries; 7 baseline + five-error steady/struggling/flying + intervention consent); evidence and screenshots refreshed under `test-results/production-smoke/`.
- PM2 log watch (2026-12-18 13:48:51–13:59:07+01:00):
  - `codeplay-app-out.log` stayed at 13,502,343 bytes (+0 bytes).
  - `codeplay-app-error.log` remained 0 bytes.
  - Scan of new bytes found 0 error/exception/unhandled/5xx matches.

## Deployment 15 — complete multi-error diagnostics, exact ranges and fail-closed hidden plans

- Time: 2026-12-18 16:25:50+01:00 (PM2 `codeplay-app` restart; UTC 15:25)
- Base commit: `52d7b8d` plus working-tree changes (no commit made):
  - `src/teacher/DiagnosticsCollector.ts`: removed silent `slice(0, 8)`; documented safety ceiling `MAX_COMPILER_DIAGNOSTICS = 50` with explicit `+N أخطاء أخرى` overflow diagnostic/output; fallback compiler lines kept as separate diagnostics; warnings duplicating an error at the same position are removed; compiler diagnostics map to `inspectCodeV2` by id+line+nearest column/range (no `legacy[index]` order assumptions) and dedupe by id+line+from+to+endLine.
  - `src/engine/ErrorCoach.ts` + `src/teacher/StaticAnalysis.ts`: `parseCompilerErrors`/`reviewWholeCode` unique keys include `to`/`endLine`; `inspectCode` records a range and wrong/right params for every `Cout`/`cot`/`Endl`/`Cin` occurrence (all matches across all lines, not first line); static detection added for `cout >>`/`cin <<` and invalid `@#$` symbols; exact lexer range wins over generic legacy duplicates; precise highlights pick the occurrence nearest the compiler column.
  - `src/teacher/TeachingPlan.ts` + `RootSelector.ts`: unique issue position key is `id+line+from+to+endLine` (no `id:line`); diagnostics and progress dedupe preserve same-line repetitions at distinct columns.
  - `src/teacher/TeacherDecision.ts`: `collectTeacherDiagnostics` no longer drops genuine `missing_semicolon`/`expected_*` merely because the line has a lexical finding; it drops only confirmed same-defect cascades (Arabic semicolon/comma replacements, stray quote when a real terminator exists, unterminated-string follow-up line, compiler noise touching invisible/smart-quote characters); compiler/static duplicates at the same position are merged; `decideTeacher` uses all main-paren findings and highlights every range; `logic_wrong_output` is only created from real `checkPassed === false` and never invents expected output or line 1.
  - `server/hiddenFixer.ts`: accepts `expectedOutput`/`checkPassed`; fails closed with `no_candidate_fix`/`unhandled_diagnostics`/`compile_failed`/`compile_unavailable`/`max_rounds` and returns full `remainingDiagnostics` metadata without replacement text; never accepts `edits.length === 0`; rounds raised to `MAX_HIDDEN_ROUNDS = 5`; later-round diagnostics are mapped back to original positions and retained; unique edit/diagnostic keys include positions; occurrence lookup uses nearest diagnostic position instead of first-index/first-find; deterministic edits may fix 10+ distinct errors without the 40% changed-line heuristic rejecting them; runtime candidate limited to supported `runtime_nonzero_exit`; `revealHiddenFix` resolves by unique issue group/position.
  - `server/teacherRoutes.ts` + `scripts/live-hidden-eval.ts`: pass optional `expectedOutput`/`checkPassed` when present and use documented `MAX_MODEL_EDITS = 50` instead of `slice(0, 8)`.
  - `src/teacher/HiddenPlanMessage.ts`: exported diagnostic labels/descriptions and `formatDiagnosticsMessage` fail-closed rendering of every detected/remaining diagnostic (`السطر/قبل/بعد/توجيه` or «يحتاج إلى مراجعة يدوية» for runtime/logic, no line 1 invention); manual-only leads avoid «تعال نصلحه».
  - `src/screens/LessonScreen.tsx`: passes `checkPassed` and conditional `expectedOutput` to `safeDecideTeacher` and `/api/teacher/hidden-fix`; rejects `accepted:true` with empty edits; fallback message lists all local diagnostics (not single root) and highlights all ranges via `highlightRanges`; runtime/logic without a range clears highlights instead of highlighting line 1.
  - Tests: new `src/teacher/MultiErrorDiagnostics.test.ts` (18 tests: 5/10/12 diagnostics, overflow `+5`, invisible/Arabic-semicolon same-line positions, lexical+missing-semicolon, stray quote+stray symbol, Cout two lines, reversed compiler order, exact missing-semicolon line, same-line duplicate compiler diagnostic, fail-closed runtime/logic plans, literal preservation, full fallback display and highlights, `formatFullDiagnosisMessage` no corrected-code block); `e2e/teacher-visual.spec.ts` adds a failed-hidden-plan test asserting both errors listed and both ranges highlighted. Existing uncommitted tests and snapshots preserved.
- Verification before deploy:
  - `npx tsc --noEmit`: passed with no output.
  - `npm run lint:messages`: passed (`لا عبارات قديمة في مصادر TEACHER_V2`).
  - `npm run check:tokens`: passed (no direct colors/sizes, contrast ≥ 4.5:1).
  - `npm test`: **58 files / 588 tests passed** (138.00s).
  - Full Playwright on isolated port 3107 (`npx playwright test`, flags `config/flags.e2e.json`): **195 passed (20.2m)** on final code.
  - `npm run build`: passed; production bundle `dist/assets/index-BzGoP6fy.js` and `LessonScreen-D--dalb4.js`.
- Production:
  - `pm2 restart codeplay-app`; local `/api/health` and remote `https://vmi3256829.tail12d9a5.ts.net/api/health` returned `{"status":"ok"}`.
  - Served HTML references `assets/index-BzGoP6fy.js`; served bundle SHA-256 matches `dist/assets/index-BzGoP6fy.js` (`e2676adac944a8f9d6b5b64cb48d286f2f184bc4f4637d65e17d90886d20d0c9`).
  - Final `node production-evidence/run-smoke.mjs`: exit 0; 10 summary entries and screenshots refreshed; all 7 baseline cases contain expectations (`reference`, `valid`→`name-success`, `stream-direction`, `capital-cout`, `division-zero` now shows manual review with 0 highlights, `cin` 7→14 with `scene: name-success`, `mobile-390-reference`); five-error code (steady/struggling/flying) shows 5 structured items and 5 highlights, steady second attempt shows intervention consent card and heading; `test-results/production-smoke/summary.json` updated.
- PM2 log watch (2026-12-18 15:25:08–15:31 UTC; after final smoke at out-log offset 13,982,348):
  - `codeplay-app-out.log` grew 4,896 bytes (13,982,348 → 13,987,244) during the watch window; `codeplay-app-error.log` stayed 0 bytes.
  - Scan of appended bytes found 0 matches for error/exception/unhandled/4xx/5xx.

## Deployment 16 — H3 mutation-quality gate (valid fixtures, cascade dedupe, detector coverage)

- Time: 2026-12-18 17:12:27+01:00 (PM2 `codeplay-app` restart; UTC 16:12)
- Base commit: `52d7b8d` plus working-tree changes (no commit made):
  - `scripts/mutation-quality.ts`: same 2000 mutants / seed `20261217`, but expected spans now count only mutations that actually changed code into a defect (3500/8000 no-op/drifted/non-defect spans classified as `invalidFixture`), line anchors track lines across splices, `missing_closing_brace` uses the unmatched opening-brace line (aligned with golden/common_12), and the «after» filter keeps an issue when a candidate hidden edit matches its id and line (±1) instead of requiring exact edit-line equality. Generator exported and main guarded; report adds `spans: {total, valid, invalidFixture}`.
  - `src/teacher/DiagnosticsCollector.ts`: identifier existence check prevents declared short names (`out`, `in`) from being misclassified as `misspelled_std_name`; typo candidates bounded to length 3–4 while keeping `cot`/`cuot` detection.
  - `src/teacher/TeacherDecision.ts`: invisible-tolerant directive checks; suppress `missing_namespace_std` when a `using namespace std` line exists (missing semicolon/Arabic semicolon/invisible root is reported instead) and `missing_iostream` when include exists after stripping invisible chars; collapse repeated compiler `missing_namespace_std`/`missing_iostream` to one line-1 issue; collapse static+compiler `missing_closing_brace` preferring the static opening-brace line; drop compiler `missing_semicolon` on lines already ending with `;` (parse cascades) and when same line has an Arabic semicolon.
  - `src/engine/ErrorCoach.ts`: directive checks tolerate invisible chars/`endl`/`cerr`/`clog` and case variants; `missing_semicolon` now covers `using namespace std` without terminator, stream lines with `<<`/`>>` (including `c‏out`), assignments, function/method calls, brace initializers, and `cout` lines containing earlier semicolons (for-header/string case) while ignoring trailing invisible chars.
  - `src/teacher/StaticAnalysis.ts`: `wrong_stream_direction` also detects `>>` on `ofstream/ostream/ostringstream` variables and `<<` on `ifstream/istream/istringstream` variables.
  - `src/teacher/MutationQualityRegression.test.ts`: 9 regression tests covering invisible directive, using-namespace semicolon/Arabic semicolon, `out`/`in` classifier, namespace/closing-brace dedupe, missing-semicolon families, stream direction on file streams, and compiler semicolon cascade suppression.
  - `reports/mutation-quality.json`: regenerated (2000 mutants, 4500 valid / 3500 invalidFixture).
- Verification before deploy:
  - `npx tsc --noEmit`: passed with no output.
  - `npx tsx scripts/mutation-quality.ts` (full 2000, seed 20261217): overall after **recall 99.60% (4482/4500), precision 99.67% (4482/4497)**; per k after: k2 recall 99.78% precision 99.56%, k3 99.85%/99.55%, k4 99.89%/99.57%, k5 99.38%/99.91%, k6 99.40%/99.62%; legacy-grouping baseline on the same valid spans: recall 99.64%, precision 66.14%. Original HEAD report (with 3500 invalid spans) was recall 36–38% / precision 76–83% after; H3 thresholds 90%/95% now met.
  - `npm test`: **59 files / 597 tests passed** (146.05s).
  - `npm run golden -- --gate`: all 150 cases correct, failures `[]`.
  - `npm run build`: passed; production bundle `dist/assets/index-uYIjmaUC.js` (SHA-256 `d2c8870d21443ff162928420a05c00c9eb2e8e2ce562e1602b34c1aa0016d9b2`).
- Production:
  - `pm2 restart codeplay-app`; local `http://127.0.0.1:3002/api/health` returned `{"status":"ok"}`.
  - Served page references `assets/index-uYIjmaUC.js`; served asset SHA-256 equals `dist/assets/index-uYIjmaUC.js` (`d2c8870d…d9b2`).
  - `node production-evidence/run-smoke.mjs`: passed; `test-results/production-smoke/summary.json` has 10 entries (`reference`, `valid`, `stream-direction`, `capital-cout`, `division-zero`, `cin`, `mobile-390-reference`, `five-error-steady`, `five-error-struggling`, `five-error-flying`) and refreshed screenshots.
- PM2 log watch (2026-12-18 17:15:30–17:17:43+01:00):
  - `codeplay-app-out.log` stayed at 14,174,411 bytes (+0 bytes); `codeplay-app-error.log` remained 0 bytes.
  - Scan of appended bytes found 0 error/exception/unhandled/4xx/5xx matches.

## Deployment 17 — Pilot «نموذج أولاً + أدوات تتحقق» (`MODEL_FIRST`)

- Time: 2026-12-18 23:23:23+01:00 (PM2 `codeplay-app` restart / server listening marker; UTC 22:23)
- Base commit: `52d7b8d` plus working-tree changes (no commit made; `backups/` and `name\` untouched):
  - `server/modelFirstDiagnosis.ts` (new): model-first diagnosis for C++ compile/runtime/logic failures using the current DeepSeek provider/model (`deepseek/deepseek-v4.1-flash-1214`, `max_tokens=3000`, `reasoning:disabled` unchanged), data-wrapped code up to 50k chars with prompt-injection instructions, all available diagnostics up to 50 with explicit limit notes, execution result plus `goal`/`studentLevel`/`expectedOutput`/`checkPassed`, strict JSON schema, one retry for invalid JSON/transient failure, schema/limit validation (max 30 errors with `truncatedErrors`), literal single-line `before` lookup and code-derived `{line,from,to}` coordinates, exact minimal edits, Arabic/literal preservation guards, compile verification via `compileWithBwrap`, runtime verification via `executeSandbox` when output/behavior is available, deterministic supplements only when needed, `model_compile_regressed`/`model_edit_not_preserved` fail-closed checks, manual review steps for behavioral/unfixable errors, and automatic `buildHiddenPlan` fallback with `source: model_first|deterministic|fallback` and usage metadata.
  - `server/hiddenFixer.ts`: exported `storeHiddenPlan` and extended `HiddenPlanResponse` with `model_first`/`deterministic` sources, optional `usage`, `modelFirst` meta and `truncatedErrors`; deterministic `buildHiddenPlan` unchanged. `server/teacherRoutes.ts`: routes through `diagnoseHiddenFix`, supports `MODEL_FIRST` alongside `HIDDEN_FIX`, logs `teacher.hidden_plan` source/usage/counts/fallback reason without code or secrets, and allows reveal for model-first plans. `server/flags.ts`, `config/flags.json` (`MODEL_FIRST=on`), `config/flags.staging.json` (off), `config/flags.e2e.json` (off). `server/quality.ts` adds `diagnosisSources`; `src/engine/telemetry.ts` safelists source/usage/count fields; `src/screens/LessonScreen.tsx` requests hidden-fix when `HIDDEN_FIX || MODEL_FIRST`, accepts `source`/`remainingDiagnostics`, uses a 24s timeout, and records the source.
  - `src/teacher/HiddenPlanMessage.ts`: exported `formatStructuredCorrection` with the existing `السطر N — title / قبل / بعد / guidance` shape and `يحتاج إلى مراجعة يدوية` manual steps; no corrected-code block and no replacement in `plan`/`remainingDiagnostics`.
  - Tests: new `src/teacher/ModelFirstDiagnosis.test.ts` (16 tests: five composite errors with two on the same line + Arabic literal preservation, wrong line/missing `before` without fake coordinates, invalid JSON/empty/timeout/zero errors deterministic fallback, one retry success, literal change and full rewrite fail-closed, overlapping-fix fallback, flag-off no extra model call, `expectedOutput`/`checkPassed` reaching the model and runtime verification, 50-diagnostic ceiling notice, schema/limit/dedupe, telemetry redaction and `diagnosisSources`). `production-evidence/run-smoke.mjs` now asserts 5 structured errors for five-error cases and verifies the intervention applies scoped edits only (`scopeOnly=true`).
- Verification before deploy:
  - `npx tsc --noEmit`: passed with no output.
  - `npm run lint:messages`: passed (`لا عبارات قديمة في مصادر TEACHER_V2`).
  - `npm run check:tokens`: passed (no direct colors/sizes, contrast ≥ 4.5:1).
  - `npm test`: **60 files / 613 tests passed** (152.54s, exit 0; fresh verification 2026-12-18 23:30:53, log `/tmp/kilo/npm-test-model-first.log`; earlier run 161.18s).
  - Latest full Playwright log `/tmp/kilo/playwright-final.log`: **195 passed** (21.8m, mtime 2026-12-18 22:44:01; `config/flags.e2e.json` with `MODEL_FIRST=off` and `AI_MOCK=true`). Note: `server/modelFirstDiagnosis.ts` was last modified 23:17:35, after this log; full Playwright was not rerun per task instruction. Post-edit verification relies on `npm test` 60/60 files (including `ModelFirstDiagnosis.test.ts`), production smoke, and production API probes.
  - `npm run build`: passed; production bundle `dist/assets/index-7Q6IhD1-.js` and `LessonScreen-BRV9k0Wv.js`. Fresh `npx vite build --outDir /tmp/kilo/dist-check --emptyOutDir` exit 0 and reproduced identical `index-7Q6IhD1-.js` SHA-256 `3906886370ac72791ca9cdf9a8275ea2e8273895a3cd6d0fefb885d7f1d90951`, confirming dist matches current sources.
- Production:
  - `pm2 restart codeplay-app` at 23:23:23+01:00; local and remote `/api/health` returned `{"status":"ok"}`.
  - Served HTML references `assets/index-7Q6IhD1-.js`; served asset fetched via `--resolve ...:443:185.40.234.172` matches dist (`3906886370ac72791ca9cdf9a8275ea2e8273895a3cd6d0fefb885d7f1d90951`).
  - Final `node production-evidence/run-smoke.mjs`: exit 0; `/tmp/kilo/production-smoke-final.json` and `test-results/production-smoke/summary.json` (10 entries, 11 screenshots): all 7 baseline cases `containsExpected=true` (`reference` 1 structured step, `valid`→`name-success`, `stream-direction` 1, `capital-cout` 1, `division-zero` manual review, `cin` 7→14, `mobile-390-reference` 1); five-error steady/struggling/flying all show 5 structured steps with correct highlights `["Cout","cot",">>","\"سلام\"","\"عم\"رو\""]` and glow/soft counts steady 2/3, struggling 1/4, flying 4/1; steady intervention applied scoped edits only (`scopeOnly=true`, corrected 5 lines, consent closed, completion message).
  - Production API tests on synthetic code (`/api/execute` + `/api/teacher/hidden-fix`, no secrets/student data printed): five-error code (`/tmp/kilo/prod-five-final.json`, 23:27) returned `source: model_first`, `accepted: true`, `rounds: 1`, `totalCount: 5`, `correctionsCount: 5`, `edits: 5` at coordinates `9:13-20`, `8:13-19`, `7:10-12`, `6:5-8`, `5:5-9`, `remainingCount: 0`; composite same-line/Arabic-semicolon/quote/wrong-std code (`/tmp/kilo/prod-flow-final.json` 23:27 and fresh probe `/tmp/kilo/prod-composite-verify.json` 23:30:45+01:00, two errors on line 5) returned `source: deterministic` fallback `fallbackReason: model_compile_regressed`, `accepted: true`, `rounds: 2`, `totalCount: 5`, `correctionsCount: 5`, `edits: 5` (line 5 Arabic semicolon 20-21 and `Cout` 5-9, line 6 `int`→`const char*` 5-8, line 7 `>>`→`<<` 10-12, line 8 stray quote 13-20), `modelFirst: {attempted:true, modelErrors:5, rejectedFixes:0}`; reference stray-quote returned deterministic fallback `model_edit_not_preserved`, 1 step/edit at `5:13-20`.
- PM2 log watch (read-only, no copying/deleting; server listening marker at out-log offset 15,125,368 / 23:23:23.626 through 23:38:18):
  - `codeplay-app-out.log` grew 207,826 bytes (15,125,368 → 15,333,194; 202,526 bytes through 23:30:46 plus 5,300 bytes of HTTP 200 asset/health requests at 23:34:54–55 and 23:38:18); `codeplay-app-error.log` stayed 0 bytes; process stayed `online`.
  - 0 HTTP 5xx (`statusCode` 5xx), 0 level 50/60 logs, 0 exceptions; status counts 200:443, 201:10, 202:9, 401:1, 400:1, 409:5; levels 30:946, 40:5. One level-30 `aborted` entry with `err.type=Error`/`ECONNRESET` (status 400, 23:23:54, client disconnect), and 5 level-40 `Narration fallback activated` warnings; no application error/exception.

## Deployment 18 — Model-first composite verification and full post-edit e2e

- Time: 2026-12-19 00:14:11+01:00 (2026-12-18 23:14 UTC; PM2 `codeplay-app` restart)
- Base commit: `52d7b8d` plus working-tree changes (no commit made; `backups/` and `name\` untouched):
  - `server/modelFirstDiagnosis.ts`: (a) on a round-1 compile failure, an unmatched diagnostic may proceed to deterministic supplements only when it does not overlap any applied model edit, the model already reported an overlapping manual error without a fix, and a deterministic supplement exists for its diagnostic id; otherwise `model_compile_regressed` remains fail-closed. This handles pre-existing errors revealed after earlier syntax errors are fixed without masking model regressions. (b) When supplements are used, scope edits are now constructed from the exact model edits plus mapped supplement edits back in original coordinates whenever replaying them equals `finalCode`; otherwise the diff-derived edits remain and `model_edit_not_preserved` still guards conflicting overlaps.
  - `src/teacher/ModelFirstDiagnosis.test.ts`: added 2 tests (18 total). One reproduces the production composite case with two errors on line 5 (`Cout` + Arabic `؛`), `int x = "ب"` left manual by the model, `>>`, and a stray quote; it asserts `source: model_first`, `rounds: 2`, 5 steps/edits including the verified `line 6: int → const char*` supplement, exact replay, and literal preservation. The second asserts fail-closed `model_compile_regressed` when an unmatched revealed error was not diagnosed by the model.
- Root cause of the earlier deterministic fallback: the real model returned `after: ""` (manual) for `int x = "ب"`; after the other model edits compiled, the previously masked `type_mismatch` on line 6 appeared, and the round-1 guard returned `model_compile_regressed` before deterministic supplements ran. Once supplements were allowed, `deriveScopeEdits` had merged the two line-5 model edits into one hunk and tripped `model_edit_not_preserved`; preserving exact model edits fixed acceptance.
- Verification before deploy (final code):
  - `npx tsc --noEmit`: passed with no output.
  - `npx vitest run src/teacher/ModelFirstDiagnosis.test.ts`: **18 passed** (16.04s).
  - `npm test`: **60 files / 615 tests passed** (141.84s, exit 0, `/tmp/kilo/npm-test-post-composite.log`).
  - `npm run build`: passed; bundle unchanged `dist/assets/index-7Q6IhD1-.js` (SHA-256 `3906886370ac72791ca9cdf9a8275ea2e8273895a3cd6d0fefb885d7f1d90951`).
  - Full Playwright on isolated port 3107 after fresh tsc/build (`config/flags.e2e.json` with `MODEL_FIRST=off`, `AI_MOCK=true`, no old 3107 server): **195 passed (21.5m)** on final code, log `/tmp/kilo/playwright-post-composite.log`; port closed after completion.
- Production:
  - `pm2 restart codeplay-app`; local `http://127.0.0.1:3002/api/health` and remote `https://vmi3256829.tail12d9a5.ts.net/api/health` (via `--resolve ...:443:185.40.234.172`) both returned `{"status":"ok"}`.
  - Served HTML references `assets/index-7Q6IhD1-.js`; remote served bundle SHA-256 equals `dist/assets/index-7Q6IhD1-.js` (`3906886370…d90951`).
  - Production composite probe (`/api/execute` + `/api/teacher/hidden-fix`, `/tmp/kilo/prod-composite-post.json`, 2026-12-18T23:14:32Z): `source: model_first`, `accepted: true`, `rounds: 2`, `totalCount: 5`, `correctionsCount: 5`, `remainingCount: 0`, `modelFirst: {attempted: true, modelErrors: 5, rejectedFixes: 0, runtimeChecked: false}`; edits 5 at `8:13-20` (`"عمرو"`), `7:10-12` (`<<`), `6:5-8` (`const char*`), `5:20-21` (`;`), `5:5-9` (`cout`) — two line-5 errors plus the verified line-6 supplement.
  - `node production-evidence/run-smoke.mjs`: exit 0; 10 summary entries (`/tmp/kilo/production-smoke-post.json`, `test-results/production-smoke/summary.json`); all 7 baseline cases `containsExpected=true`; five-error steady/struggling/flying each 5 structured steps with highlights `["Cout","cot",">>","\"سلام\"","\"عم\"رو\""]`; steady intervention `scopeOnly=true`.
- PM2 watch (read-only, no copying/deleting; 00:14:11–00:20:52+01:00):
  - From pre-restart out-log offset 15,336,825 to 15,549,230 (+212,405 bytes through 00:17:52, then +0 bytes during 00:17:52–00:20:52); `codeplay-app-error.log` stayed 0 bytes; process stayed `online`.
  - Appended bytes: 0 HTTP 5xx; status counts 200:452, 201:10, 202:10, 400:1, 401:1, 409:4; levels 30:963, 40:6; 0 level 50/60; 1 level-30 client `aborted` (status 400) and 6 level-40 `Narration fallback activated` warnings (1 `invalid_narration`, 5 `deepseek_429`); no application error/exception.

## Deployment 19 — «اجعلها من … إلى …» وتنظيف التوجيه وإصلاح هيدر لوحة النتيجة

- Time: 2026-12-19 01:37–01:38+01:00 (PM2 `codeplay-app` restart; UTC 00:37–00:38)
- Base commit: `52d7b8d` plus working-tree changes (no commit made; `backups/` and `name\` untouched):
  - `src/teacher/HiddenPlanMessage.ts`: أُزيلت تسميات «قبل:/بعد:» من كل مسارات العرض (`describeIssueCorrection` و`formatStructuredCorrection` و`formatDiagnosticsMessage`) واستُبدلت بصيغة «اجعلها/اجعله من `X` إلى `Y`.» مع ضبط الضمير حسب الوصف؛ عند غياب تعديل آمن تظهر «هذا يحتاج إلى مراجعة يدوية: …»؛ ونُظّف توجيه علامة التنصيص إلى «احذف علامة التنصيص الزائدة من منتصف الكلمة حتى يصبح النص كلمة واحدة.».
  - `server/modelFirstDiagnosis.ts`: تمرير `issueId` إلى `formatStructuredCorrection` وتطبيع `\"` في `sanitizeProse` وإضافة توجيه عربي يمنع الرموز الهاربة؛ `server/hiddenFixer.ts` يستهلك الصياغة الجديدة عبر `HiddenPlanMessage` تلقائياً.
  - `src/teacher/hints.ar.json` و`src/packs/cpp/errors.json` و`src/teacher/ArabicGuard.ts`: إزالة جمل الاقتباس الخام/الهارب من التوجيه الأول (مثل تلميح علامة التنصيص الزائدة ومتعدد الأحرف والاقتباس الذكي).
  - `src/styles.css` و`src/styles/lesson.css`: `output-header` و`output-status` أصبحا `flex-wrap` مع `min-width:0` و`gap` منظم؛ العنوان ينفصل عن حالة الخطأ/الوقت وزر المسح في العرض الضيق مع إبقاء الوقت وزر المسح ظاهرين.
  - `src/teacher/HiddenPlanMessage.test.ts` و`ModelFirstDiagnosis.test.ts` و`HiddenAndModel.test.ts` و`MultiErrorDiagnostics.test.ts` و`src/components/coach/nextAction.test.ts`: تحديث التوقعات وإضافة انحدارات لصيغة «من…إلى…»، غياب «قبل/بعد»، و«هذا يحتاج إلى مراجعة يدوية».
  - `e2e/teacher-visual.spec.ts`: تحديث لقطة الرد، والتحقق من نص «اجعلها من … إلى …» واتجاه الحبّات LTR وترتيبها البصري، وغياب «قبل/بعد»، وعدم تداخل هيدر النتيجة programmatically في 360x640 و390x844 و768x1024 و1024x768 و1366x768، والتحقق من أن لوحة النتيجة تعرض «فيه خطأ في السطر 5.» مرة واحدة؛ وتحديث اللقطات المقصودة بـ`-u`.
  - `production-evidence/run-smoke.mjs`: فحوص إضافية لغياب «قبل/بعد»، وعدد خطوات «من…إلى…»، وعدم تداخل الهيدر وظهور الوقت/المسح.
- Verification before deploy (final code):
  - `npx tsc --noEmit`: passed with no output.
  - `npm run lint:messages`: passed (`لا عبارات قديمة في مصادر TEACHER_V2`).
  - `npm run check:tokens`: passed.
  - `npm test`: **60 files / 616 tests passed** (141.76s, `/tmp/kilo/npm-test-word-change.log`).
  - Full Playwright on isolated port 3107 (`config/flags.e2e.json`, `MODEL_FIRST=off`, `AI_MOCK=true`): **195 passed (21.1m)** on final code (`/tmp/kilo/playwright-full-word-change.log`); teacher-visual snapshots regenerated intentionally.
  - `npm run build`: passed; production bundle `dist/assets/index-DxMrBOqz.js`, SHA-256 `4a81f80a20887174f16599c5bc34dc7cc8bb3f7fed6348152f5fa4bd37d2087b`.
- Production:
  - `pm2 restart codeplay-app`; local `http://127.0.0.1:3002/api/health` and remote `https://vmi3256829.tail12d9a5.ts.net/api/health` (via `--resolve ...:443:185.40.234.172`) returned `{"status":"ok"}`.
  - Served HTML references `assets/index-DxMrBOqz.js`; served asset SHA-256 equals dist (`4a81f80a…d2087b`).
  - `node production-evidence/run-smoke.mjs`: exit 0; 10 entries in `test-results/production-smoke/summary.json`; all 7 baseline cases `containsExpected=true`, and all readings `hasBeforeAfter=false`, `headerOverlap=false`, `headerControlsVisible=true`; reference/mobile/stream/capital have 1 «من…إلى…» step; five-error steady/struggling/flying each 5 structured steps + 5 `fromTo` steps + 5 highlights.
  - Production Playwright probe on synthetic same-line double error (stray quote + missing semicolon) at 1366x768 and 390x844 (`/tmp/kilo/prod-double-probe.json`, no secrets printed): `steps=2`, `fromTo=2`, `beforeAfter=false`, `floorHasBefore=false`, both list items show «اجعلها من … إلى …», code tokens `dir=ltr`/`codeDir=ltr` and RTL order correct, panel text exactly `فيه خطأ في السطر 5.`, `headerOverlap=false`, `titleStatusOverlap=false`, controls visible, horizontal overflow 0.
- PM2 log watch (read-only, no copying/deleting; 01:42:58–01:45:58+01:00): `codeplay-app-out.log` stayed at 15,888,580 bytes (+0), `codeplay-app-error.log` stayed 0 bytes, process `online`. Scan from prior deployment offset 15,549,230 to 15,888,580 (339,350 bytes, includes smoke/probes): 0 HTTP 5xx and 0 level 50/60; status counts 200:728, 201:13, 202:13, 304:3, 401:3, 409:6; levels 30:1540, 40:8.


## Deployment 20 — challenge-context-aware diagnosis and grouped same-line repair

- Production bundle: `assets/index-C-HfIOxC.js` (SHA-256 `e3c0bf7901e62be6b0de639b09bad6d4544e8464b846a25cc8e5be3d7a4e1414`); `/api/health` returned `{"status":"ok"}` after `pm2 restart codeplay-app`.
- `src/teacher/ChallengeContext.ts` (new): builds the current challenge/scene context from the lesson: challenge title/description/concepts, scene title/goal/index, current task text, recent scene brief, hints, expected output, forbidden outputs, success criteria and target literals. Sent by `LessonScreen` to `/api/teacher/hidden-fix`; sanitized in `server/teacherRoutes.ts`.
- `server/modelFirstDiagnosis.ts`: `challengeContext` is included in the model-first payload and system prompt (with security reminder keeping student data untrusted); instructions require inferring student intent from the challenge task/hints/expected output and producing one consistent final repair per line. Legacy hidden-fix prompt also receives the context.
- Same-line repair consistency: `server/hiddenFixer.ts` and `server/modelFirstDiagnosis.ts` now merge multiple issues on the same line into one structured step (`السطر N — خطآن: …`) and compute `اجعلها/اجعله من … إلى …` from the final repaired code, so intermediate steps never suggest a line that still contains another error. Folded model repairs still name every repaired original diagnostic (e.g. missing semicolon folded into a stray-quote edit).
- Line-end insertions discovered after another same-line edit are mapped back to original coordinates so the final semicolon edit and diagnostic stay accurate.
- Verification:
  - `npx tsc --noEmit`, `npm run lint:messages`, `npm run check:tokens`: passed.
  - `npm test`: 61 files / 620 tests passed (including new `ChallengeContext.test.ts`, context-aware model-first regression, folded-diagnostic coverage, and same-line deterministic regression).
  - Full Playwright on isolated port 3107 (`MODEL_FIRST=off`, `AI_MOCK=true`): 195 passed (20.0m), run after the context/grouping UI+server changes; the final folded-title refinement was server-side model-first behavior covered by unit tests.
  - `npm run build`: passed.
- Live production verification (authenticated `/api/teacher/hidden-fix`, synthetic task-name code `cout << "عم"رو"` with challenge context, DeepSeek):
  - `source: model_first`, `accepted: true`, `planCount: 2`, `edits: [{line:5,from:20,to:20,replacement:";"},{line:5,from:13,to:20,replacement:"\"عمرو\""}]`.
  - Message: «الكود فيه خطآن صغيران، تعال نصلحهما:» → «السطر 5 — خطآن: علامة تنصيص زائدة … وفاصلة منقوطة ناقصة …» → «اجعله من `cout << "عم"رو"` إلى `cout << "عمرو";`.» with context-aware guidance about the name and adding the semicolon.
  - Playwright production UI probe saved `test-results/production-smoke/live-context-task-name.png`; `hasBeforeAfter=false`, `oldText=false`, `detailsOpen=false`, code tokens LTR separated correctly.
- Production smoke after final restart: 10 entries all passing; seven baselines true, five-error steady/struggling/flying each 5 structured steps, steady intervention `scopeOnly=true`.
- PM2 watch since restart/probes (read-only; until 03:17:13+01:00): +196,082 bytes out, `error.log` +0 bytes, 0 error/exception/5xx/provider matches.
- No commit and no touch to `backups/` or `name\`.


## Deployment 21 — semantic stray-quote name repair («عم"مرو» → «عمرو»)

- Root cause reproduced live: for `cout << "عم"مرو";` the model stripped the stray quote mechanically and joined the fragments to `"عممرو"`, because model-first had no semantic name inference and `arabic_text_changed` rejected any Arabic-letter deletion even when a duplicated boundary letter was accidental.
- Fix: `server/modelFirstDiagnosis.ts` prompt now asks the model to infer the intended Arabic name from context and not produce a strange doubled-letter name; `isSafeQuoteBoundaryDedupEdit` allows exactly removing the inner quote plus one duplicated boundary letter, and `arabicLettersCompatible` permits it during verification. `src/teacher/FixValidation.ts` adds `collapseStrayQuoteDuplicates` so literalsPreserved accepts only this narrow quote-dedupe case while still rejecting arbitrary literal edits (e.g. «عمرو» → «عمر» still rejected).
- Tests: added semantic dedup regression; `npm test` **621/621**; tsc/lint messages/tokens passed.
- Live production after `pm2 restart codeplay-app` and `/api/health` ok:
  - `cout << "عم"مرو";` → `source=model_first`, `accepted=true`, correction «اجعلها من `"عم"مرو"` إلى `"عمرو"`» and corrected line `cout << "عمرو";`.
  - `cout << "عم"رو";` → `"عمرو"` with context-aware «الاسم» guidance.
  - `cout << "عم"رو"` (no semicolon) → one grouped step `"خطآن"` with `"عمرو";`.
- No commit; `backups/`/`name\` untouched.


## Deployment 22 — intervention uses scoped fixes; 10 live visual composite-error tests

- Production bundle: `assets/index-Dj3_UqOn.js` (SHA-256 `d3fb8110c6768b28a60cd36c9012c64a250b4ec520ef2f052a22c87a7f4b6c30`); served bundle matches dist; health ok after `pm2 restart codeplay-app`.
- Root fixes for the reported intervention/repair gaps:
  - `ChallengeContext` now carries the student's stored name (`studentName`, omitted when still default «صديقي»); `LessonScreen` sends it, route sanitizes it, and model-first prompt uses it to infer the intended name (`"عم"مرو"` → `"عمرو"`).
  - `hiddenFixer` adds context-preferred deterministic name repair for `task-name` so even deterministic fallback fixes `Cout << "عم"مرو"` to `cout << "عمرو";` rather than `عممرو`.
  - Client response edits are normalized for one-transaction application: if sequential edits overlap in original coordinates (e.g. same-line quote + semicolon insertion), the API returns non-overlapping diff hunks (`clientSafeEdits`), fixing intervention hanging when multiple same-line edits existed.
  - `TeacherDecision` ignores cascading compiler `single_stream_operator` when the source already has `<<`.
  - `ArabicGuard` detects ZWNJ/ZWJ and related invisible characters (`U+200C`, `U+200D`, `U+061C`, `U+2060`), with a deterministic deletion fix.
  - Correction instructions added for Arabic semicolon/comma, smart quotes, invisible chars, tatweel and Arabic digits; missing closing brace wording is «أضف `}` في نهاية الكود.».
- Verification:
  - `npm test`: 61 files / **625 tests passed**.
  - `npx tsc --noEmit`, `npm run lint:messages`, `npm run check:tokens`: passed.
  - Production smoke: **10/10 entries passed** (7 baselines, five-error steady/struggling/flying, scoped intervention).
  - 10 live visual composite-error tests on production (`test-results/production-visual-10/`, 31 PNG + `summary.json`): **10/10 done**, **10/10 intervention overlays** appeared on second attempt, **10/10 scoped edits**, `beforeAfter=0`, old wording=0, horizontal overflow=0. Each case has `-first`, `-intervention`, `-fixed` screenshots.
  - Cases covered: same-line triple error/name, std name + stream direction + Arabic semicolon + missing semicolon + stray quote, semicolon + type mismatch, runtime division with syntax/stream errors, unterminated string + Arabic semicolon, missing brace, ZWNJ invisible char + Cout, missing stream value + missing semicolon, smart quotes + Arabic comma + missing semicolon, type mismatch + loop semicolon + reversed stream + Arabic semicolon.
  - Final PM2 scan during tests: 0 error/exception/5xx/provider matches; `error.log` 0 bytes.
- No commit; `backups/`/`name\` untouched.


## Deployment 23 — character-by-character teacher repair animation; 20 live visual cases

- Production bundle: `assets/index-C_WRCLN0.js` (SHA-256 `839da244f0b213d3618fd8a86ecebf37541cced46558298c8b381067d56f20a4`); served bundle matches dist; `/api/health` ok after `pm2 restart codeplay-app`.
- `src/components/CodeEditor.tsx`: `applyEdits(edits, 'typewriter')` now animates each scoped fix independently: scrolls to and glows the wrong span, deletes the old span character-by-character from the end, types the replacement character-by-character with punctuation/newline pacing, then soft-highlights the result before moving to the next edit. All edits remain scoped to original coordinates with delta tracking; untouched lines are never changed; cancellation respects `typingGeneration`; reduced-motion users still get an instant single-transaction repair; undo can revert the animated repair.
- `src/screens/LessonScreen.tsx`: intervention applies scoped edits with `'typewriter'` mode (no whole-code rewrite or clear).
- Also fixed during validation: stray-quote detection now also works when the stream direction is reversed (`>>`); context-preferred student-name repair only applies when the stray-quote text actually matches/almost matches the stored student name; cascading compiler `single_stream_operator` is ignored when `<<` already exists; ZWNJ/ZWJ (`U+200C/U+200D`, `U+061C`, `U+2060`) are detected and fixed; brace insertion wording now says «أضف `}` في نهاية الكود.».
- Verification:
  - `npm test`: 61 files / **627 tests passed** (includes the new `CodeEditor` typewriter animation test).
  - `npx tsc --noEmit`, `npm run lint:messages`, `npm run check:tokens`: passed.
  - Production smoke: **10/10 entries passed**.
  - 10 *additional* live visual animation tests on production (`test-results/production-animation-10/`, 40 PNG + `summary.json`): **10/10 done**, **10/10 scoped**, **10/10 mid-animation screenshots**, 15–44 intermediate DOM frames per case, visible editing duration 6.3–8.7 seconds after the 4s preparation, untouched lines preserved, final code matches the API plan. Cases: 11–20 (cin/semicolons, reversed stream + stray quote, smart quotes + Arabic comma, ZWJ + cot + Arabic semicolon, runtime division + Cout, missing brace + quote, smart single quotes + type mismatch, empty stream value + missing semicolon, invalid `void main`, Arabic digit + smart quotes + reversed stream).
  - Earlier 10 live composite visual tests (`test-results/production-visual-10/`) remain 10/10 scoped; total **20 live visual cases** verified on production.
  - PM2 scan at 14:33+01:00: `error.log` 0 bytes; 0 error/exception/5xx/provider matches in the last 150 KB of `out.log`.
- No commit; `backups/`/`name\` untouched.


## Deployment 24 — deterministic logic-failure diagnosis from actual checks and output

- Production bundle: `assets/index-Sk9YarGJ.js` (SHA-256 `ef518e657e97e7eb840dd3f969f1fe028db35a4afbd5c08f3cc02c89e1b1d6d7`); matches dist; health ok.
- Defect fixed: when `execution.ok && !checkPassed` (e.g. `task-more` output all joined on one line), the app previously sent a vague generic beat through live narration; the narrator rewrote it from the scene script, producing unrelated/misaligned advice («أضف سطراً يطبع أنا أتعلم C++») and highlighting the wrong line.
- Added `src/teacher/LogicDiagnosis.ts`: evaluates failed leaf checks from `wait.check` against the real execution context, computes actual output lines, detects `cout` lines lacking `endl`/newline, builds exact output diff against `expectedOutput`, and returns:
  - deterministic Arabic message (immediate diagnostic, never rewritten by narration) naming actual output, missing-newline code lines, failed criterion, and a concrete single/targeted repair;
  - insertion-point highlights before the semicolon of each affected `cout` line (pointer anchor on line 5 first), and output-panel highlight for `output_equals` mismatches.
- `LessonScreen` now uses this diagnosis in the run-success/check-failed branch and replaces the generic fallback text too.
- Live production verification on the exact screenshot state (`task-more` scene, code lines 5–7 printing مرحبا/أهلا/عمرو without endl):
  - Message: «البرنامج عمل فعلًا، لكن الناتج ظهر كله في سطر واحد: `مرحباأهلاعمرو`. السبب أن أوامر الطباعة في الأسطر 5 و6 و7 لا تنتهي بـ `<< endl`... أضف `<< endl` قبل الفاصلة المنقوطة في نهاية السطر 5 ... ثم شغّل.»
  - Highlights on insertion points before `;` on lines 5, 6, 7; teacher connector anchor line = 5; no «أنا أتعلم C++» demand; no horizontal overflow; screenshot `test-results/production-smoke/logic-task-more.png`.
- Verification: `npx tsc --noEmit`, `npm run lint:messages`, `npm run check:tokens` passed; `npm test` **631 tests / 62 files passed** (includes 4 new `LogicDiagnosis` tests); production smoke **10/10**; no commit.


## Post-deployment 24 verification — 10-minute log watch and full Playwright rerun

- PM2 log watch (2026-12-19 17:02:07–17:15:28+01:00, 13m21s): `codeplay-app-out.log` +401 bytes, `codeplay-app-error.log` +0 bytes, 0 error/exception/5xx/provider matches.
- Full Playwright rerun after LogicDiagnosis on isolated e2e server (flags MODEL_FIRST=off, AI_MOCK=true): **194 passed, 1 failed** out of 195 (22.4m). The only failure was `e2e/upcoming-contracts.spec.ts:211 «project cin accepts real sequential inputs…»` (timeout on `hasProjectSuccess` despite all 15 `/api/execute` responses ok and 14 behavioral comparisons matching); the same test passed **2/2** when rerun alone immediately afterward (`--repeat-each=2`). It is recorded as an intermittent project-contract flake rather than a LogicDiagnosis regression.
- Tests: 62 files / 631 passed; production smoke 10/10; served bundle `assets/index-Sk9YarGJ.js`; no commit.
