import { describe, expect, it } from 'vitest';
import { createLiveSnapshot, diffCode, verifySnapshotAnchor } from './LiveSnapshot';

const cursor = { line: 5, column: 7, from: 72, to: 72, selectedText: '' };

describe('LiveSnapshot', () => {
  it('contains code, numbered context, selection, run, findings and a stable id', () => {
    const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    Cout << "مرحبا" << endl;\n    return 0;\n}\n';
    const snapshot = createLiveSnapshot({ challengeId: 'first-word', sceneId: 'task-name', goal: 'print', code, previousCode: code.replace('Cout', 'cout'), cursor, result: null, idleSec: 4, attempts: 2, now: new Date('2026-12-07T00:00:00Z') });
    expect(snapshot.snapshot_id).toMatch(/^task-name:/);
    expect(snapshot.numbered_code).toContain('  5 |     Cout');
    expect(snapshot.context_code.split('\n').length).toBeLessThanOrEqual(11);
    expect(snapshot.static_findings.some((finding) => finding.id === 'cout_not_declared')).toBe(true);
    expect(Object.keys(snapshot).length).toBeGreaterThanOrEqual(12);
    expect(snapshot.code_diff.some((part) => part.type === 'added')).toBe(true);
  });

  it('builds a deterministic line diff', () => {
    expect(diffCode('a\nb', 'a\nc')).toEqual(expect.arrayContaining([
      { type: 'removed', value: 'b\n' },
      { type: 'added', value: 'c\n' },
    ]));
  });

  it('refuses to apply an anchor to stale code', () => {
    const code = 'cout << "مرحبا";';
    const snapshot = createLiveSnapshot({ challengeId: 'c', sceneId: 's', goal: 'g', code, previousCode: '', cursor, result: null, idleSec: 0, attempts: 0 });
    expect(verifySnapshotAnchor(snapshot, code, 'مرحبا').range).toEqual({ line: 1, from: 10, to: 15 });
    expect(verifySnapshotAnchor(snapshot, `${code}\n`, 'مرحبا')).toEqual({ valid: false, reason: 'stale_snapshot' });
    expect(verifySnapshotAnchor(snapshot, code, 'غير موجود')).toEqual({ valid: false, reason: 'missing_anchor' });
  });

  it('never falls back to another line when the preferred line is wrong', () => {
    const code = 'cout << "مرحبا";\nint main() {}\n';
    const snapshot = createLiveSnapshot({ challengeId: 'c', sceneId: 's', goal: 'g', code, previousCode: '', cursor, result: null, idleSec: 0, attempts: 0 });
    expect(verifySnapshotAnchor(snapshot, code, 'مرحبا', 2)).toEqual({ valid: false, reason: 'missing_anchor' });
    expect(verifySnapshotAnchor(snapshot, code, 'مرحبا', 99)).toEqual({ valid: false, reason: 'missing_anchor' });
  });
});
