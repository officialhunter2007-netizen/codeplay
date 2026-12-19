# Decisions

- **Model/provider:** switched active provider/model to TokenRouter `deepseek/deepseek-v4.1-flash-1214`; TokenRouter key is selected automatically when `DEEPSEEK_BASE_URL` contains `tokenrouter.com`. `enable_thinking:false` and `thinking:{type:"disabled"}` are sent by default to avoid hidden reasoning-token consumption and excessive latency.
- **Hidden-plan count:** redundant edits are removed by compiling the plan with each edit omitted in turn; issues are grouped by `error_id + line`; `missing_semicolon`/`expected_*` on a lexical-error line are merged into the lexical root.
- **Message grammar:** the action verb follows the visible batch size: 1 → «أصلحه», 2 → «أصلحهما», 3–20 → «أصلحها». Batch items are selected by priority but displayed in ascending line order. Counts 11–20 use singular accusative «موضعاً».
- **Raw compiler output:** moved out of the primary diagnostic panel into a closed `<details>` titled «تفاصيل تقنية», sanitized and Unicode-decoded.
- **Privilege/rollback:** `/api/flags` remains protected; production flags can be changed without restart via `config/flags.json`; code rollback uses tag `pre-teacher-v2-2026-12-17`.
- **Privacy:** no student source code or message body is collected; `REVIEW_QUEUE.md` uses synthetic golden/mutation cases only.

- **First-pass full diagnosis:** the first failure response lists all detected errors, provides the corrected code and a short tip; the old one/two-position batch policy is retired. `formatFullDiagnosisMessage` builds this response.
- **Second-failure intervention:** after a second failed attempt, the teacher offers `[data-teacher-intervention="consent"]` with «هل تسمح لي أن أتدخل؟» and the full corrected code; the first pass never forces the intervention.
- **Smoke timing:** production smoke waits for the full teacher message (`الكود فيه…`) and `aria-busy="false"` before attempting the second run; screenshots and `summary.json` live under `test-results/production-smoke/`.

- **Menu stacking:** `--z-coach-menu: 140` sits above `--z-topbar: 130`, because the menu is portalled to `document.body` near the top edge and its first items were intercepted by the lesson topbar.
- **Interactive input race:** `LessonScreen` tracks pending `submitInteractiveValue` promises and awaits them before building behavioral evidence, so the final `cin` token is included even when the SSE completion arrives before the input POST resolves.
