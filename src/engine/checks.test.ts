import { describe, expect, it } from 'vitest';
import {
  applyCodeReplacements,
  behavioralConditionKey,
  evaluateCheck,
  isCurrentBehavioralRun,
  runMutateAndRunTests,
  type BehavioralRunKey,
  type MutateAndRunCondition, outputMeetsTest } from './checks';
import type { CheckContext, ExecutionResult } from '../types/scene';

const successful: ExecutionResult = {
  ok: true,
  stdout: 'سارة\nأنا أتعلم C++\n* * *\n',
  stderr: '',
  compileOutput: '',
  exitCode: 0,
  timedOut: false,
  durationMs: 300,
};

const context: CheckContext = {
  code: '#include <iostream>\nint main() { cout << "سارة" << endl; return 0; }',
  initialCode: '#include <iostream>\nint main() { cout << "مرحبا" << endl; return 0; }',
  output: successful.stdout,
  result: successful,
};

describe('local challenge checks', () => {
  it('normalizes whitespace for output equality', () => {
    expect(evaluateCheck({ type: 'output_equals', value: ' سارة   أنا أتعلم C++ * * * ' }, context)).toBe(true);
    expect(evaluateCheck({ type: 'output_equals', value: 'مرحبا' }, context)).toBe(false);
  });

  it('checks output fragments and line counts', () => {
    expect(evaluateCheck({ type: 'output_contains_all', values: ['سارة', 'C++'] }, context)).toBe(true);
    expect(evaluateCheck({ type: 'output_lines_at_least', count: 3 }, context)).toBe(true);
    expect(evaluateCheck({ type: 'output_lines_at_least', count: 4 }, context)).toBe(false);
  });

  it('checks code changes and safe regular expressions', () => {
    expect(evaluateCheck({ type: 'code_changed' }, context)).toBe(true);
    expect(evaluateCheck({ type: 'code_matches_regex', pattern: 'cout\\s*<<' }, context)).toBe(true);
    expect(evaluateCheck({ type: 'code_matches_regex', pattern: '[' }, context)).toBe(false);
  });

  it('supports all, any, and not composition', () => {
    expect(evaluateCheck({ type: 'all', conditions: [
      { type: 'ran_without_error' },
      { type: 'not', condition: { type: 'output_equals', value: 'مرحبا' } },
    ] }, context)).toBe(true);
    expect(evaluateCheck({ type: 'any', conditions: [
      { type: 'has_compile_error' },
      { type: 'output_contains', value: 'سارة' },
    ] }, context)).toBe(true);
  });

  it('recognizes compilation errors separately from runtime failures', () => {
    const failed = { ...context, result: { ...successful, ok: false, exitCode: 1, compileOutput: "main.cpp:2: error: expected ';'" } };
    expect(evaluateCheck({ type: 'has_compile_error' }, failed)).toBe(true);
    expect(evaluateCheck({ type: 'ran_without_error' }, failed)).toBe(false);
  });

  it('delegates code_structure checks to the syntax-tree evaluator', () => {
    const code = 'int main(){ for(int i=0; i<2; ++i) { } }';
    expect(evaluateCheck({ type: 'code_structure', rule: 'for' }, { ...context, code })).toBe(true);
    expect(evaluateCheck({ type: 'code_structure', rule: 'while' }, { ...context, code })).toBe(false);
  });
});

