# CodePlay Production Runbook

## Production endpoint

- Public HTTPS: `https://vmi3256829.tail12d9a5.ts.net/` via Tailscale Funnel → `http://127.0.0.1:3002`
- Local production listener: `http://127.0.0.1:3002`
- Local health check: `curl -fsS http://127.0.0.1:3002/api/health`
- Process: PM2 `codeplay-app` (fork mode, cwd `/root/codeplay`); logs: `/root/.pm2/logs/codeplay-app-out.log` and `/root/.pm2/logs/codeplay-app-error.log`
- On-host checks of the public hostname may resolve through MagicDNS to `100.70.211.94:443`, where the local Docker nginx listener answers; external Funnel traffic resolves to the Tailscale public ingress and reaches CodePlay. Verify externally or with explicit resolve to a Funnel ingress IP.

## Current full-feature configuration

`config/flags.json` has all teacher-v2 flags set to `"on"`:
`TEACHER_V2`, `ARABIC_GUARD`, `LEXER_V2`, `DIAG_JSON`, `MODEL_EXPLAINER`, `FIX_COMPILE_VERIFY`, `LEVEL_GATE`, `RUNTIME_CLASSIFY`, `PROGRESS_MSG`, `HIDDEN_FIX`, `MODEL_FIRST`.
The flag store reloads the file every 10 seconds, so changing the file does not require a PM2 restart.

## Immediate rollback: disable all new flags without restart

```bash
# Restore the pre-teacher-v2 all-off flags file; FlagsStore reloads within 10 seconds.
cp backups/pre-teacher-v2-2026-12-17/flags.json config/flags.json
```

Verify after at most 10 seconds by logging in normally and calling `/api/flags` from the authenticated browser session; every listed flag must be `false`. Do not make `/api/flags` public.

## Full rollback: redeploy the pre-teacher-v2 tag

The tag `pre-teacher-v2-2026-12-17` points at the last `main` commit before the merge.

```bash
git switch --detach pre-teacher-v2-2026-12-17
npm run build
pm2 restart codeplay-app
for i in 1 2 3 4 5 6 7 8; do sleep 2; curl -fsS http://127.0.0.1:3002/api/health && break; done
```

The pre-deployment copies are also stored at:

- `backups/pre-teacher-v2-2026-12-17/dist`
- `backups/pre-teacher-v2-2026-12-17/flags.json`
- `backups/pre-teacher-v2-2026-12-17/pm2-jlist.json`
- `backups/pre-teacher-v2-2026-12-17/dump.pm2`

Do not touch or delete files under `/root/codeplay/logs` or `feedback.jsonl` / `reviewer-messages.jsonl` during rollback.

## Safe deploy procedure

1. Ensure unit tests, TypeScript, and production build pass on the release commit.
2. Back up `dist`, `config/flags.json`, and PM2 metadata under `backups/pre-teacher-v2-<date>/`.
3. Build with `npm run build`.
4. Run `pm2 restart codeplay-app` and wait for `/api/health` to return `{"status":"ok"}`.
5. Confirm the served `index-*.js` hash matches the fresh build.
6. Run production Playwright smoke cases and save screenshots under `test-results/production-smoke/`.
7. Watch PM2 logs for 10 minutes and append the result to `DEPLOY_LOG.md`.

## AI provider configuration

- Active provider: `AI_PROVIDER=deepseek`.
- Model: `DEEPSEEK_MODEL=deepseek/deepseek-v4.1-flash-1214`.
- Endpoint: `DEEPSEEK_BASE_URL=https://api.tokenrouter.com/v1` (Key is read from `ANTHROPIC_API_KEY` by `server/providerConfig.ts` when the URL contains `tokenrouter.com`; never print keys).
- Thinking is disabled by default (`enable_thinking:false`, `thinking:{type:"disabled"}`). `/api/metrics` reports the active provider/model without exposing secrets.

