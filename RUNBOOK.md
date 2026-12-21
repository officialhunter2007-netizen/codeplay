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

- `config/flags.json` has `MODEL_ONLY: "on"` in production (off in staging/e2e). The client bypasses `SceneEngine` and calls `POST /api/teacher/drive` for start/run/question/hint/help/next; the model returns a message + validated UI actions; there are no fixed scene steps or cards.
- 10-student desktop/mobile audit script: `node production-evidence/ten-students-visual.mjs` (requires production login accounts in `.env`). Evidence is written to `test-results/ten-students/summary.json` and PNG screenshots.
- Mobile layout contract: 4-row coach grid (controls/conversation/actions/ask), peek height `clamp(230px,39dvh,350px)`, expanded `78dvh`, 44px main touch targets, no horizontal overflow, no learning cards.
