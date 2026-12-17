# Blockers / open items

1. **Hidden-fix H1/H3:** live DeepSeek hidden-fix evaluation previously reached 82.7% compile acceptance (<90% gate). Deterministic hidden plan improved count fidelity and elimination, but a new full live 150-case rerun is required after the final model/thinking change.
2. **G8 full suite:** the complete 194-test Playwright suite has not been rerun end-to-end after the latest commits. Targeted affected suites and visual snapshots pass.
3. **Human-only gates:** 50-conversation rubric review, visual screenshot sign-off, and the 30-conversation live-model semantic evaluation require human review. Screenshot files are present under `test-results/production-smoke/`; image input is not supported by the current assistant runtime for visual inspection.
4. **G3b mutation precision/recall:** current 2000-mutant run shows precision improvement but recall drop after cascade filtering/elimination; H3 target (recall ≥90%, precision ≥95%) remains unmet.