## Production smoke and log watch

```bash
# Public smoke (7 baseline cases, five-error steady/struggling/flying, second-attempt intervention)
node production-evidence/run-smoke.mjs

# Evidence output
test-results/production-smoke/summary.json
test-results/production-smoke/*.png
```

The smoke uses synthetic code only and resolves the public hostname directly to a Tailscale Funnel ingress because local MagicDNS may reach the local Docker nginx listener. It waits for `الكود فيه…` and `aria-busy="false"` before the second attempt.

Watch production logs for 10 minutes after deployment without copying or deleting log files:

```bash
date -Is
stat -c '%s %n' /root/.pm2/logs/codeplay-app-out.log /root/.pm2/logs/codeplay-app-error.log
# Read only newly appended bytes by offset, or use: pm2 logs codeplay-app --lines 0
```

Check for exceptions, stack traces, 5xx responses, or repeated provider failures; append the result with timestamps to `DEPLOY_LOG.md`.

## Safety contracts

- All new teacher paths are fail-closed: a v2 diagnostic exception returns to `reviewWholeCode` and still emits a non-empty local message.
- No student source code or message text is stored in telemetry.
- `/api/flags` remains protected.
- The daily AI quota remains active.


## Model-only teaching mode (MODEL_ONLY)

- `config/flags.json` has `MODEL_ONLY: "on"` in production (off in staging/e2e). The client bypasses `SceneEngine` and calls `POST /api/teacher/drive` for start/run/question/hint/help/next; the model returns a message + validated UI actions. Other challenges still use that generic model-only path. **Exception:** C++ `first-word` opts into the structured five-step studio described below and supplies its own static task cards.
- 10-student desktop/mobile audit script: `node production-evidence/ten-students-visual.mjs` (requires production login accounts in `.env`). Evidence is written to `test-results/ten-students/summary.json` and PNG screenshots.
- Mobile layout contract: 4-row coach grid (controls/conversation/actions/ask), peek height `clamp(230px,39dvh,350px)`, expanded `78dvh`, 44px main touch targets, no horizontal overflow, no learning cards.

## Five-step first lesson: «أول برنامج لك» (after GitHub restoration)

- Baseline is GitHub `main` at `aba0330`; the first lesson is isolated behind `state.lessonEngine === 'first-word-v2'`. Other challenge ids keep the restored generic path and are not claimed to share this redesign.
- `server/firstWordPrompts.ts` is the single shared style policy plus the fresh run adjudicator and adaptive teacher prompts. `server/firstWordStatic.ts` owns fixed learner copy: calm intro, five explicit task cards, prediction reply, reminders, fallback and closing summary.
- `server/firstWordStudio.ts` is the only ledger/controller. Fixed copy is returned with no model call. A run/hint/question makes one model call; the run turn is a fresh adjudicator with no prior teacher chain-of-thought. It returns `run_kind`, `verdict`, message and allowed visual actions. `nextReady` and `complete_lesson` are derived only from its verdict; server does not grade code/output with regex or g++.
- `observation_allowed` is false only for stage 1 (running the ready program is the task and passes). Stages 2–5 may have one genuine exploratory first run on the starter: model labels it `observation`, ledger does not count an attempt. Any later run or any run when not allowed is recorded as `attempt`. The model still chooses verdict; `passedMoments` makes success sticky.
- Ledger version is `4`, release `five-steps-first-program-2026-12-22`. Older sessions and completed studio sessions are ignored on resume; final completion clears the session and re-opening starts a fresh attempt. Client timeout is 75s for possible model retry. Provider still allows only five calls/minute per account; upgrade quota before classroom concurrency.
- First-word metadata is «أول برنامج لك», ٨–١٠ دقائق. Marketing copy on home was toned down to «تعلّم البرمجة. خطوة بخطوة.» No game/workshop framing in the first lesson.
- Verification: see Deployment 51 in `DEPLOY_LOG.md`. For live checks run `npx tsx scripts/eval-first-word-studio.ts --trials 1 [--only case1,case2]` on the VPS (it self-throttles to four calls/minute). Screenshot evidence from the computer-use learner run is in workspace `codeplay-five-step-evidence/`.

