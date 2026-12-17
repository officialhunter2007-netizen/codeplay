import { describe, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { FlagsStore } from '../../server/flags';
import { FixVerifier, compileWithBwrap, type CompilerOutput } from '../../server/fixVerifier';

const wrap = (line: string) => `#include <iostream>\nusing namespace std;\n\nint main() {\n    ${line}\n    return 0;\n}`;

describe('feature flags', () => {
  it('defaults off, supports allow lists and hot reload without restart', () => {
    const directory = mkdtempSync(path.join(tmpdir(), 'codeplay-flags-'));
    const file = path.join(directory, 'flags.json');
    writeFileSync(file, JSON.stringify({ TEACHER_V2: 'off' }));
    const store = new FlagsStore(file, 10);
    const startedAt = Date.now();
    expect(store.evaluate('student', startedAt).flags.TEACHER_V2).toBe(false);
    writeFileSync(file, JSON.stringify({ TEACHER_V2: { allow: ['student'] } }));
    expect(store.evaluate('student', startedAt + 20).flags.TEACHER_V2).toBe(true);
    expect(store.evaluate('other', startedAt + 20).flags.TEACHER_V2).toBe(false);
  });

  it('uses deterministic percentage assignment', () => {
    const directory = mkdtempSync(path.join(tmpdir(), 'codeplay-flags-'));
    const file = path.join(directory, 'flags.json');
    writeFileSync(file, JSON.stringify({ TEACHER_V2: { percent: 50 } }));
    const store = new FlagsStore(file);
    expect(store.evaluate('same-session').flags.TEACHER_V2).toBe(store.evaluate('same-session').flags.TEACHER_V2);
  });
});

describe('compile-only fix verification', () => {
  it('rejects a fix that leaves the root in place', async () => {
    const compile = async (): Promise<CompilerOutput> => ({
      ok: false,
      raw: 'error',
      diagnostics: [{ id: 'missing_semicolon', language: 'cpp', origin: 'compiler', line: 5, confidence: 'high', cls: 'stream' }],
    });
    const verifier = new FixVerifier(compile);
    const result = await verifier.verify({ code: wrap('cout << "مرحبا"'), range: { line: 5, from: 20, to: 20 }, replacement: ';', rootErrorId: 'missing_semicolon', rootErrorLine: 5 });
    expect(result.accepted).toBe(false);
  });

  it('accepts a partial fix when an independent error remains', async () => {
    const compile = async (): Promise<CompilerOutput> => ({
      ok: false,
      raw: 'other error',
      diagnostics: [{ id: 'type_mismatch', language: 'cpp', origin: 'compiler', line: 8, confidence: 'high', cls: 'types' }],
    });
    const verifier = new FixVerifier(compile);
    const result = await verifier.verify({ code: wrap('cout << "مرحبا"'), range: { line: 5, from: 20, to: 20 }, replacement: ';', rootErrorId: 'missing_semicolon', rootErrorLine: 5 });
    expect(result.accepted).toBe(true);
    expect(result.progress).toBe('partial');
  });

  it('verifies a real semicolon insertion in bwrap and caches the result', async () => {
    const verifier = new FixVerifier(compileWithBwrap);
    const code = wrap('cout << "مرحبا"');
    const line = code.split('\n')[4];
    const range = { line: 5, from: line.length + 1, to: line.length + 1 };
    const input = { code, range, replacement: ';', rootErrorId: 'missing_semicolon', rootErrorLine: 5 };
    const result = await verifier.verify(input);
    expect(result.accepted).toBe(true);
    expect(result.progress).toBe('complete');
    expect((await verifier.verify(input)).cache).toBe('hit');
  }, 20_000);

  it('bounds a 100-request burst with fail-closed queue rejection', async () => {
    const compile = async (): Promise<CompilerOutput> => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      return { ok: true, raw: '', diagnostics: [] };
    };
    const verifier = new FixVerifier(compile, 2);
    const code = 'int main(){return 0;}';
    const requests = Array.from({ length: 100 }, (_, index) => verifier.verify({
      code, range: { line: 1, from: 20, to: 20 }, replacement: ' '.repeat((index % 4) + 1),
      rootErrorId: 'synthetic', rootErrorLine: 1,
    }));
    const results = await Promise.all(requests);
    const accepted = results.filter((result) => result.accepted).length;
    const queueRejected = results.filter((result) => result.reasons.includes('queue_full')).length;
    expect(accepted + queueRejected).toBe(100);
    expect(accepted).toBeLessThanOrEqual(22);
    expect(queueRejected).toBeGreaterThanOrEqual(78);
  });

  it('finishes 20 concurrent verifications within three seconds and fails closed on compiler errors', async () => {
    const compile = async (): Promise<CompilerOutput> => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      return { ok: true, raw: '', diagnostics: [] };
    };
    const verifier = new FixVerifier(compile, 2);
    const code = 'int main(){return 0;}';
    const started = Date.now();
    const results = await Promise.all(Array.from({ length: 20 }, (_, index) => verifier.verify({
      code, range: { line: 1, from: 20, to: 20 }, replacement: ' '.repeat((index % 4) + 1),
      rootErrorId: 'synthetic', rootErrorLine: 1,
    })));
    expect(Date.now() - started).toBeLessThan(3_000);
    expect(results.every((result) => result.accepted)).toBe(true);
    const failing = new FixVerifier(async () => { throw new Error('compile_timeout'); });
    const failed = await failing.verify({ code, range: { line: 1, from: 20, to: 20 }, replacement: ' ', rootErrorId: 'x', rootErrorLine: 1 });
    expect(failed.accepted).toBe(false);
    expect(failed.reasons).toContain('compile_unavailable');
  });
});
