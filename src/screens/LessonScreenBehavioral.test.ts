import { describe, expect, it, vi } from 'vitest';
import { runBehavioralCheck } from './LessonScreen';

const code = 'reference program';

describe('runBehavioralCheck primary run evidence', () => {
  it('accepts an interactive first run when the reference support contains multiple runs', async () => {
    const condition = {
      type: 'mutate_and_run' as const,
      referenceCode: code,
      tests: [{
        input: '1\n',
        runs: [{ input: '1\n' }, { input: '2\n' }],
      }],
    };
    const execute = vi.fn(async (_code: string, _stdin: string, _signal: AbortSignal | undefined, options?: {
      testSupport?: { runs?: unknown[] };
    }) => ({
      ok: true,
      stdout: options?.testSupport?.runs ? 'first\nsecond\n' : 'first\n',
      stderr: '',
      compileOutput: '',
      timedOut: false,
      exitCode: 0,
      durationMs: 1,
    }));
    const result = await runBehavioralCheck(code, condition, {
      snapshot: {
        code,
        generation: 1,
        sceneId: 'files-project',
        stdin: '1\n',
        condition: 'condition',
        wait: { event: 'run', check: condition },
        testSupport: { runs: [{ input: '1\n' }, { input: '2\n' }] },
      },
      primaryResult: { ok: true, stdout: 'first\n', stderr: '', compileOutput: '', timedOut: false, exitCode: 0, durationMs: 1 },
      isCurrent: () => true,
      execute,
      executionOptions: {},
    });

    expect(result?.primaryRunPassed).toBe(true);
    expect(result?.customTestResults).toEqual([true]);
  });
});