describe('mutate_and_run checks', () => {
  const condition: MutateAndRunCondition = {
    type: 'mutate_and_run',
    referenceCode: 'cout << 0;',
    tests: [{ input: '', replacements: [{ from: '0', to: '7' }] }],
  };
  const execution = (stdout: string, ok = true): ExecutionResult => ({
    ...successful,
    ok,
    stdout,
    exitCode: ok ? 0 : 1,
    timedOut: !ok,
  });

  it('applies replacements in order to both programs and compares their changed output', async () => {
    const calls: Array<{ code: string; stdin: string }> = [];
    const ordered: MutateAndRunCondition = {
      type: 'mutate_and_run',
      referenceCode: 'cout << 0;',
      tests: [{
        input: 'same input\n',
        replacements: [{ from: '0', to: '7' }, { from: '7', to: '8' }],
      }],
    };
    const results = await runMutateAndRunTests('cout << 0;', ordered, async (code, stdin) => {
      calls.push({ code, stdin });
      return execution(`${code.includes('8') ? '8' : '0'}  \n`);
    });
    expect(results).toEqual({ customTestResults: [true], referenceOutputs: ['8  \n'] });
    expect(calls).toEqual([
      { code: 'cout << 8;', stdin: 'same input\n' },
      { code: 'cout << 8;', stdin: 'same input\n' },
    ]);
    expect(applyCodeReplacements('a-a', [{ from: 'a', to: 'b' }])).toBe('b-a');
    expect(applyCodeReplacements('case 3 :', [{ from: 'case 3:', to: 'case 4:' }])).toBe('case 4:');
  });

  it('fails closed when from is absent from either student or reference code', async () => {
    let executions = 0;
    const execute = async () => {
      executions += 1;
      return execution('0');
    };
    expect((await runMutateAndRunTests('cout << 1;', condition, execute)).customTestResults).toEqual([false]);
    expect((await runMutateAndRunTests('cout << 0;', {
      ...condition,
      referenceCode: 'cout << 1;',
    }, execute)).customTestResults).toEqual([false]);
    expect(executions).toBe(0);
    expect(applyCodeReplacements('cout << 0;', [{ from: '', to: 'x' }])).toBeNull();
  });

  it('executes hidden tests and lets a hidden mismatch fail the aggregate', async () => {
    const hiddenFailure: MutateAndRunCondition = {
      type: 'mutate_and_run',
      referenceCode: 'cout << 1;',
      tests: [{ input: '', hidden: true }],
    };
    let executions = 0;
    const results = await runMutateAndRunTests('cout << 0;', hiddenFailure, async () => {
      executions += 1;
      return execution(executions === 1 ? '0\n' : '1\n');
    });
    expect(executions).toBe(2);
    expect(results.customTestResults).toEqual([false]);
    expect(evaluateCheck(hiddenFailure, { ...context, ...results })).toBe(false);
  });

  it('rejects matching stdout when the reference execution failed', async () => {
    let call = 0;
    const results = await runMutateAndRunTests('cout << 0;', {
      type: 'mutate_and_run',
      referenceCode: 'cout << 0;',
      tests: [{ input: '' }],
    }, async () => execution('same\n', ++call % 2 === 1));
    expect(results.referenceOutputs).toEqual(['same\n']);
    expect(results.customTestResults).toEqual([false]);
  });

  it('compares full output when the visible stdout was truncated', async () => {
    let call = 0;
    const results = await runMutateAndRunTests('cout << 0;', {
      type: 'mutate_and_run',
      referenceCode: 'cout << 0;',
      tests: [{ input: '' }],
    }, async () => {
      const output = execution('same-visible-\n');
      output.fullStdout = ++call === 1 ? 'STUDENT-HIDDEN' : 'REFERENCE-HIDDEN';
      return output;
    });
    expect(results.customTestResults).toEqual([false]);
    expect(results.referenceOutputs).toEqual(['REFERENCE-HIDDEN']);
  });

  it('does not share one behavioral evidence set across different references', () => {
    const first = {
      type: 'behaves_like' as const,
      referenceCode: 'cout << "A";',
      tests: [{ input: '' }],
    };
    const second = {
      type: 'behaves_like' as const,
      referenceCode: 'cout << "B";',
      tests: [{ input: '' }],
    };
    const evidence = {
      [behavioralConditionKey(first)]: {
        customTestResults: [true],
        referenceOutputs: ['A'],
        primaryRunPassed: true,
      },
    };
    expect(evaluateCheck({ type: 'all', conditions: [first, second] }, {
      ...context,
      behavioralResultsByCondition: evidence,
    })).toBe(false);
  });

  it('evaluates mutate_and_run like behaves_like and requires reference evidence', () => {
    expect(evaluateCheck(condition, {
      ...context,
      customTestResults: [true],
      referenceOutputs: ['7\n'],
    })).toBe(true);
    expect(evaluateCheck(condition, { ...context, customTestResults: [true] })).toBe(false);
    expect(evaluateCheck(condition, {
      ...context,
      result: { ...successful, ok: false },
      customTestResults: [true],
      referenceOutputs: ['7\n'],
    })).toBe(false);
    expect(evaluateCheck({ ...condition, tests: [] }, {
      ...context,
      customTestResults: [],
      referenceOutputs: [],
    })).toBe(false);
  });
});

describe('behavioral result identity', () => {
  const condition: MutateAndRunCondition = {
    type: 'mutate_and_run',
    referenceCode: 'cout << total;',
    tests: [{ input: '2\n', replacements: [{ from: 'total', to: 'count' }] }],
  };
  const identity = {
    code: 'cout << total;',
    generation: 4,
    condition,
    challengeId: 'arrays',
    sceneId: 'project',
  };
  const run: BehavioralRunKey & { customTestResults: boolean[] } = {
    code: identity.code,
    generation: identity.generation,
    conditionKey: behavioralConditionKey(condition),
    challengeId: identity.challengeId,
    sceneId: identity.sceneId,
    customTestResults: [true],
  };

  it('accepts only results from the same code, condition, challenge, scene, and generation', () => {
    expect(isCurrentBehavioralRun(run, identity)).toBe(true);
    expect(isCurrentBehavioralRun(run, { ...identity, code: 'cout << 0;' })).toBe(false);
    expect(isCurrentBehavioralRun(run, { ...identity, condition: { ...condition, referenceCode: 'cout << 1;' } })).toBe(false);
    expect(isCurrentBehavioralRun(run, { ...identity, challengeId: 'chars' })).toBe(false);
    expect(isCurrentBehavioralRun(run, { ...identity, sceneId: 'other' })).toBe(false);
    expect(isCurrentBehavioralRun(run, { ...identity, generation: 5 })).toBe(false);
    expect(isCurrentBehavioralRun(null, identity)).toBe(false);
  });

  it('keys equivalent condition objects independently of property order', () => {
    const reordered = {
      tests: condition.tests,
      referenceCode: condition.referenceCode,
      type: condition.type,
    };
    expect(behavioralConditionKey(reordered)).toBe(run.conditionKey);
  });
});

describe('outputMeetsTest', () => {
  const values = ['9', 'Lina Saleh', 'Kuala Lumpur'];

  it('يقبل أي صياغة تعرض القيم كاملة', () => {
    expect(outputMeetsTest('age?name?city?name: Lina Saleh\ncity Kuala Lumpur\nage:9\n', '', values)).toBe(true);
  });

  it('يرفض قيمة ناقصة أو مبتورة', () => {
    expect(outputMeetsTest('Lina\nKuala Lumpur\n9', '', values)).toBe(false);
    expect(outputMeetsTest('Lina Saleh Kuala Lumpur 19', '', values)).toBe(false);
  });
});
