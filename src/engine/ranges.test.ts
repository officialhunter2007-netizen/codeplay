import { describe, expect, it } from 'vitest';
import { codeRangeToOffsets, findAnchorOffsets, lineColumnToOffset } from './ranges';

const code = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "مرحبا" << endl;\n    return 0;\n}\n';

describe('editor range calculations', () => {
  it('converts one-based positions without confusing Arabic text', () => {
    const start = lineColumnToOffset(code, 5, 14);
    expect(start).not.toBeNull();
    expect(code.slice(start!, start! + 5)).toBe('مرحبا');
  });

  it('finds an anchor on the requested line', () => {
    const range = findAnchorOffsets(code, ';', 2);
    expect(range).not.toBeNull();
    expect(code.slice(range!.from, range!.to)).toBe(';');
    const lineTwoStart = lineColumnToOffset(code, 2, 1)!;
    expect(range!.from).toBeGreaterThanOrEqual(lineTwoStart);
  });

  it('prefers the requested line instead of the first global match', () => {
    const range = findAnchorOffsets(code, ';', 5);
    const lineFiveStart = lineColumnToOffset(code, 5, 1)!;
    expect(range!.from).toBeGreaterThan(lineFiveStart);
  });

  it('returns null for invalid positions or missing anchors', () => {
    expect(codeRangeToOffsets(code, { line: 50, from: 1, to: 2 })).toBeNull();
    expect(findAnchorOffsets(code, 'not-present', 5)).toBeNull();
  });

  it('does not fall back to another line when the preferred line lacks the anchor', () => {
    expect(findAnchorOffsets(code, ';', 1)).toBeNull();
    expect(findAnchorOffsets(code, 'using namespace std;', 5)).toBeNull();
    expect(findAnchorOffsets(code, 'return 0;', 7)).toBeNull();
  });

  it('rejects an invalid preferred line instead of choosing an arbitrary global match', () => {
    expect(findAnchorOffsets(code, ';', 0)).toBeNull();
    expect(findAnchorOffsets(code, ';', 99)).toBeNull();
    expect(findAnchorOffsets(code, ';', 1.5)).toBeNull();
    expect(findAnchorOffsets(code, ';', Number.NaN)).toBeNull();
  });

  it('preserves a zero-width insertion range at the requested line ending', () => {
    const lineTwo = code.split('\n')[1];
    const range = codeRangeToOffsets(code, { line: 2, from: lineTwo.length + 1, to: lineTwo.length + 1 });
    const expectedOffset = lineColumnToOffset(code, 2, lineTwo.length + 1);
    expect(range).toEqual({ from: expectedOffset, to: expectedOffset });
    expect(range!.from).toBe(code.indexOf(';') + 1);
  });

  it('supports multi-line ranges', () => {
    const range = codeRangeToOffsets(code, { line: 1, from: 1, endLine: 2, to: 6 });
    expect(range).not.toBeNull();
    expect(code.slice(range!.from, range!.to)).toBe('#include <iostream>\nusing');
  });
});