## Active teacher model: Claude Sonnet 5.6 via TokenRouter (Deployment 52)

**Current — restored in Deployment 61:** active consumers, `requestTeacherModel` default, and the opt-in agent adapter use `modelProfiles.teacher` (`anthropic/claude-sonnet-5.6` through TokenRouter `/v1/messages`, `output_config.effort=low`). DeepSeek remains configured as fallback. The Deployment 54 paragraph below records the earlier temporary return to DeepSeek and is superseded.

**Rolled back in Deployment 54:** the active call sites and `requestTeacherModel` default now use `modelProfiles.deepseek` (`deepseek/deepseek-v4.1-flash-1214`, OpenAI-compatible `/v1/chat/completions`). The Claude profile below remains configured, tested and dormant for quick rollback; do not describe Claude as active unless the references are switched back. DeepSeek is again the production teacher.

- `modelProfiles.teacher` is the active profile. Default/`TEACHER_MODEL=anthropic/claude-sonnet-5.6`; `provider:'anthropic'` means the native Messages-compatible transport, whose production base URL is `ANTHROPIC_BASE_URL=https://api.tokenrouter.com/v1/messages`, with the TokenRouter key in `ANTHROPIC_API_KEY`. Never print those values from `.env`; inspect presence/model only.
- The active profile uses Claude 5.6 adaptive thinking with `output_config: { effort: 'low' }`, max output 1800 (studio uses 1200), and a 60-second provider timeout under the 75-second browser timeout. Do not add `temperature` or `thinking:{type:'disabled'}` for this model: TokenRouter/Claude 5.6 rejects both (verified live). The native branch omits temperature and sends output_config; response parser takes only `type:'text'` blocks and ignores thinking blocks.
- Active consumers: `requestTeacherModel` default, the five-step studio examiner/teacher, generic model-only `driveModelTeacher`, model explainer and model-first diagnosis fallback all use `modelProfiles.teacher`. `modelProfiles.deepseek`, `haiku`, `sonnet` remain for comparison/rollback and model-eval tooling only. Legacy direct `/api/director` and narration endpoints still use their old provider-specific configuration and are not part of MODEL_ONLY production teaching.
- To roll back the active model, change `TEACHER_MODEL` and restart PM2 (or switch consumers back to a legacy profile); do not revert unrelated lesson fixes. To calibrate a new model, run the real-provider studio evaluation first and review messages, not only verdict booleans. The account/provider rate limits apply independently of the old DeepSeek quota.

## Guided opening v5: action first, then explanation

