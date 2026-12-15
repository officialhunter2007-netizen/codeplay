import type { CodeRange } from '../types/scene';

export interface TextRange {
  from: number;
  to: number;
}

/** Converts one-based line/column positions to CodeMirror-compatible offsets. */
export function lineColumnToOffset(code: string, line: number, column: number): number | null {
  if (line < 1 || column < 1) return null;
  const lines = code.split('\n');
  const text = lines[line - 1];
  if (text === undefined || column > text.length + 1) return null;
  let offset = 0;
  for (let index = 0; index < line - 1; index += 1) offset += lines[index].length + 1;
  return offset + column - 1;
}

export function codeRangeToOffsets(code: string, range: CodeRange): TextRange | null {
  const from = lineColumnToOffset(code, range.line, range.from);
  const to = lineColumnToOffset(code, range.endLine ?? range.line, range.to);
  if (from === null || to === null) return null;
  return { from: Math.min(from, to), to: Math.max(from, to) };
}

export function findAnchorOffsets(
  code: string,
  anchor: string,
  preferredLine?: number,
  occurrence = 1,
): TextRange | null {
  if (!anchor || !Number.isInteger(occurrence) || occurrence < 1) return null;
  const findColumn = (text: string): number => {
    let column = -1;
    for (let current = 0; current < occurrence; current += 1) {
      column = text.indexOf(anchor, column + 1);
      if (column === -1) return -1;
    }
    return column;
  };
  const lines = code.split('\n');
  if (preferredLine !== undefined) {
    if (!Number.isInteger(preferredLine) || preferredLine < 1 || preferredLine > lines.length) return null;
    const column = findColumn(lines[preferredLine - 1]);
    if (column === -1) return null;
    const lineStart = lineColumnToOffset(code, preferredLine, 1);
    if (lineStart === null) return null;
    return { from: lineStart + column, to: lineStart + column + anchor.length };
  }

  let lineStart = 0;
  let remaining = occurrence;
  for (const text of lines) {
    let column = -1;
    while (remaining > 0) {
      column = text.indexOf(anchor, column + 1);
      if (column === -1) break;
      remaining -= 1;
      if (remaining === 0) return { from: lineStart + column, to: lineStart + column + anchor.length };
    }
    lineStart += text.length + 1;
  }
  return null;
}

export function getEditorTemplate(code: string, values: Record<string, string>): string {
  return code.replace(/\{\{(\w+)\}\}/g, (_, key: string) => values[key] ?? '');
}
