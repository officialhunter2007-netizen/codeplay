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
): TextRange | null {
  if (!anchor) return null;
  const lines = code.split('\n');
  const candidates: TextRange[] = [];
  let lineStart = 0;

  lines.forEach((text, index) => {
    let column = text.indexOf(anchor);
    while (column !== -1) {
      candidates.push({ from: lineStart + column, to: lineStart + column + anchor.length });
      column = text.indexOf(anchor, column + Math.max(anchor.length, 1));
    }
    lineStart += text.length + 1;
    if (preferredLine === index + 1 && candidates.length > 0) {
      // Preferred-line candidates are sorted first below.
    }
  });

  if (candidates.length === 0) return null;
  if (preferredLine) {
    const start = lineColumnToOffset(code, preferredLine, 1);
    const lineText = lines[preferredLine - 1];
    if (start !== null && lineText !== undefined) {
      const match = candidates.find((range) => range.from >= start && range.to <= start + lineText.length);
      if (match) return match;
    }
  }
  return candidates[0];
}

export function getEditorTemplate(code: string, values: Record<string, string>): string {
  return code.replace(/\{\{(\w+)\}\}/g, (_, key: string) => values[key] ?? '');
}
