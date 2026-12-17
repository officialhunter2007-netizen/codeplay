# Decisions

- **Model/provider:** switched active provider/model to TokenRouter `deepseek/deepseek-v4.1-flash-1214`; TokenRouter key is selected automatically when `DEEPSEEK_BASE_URL` contains `tokenrouter.com`. `enable_thinking:false` and `thinking:{type:"disabled"}` are sent by default to avoid hidden reasoning-token consumption and excessive latency.
- **Hidden-plan count:** redundant edits are removed by compiling the plan with each edit omitted in turn; issues are grouped by `error_id + line`; `missing_semicolon`/`expected_*` on a lexical-error line are merged into the lexical root.
- **Message grammar:** the action verb follows the visible batch size: 1 → «أصلحه», 2 → «أصلحهما», 3–20 → «أصلحها». Batch items are selected by priority but displayed in ascending line order. Counts 11–20 use singular accusative «موضعاً».
- **Raw compiler output:** moved out of the primary diagnostic panel into a closed `<details>` titled «تفاصيل تقنية», sanitized and Unicode-decoded.
- **Privilege/rollback:** `/api/flags` remains protected; production flags can be changed without restart via `config/flags.json`; code rollback uses tag `pre-teacher-v2-2026-12-17`.
- **Privacy:** no student source code or message body is collected; `REVIEW_QUEUE.md` uses synthetic golden/mutation cases only.