- Ledger version `5`, release `guided-opening-2026-12-22`. New fields: `beat` (`welcome → editor → run → result → anatomy → map → lesson`). `next` advances beats before status checks; any `run` during the opening is judged; `next` at map starts step 2 with full editable code. Old v4 sessions are ignored.
- `server/firstWordStatic.ts` has concise beat copy, six labels (`أرني`, `التالي`, `كيف حدث ذلك؟`, `دوري الآن`), new cards, honest closing. No 190-word introduction. Frame explanation appears only if asked (`question` with include/namespace/main/return or الأسطر/الإطار); it opens map.
- `server/firstWordPrompts.ts` is the full shared+examiner+teacher prompt set from `consultations/claude-onboarding-redesign-round3.md`. Payload: `help_level`, `introduced_concepts`, `examples` once. `server/firstWordStudio.ts` enforces evidence consistency (pass impossible when execution failed), guarantees compile-error `annotate_output` from model evidence, records attempts only after observations, derives next/completion from verdict. Prompt proposals are design ideas; actual UI facts remain from CodePlay code.
- UI: CodeMirror `set_code_view` is implemented in `CodeEditor.tsx` with a StateField and line decorations. **Deployment 57 supersedes the earlier folding approach:** every line stays visible with its real number. `focus` dims non-task lines (opacity 0.56), locks them read-only, and gives the task line a subtle primary-tinted background. `full,focusLines:[5]` also keeps the frame dim; `full` with no focus clears dimming in step2. No text is hidden or replaced, and the full program is sent to the runner. It is not a capability suggested by Claude; we implemented and verified it against CodeMirror. Studio rehydrates view from saved beat. `nextLabel` flows server→client→TeacherLayer→CoachActions. All code symbols in teacher text are isolated LTR chips (`TeacherText` handles backticks and guillemet-wrapped ASCII code). `MENTOR_POLICY` adds warm, patient mentor presence to both examiner and teacher system prompts without changing evidence or verdict rules.
- Slow replies: `TeacherLayer` starts an 8-second timer while `chatBusy`; `CoachConversation` shows a calm generic notice saying the service is temporarily busy. It does not change the button or claim success. Provider quota itself remains an operational limit (observed waits up to ~58s in live evaluation). Real CUA confirmed opening, editor spotlight, Run-only beat, result label, anatomy chips, dimmed full map, student stage2, later stages. Evaluation script now covers guided version: `npx tsx scripts/eval-first-word-studio.ts --trials 1`.

### Deployment 59 — clear programming goals, flexible feedback (supersedes 58's strict acceptance)

- `FIRST_WORD_PUZZLES.defaultGreeting` remains `cout << "Hello";`. Lesson-provided code and literals are English; UI and explanation Arabic. Student-authored free text is not restricted: `hi`, `Welcome`, another spelling, or an Arabic greeting are all valid in step 2. Never comment on case/spelling/language if the programming goal (change the literal so a new non-empty output appears) is met.
- Moment 2 success is based on the goal: ok execution, visible non-empty stdout different from `Hello`. It is **not** exact `Hi`; both previous negative cases became acceptance cases. Moment 5 success is three non-empty result lines at least, content/language/case/style free, accepting `endl`, `\n`, or any correct C++ approach. Reminders and examiner examples updated to avoid “exactly Hi” or fixed English words. `MENTOR_POLICY` was corrected: concrete about programming action/location/outcome, never stringent on irrelevant language correctness.
- Teacher remains the judge; no regex grading. The server-owned criteria are what instruct/model-switch for whether a greeting variation counts. Harness cases now check lowercase hi, Welcome, Arabic greeting and freely chosen English lines; only empty/unmodified result or fewer than three lines fail. Verification in `DEPLOY_LOG.md` Deployment 59.

### Deployment 60 — autonomous-agent foundation (not yet the active lesson)

- `server/agentRuntime.ts` owns the first server-authoritative evidence seed: opaque session + browser scoping, monotonic code snapshot versions, server-side Piston execution, hashed evidence, deterministic flexible goals and append-only in-memory ledger. `server/index.ts` registers it only when `CODEPLAY_AGENT_PILOT=true`; do not confuse this opt-in headless pilot with switching the learner experience. v5 and `/api/teacher/drive` remain the active path and rollback.
- Operational boundary: process memory is erased on restart; `x-codeplay-session` telemetry scoping is not real auth; only two goals; no model loop/client bridge/storage/streaming yet. Continue with capability registry + bounded loop and truthful client bridge before enabling for students. See Deployment 60 in `DEPLOY_LOG.md`.
- Tool-loop core now exists in `server/agentLoop.ts` with six MVP tools, explicit permissions/consent, structured errors, idempotent call ids, max three steps, pending client results, and engine-owned `request_completion`. Tests `AgentLoop.test.ts` + `AgentRuntime.test.ts`: **19/19**. It is not yet wired to a model adapter or React bridge; enabling the pilot endpoint still only exposes evidence session routes. v5 remains active.
