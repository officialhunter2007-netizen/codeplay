import type { CodeRange } from '../types/scene';
import type { StaticFinding } from '../engine/ErrorCoach';

export type LexTokenKind = 'string' | 'char' | 'comment' | 'raw_string';

export interface LexToken {
  kind: LexTokenKind;
  start: number;
  end: number;
  closed: boolean;
  value: string;
  startLine: number;
  startColumn: number;
  endLine: number;
  endColumn: number;
  delimiter?: string;
}

export interface LexPosition { line: number; column: number }

function positions(code: string) {
  const starts = [0];
  for (let index = 0; index < code.length; index += 1) if (code[index] === '\n') starts.push(index + 1);
  return (offset: number): LexPosition => {
    const bounded = Math.max(0, Math.min(code.length, offset));
    let low = 0;
    let high = starts.length - 1;
    while (low <= high) {
      const middle = (low + high) >> 1;
      if (starts[middle] <= bounded) low = middle + 1;
      else high = middle - 1;
    }
    const lineIndex = Math.max(0, high);
    return { line: lineIndex + 1, column: bounded - starts[lineIndex] + 1 };
  };
}

/** A small C++ lexer, not a regex mask. Offsets and columns are UTF-16 based. */
export function lexCpp(code: string): LexToken[] {
  const at = positions(code);
  const tokens: LexToken[] = [];
  let index = 0;
  let state: 'code' | 'string' | 'char' | 'line_comment' | 'block_comment' | 'raw' = 'code';
  let start = 0;
  let quote = '';
  let delimiter = '';

  const emit = (kind: LexTokenKind, end: number, closed: boolean) => {
    const startPosition = at(start);
    const endPosition = at(end);
    tokens.push({
      kind, start, end, closed, value: code.slice(start, end),
      startLine: startPosition.line, startColumn: startPosition.column,
      endLine: endPosition.line, endColumn: endPosition.column,
      ...(delimiter ? { delimiter } : {}),
    });
  };

  while (index < code.length) {
    const character = code[index];
    const next = code[index + 1] ?? '';
    if (state === 'code') {
      if (character === '/' && next === '/') {
        start = index;
        index += 2;
        state = 'line_comment';
        continue;
      }
      if (character === '/' && next === '*') {
        start = index;
        index += 2;
        state = 'block_comment';
        continue;
      }
      if (character === 'R' && next === '"') {
        const opener = /^R"([^\s()\\]{0,16})\(/.exec(code.slice(index, index + 24));
        if (opener) {
          start = index;
          delimiter = `)${opener[1]}"`;
          index += opener[0].length;
          state = 'raw';
          continue;
        }
      }
      if (character === '"' || character === "'") {
        start = index;
        quote = character;
        index += 1;
        state = character === '"' ? 'string' : 'char';
        continue;
      }
      index += 1;
      continue;
    }

    if (state === 'line_comment') {
      if (character === '\n') {
        emit('comment', index, true);
        state = 'code';
      }
      index += 1;
      continue;
    }

    if (state === 'block_comment') {
      if (character === '*' && next === '/') {
        index += 2;
        emit('comment', index, true);
        state = 'code';
        continue;
      }
      index += 1;
      continue;
    }

    if (state === 'raw') {
      if (code.startsWith(delimiter, index)) {
        index += delimiter.length;
        emit('raw_string', index, true);
        delimiter = '';
        state = 'code';
        continue;
      }
      index += 1;
      continue;
    }

    // String and char literals. A backslash-newline is a legal continuation.
    if (character === '\\') {
      index += next === '\n' ? 2 : Math.min(2, code.length - index);
      continue;
    }
    if (character === quote) {
      index += 1;
      emit(state === 'string' ? 'string' : 'char', index, true);
      state = 'code';
      quote = '';
      continue;
    }
    if (character === '\n') {
      emit(state === 'string' ? 'string' : 'char', index, false);
      state = 'code';
      quote = '';
      index += 1;
      continue;
    }
    index += 1;
  }

  if (state !== 'code') {
    emit(state === 'raw' ? 'raw_string' : state === 'string' ? 'string' : state === 'char' ? 'char' : 'comment', code.length, false);
  }
  return tokens;
}

export function maskCppNonCode(code: string, tokens = lexCpp(code)): string {
  const chars = code.split('');
  for (const token of tokens) {
    for (let index = token.start; index < token.end; index += 1) {
      if (chars[index] !== '\n') chars[index] = ' ';
    }
  }
  return chars.join('');
}

export function isCppCodePosition(code: string, line: number, column: number, tokens = lexCpp(code)): boolean {
  const lines = code.split('\n');
  let offset = 0;
  for (let index = 0; index < line - 1; index += 1) offset += (lines[index]?.length ?? 0) + 1;
  offset += Math.max(0, column - 1);
  return !tokens.some((token) => token.closed && offset >= token.start && offset < token.end);
}

function finding(id: string, token: LexToken, message: string, confidence: StaticFinding['confidence'], range?: CodeRange, candidateFix?: StaticFinding['candidateFix'], params?: Record<string, string>): StaticFinding {
  return {
    id,
    line: token.startLine,
    column: token.startColumn,
    message,
    severity: 'warning',
    confidence,
    ...(range ? { range } : {}),
    ...(candidateFix ? { candidateFix } : {}),
    ...(params ? { params } : {}),
  };
}

/** Returns only lexical anomalies; legacy semantic checks remain separate. */
export function lexicalFindings(code: string, tokens = lexCpp(code)): StaticFinding[] {
  const findings: StaticFinding[] = [];
  const lines = code.split('\n');
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (token.kind === 'char' && token.closed) {
      const content = token.value.slice(1, -1).replace(/\\./g, 'x');
      if (content.length > 1) {
        findings.push(finding('multicharacter_literal', token, 'داخل التنصيص المفرد يوجد أكثر من حرف؛ استعمل نصاً مزدوجاً للكلمات.', 'high', {
          line: token.startLine, from: token.startColumn, to: token.endColumn,
        }));
      }
    }
    if (token.kind !== 'string') continue;

    if (!token.closed) {
      const before = lines[token.startLine - 1]?.slice(0, token.startColumn - 1) ?? '';
      const missingOpening = /<<\s*([\p{L}\p{N}_][\p{L}\p{N}_ ]*)$/u.exec(before);
      const intended = missingOpening?.[1]?.trim();
      const statement = (lines[token.startLine - 1] ?? '').replace(/\/\/.*$/, '').trimEnd();
      const insertionColumn = intended
        ? before.length - intended.length + 1
        : statement.endsWith(';') ? statement.length : token.endColumn;
      findings.push(finding('unterminated_string', token, intended
        ? `النص «${intended}» يحتاج علامة تنصيص في بدايته قبل الكلمة.`
        : 'النص الذي بدأ بعلامة تنصيص لم يُغلق قبل نهاية السطر.', 'high', {
        line: token.startLine,
        from: insertionColumn,
        to: insertionColumn,
      }, undefined, intended ? { side: 'opening', token: intended } : { side: 'closing' }));
      continue;
    }

    const next = tokens[index + 1];
    if (next?.kind === 'string') {
      const between = code.slice(token.end, next.start);
      const linePrefix = lines[token.startLine - 1]?.slice(0, token.startColumn - 1) ?? '';
      if (/^\s*$/.test(between)) {
        findings.push(finding('adjacent_string_literals', token, 'يوجد نصان متلاصقان؛ راجع إن كان المقصود نصاً واحداً.', 'medium', {
          line: token.startLine, from: token.startColumn, to: next.endColumn,
        }));
      } else if (token.startLine === next.startLine && /(?:<<|>>)\s*$/.test(linePrefix) && /^[\p{L}\p{N}_]+$/u.test(between.trim()) && !next.closed) {
        const range = { line: token.startLine, from: token.startColumn, to: next.startColumn + 1 };
        findings.push(finding('stray_quote_inside_string', token, 'علامة تنصيص في منتصف الكلمة قسمتها إلى نص واسم غير معرّف.', 'high', range, {
          range,
          replacement: code.slice(token.start, token.end - 1) + between + code.slice(next.start, next.start + 1),
        }, { token: between.trim() }));
      }
    }
  }

  // A semicolon inside a string is not a statement terminator.
  const masked = maskCppNonCode(code, tokens).split('\n');
  for (let index = 0; index < masked.length; index += 1) {
    const continuesLiteral = tokens.some((token) => (token.kind === 'string' || token.kind === 'raw_string')
      && token.startLine === index + 1 && token.endLine > index + 1);
    if (continuesLiteral) continue;
    const line = masked[index].replace(/\/\/.*$/, '').trimEnd();
    if (/\b(?:std::\s*)?cout\b/.test(line) && !line.includes(';') && !/^\s*\/\//.test(line)) {
      const original = lines[index] ?? '';
      if (/;\s*(?:\/\/.*)?$/.test(original.trimEnd())) continue;
      // Only add what the legacy checker cannot safely see (e.g. cout << ";").
      if (/["']/.test(original)) {
        const originalEnd = original.replace(/\/\/.*$/, '').trimEnd().length + 1;
        findings.push({
          id: 'missing_semicolon', line: index + 1, column: originalEnd,
          message: 'أمر cout لا ينتهي بفاصلة منقوطة خارج النص.', severity: 'warning', confidence: 'high',
          range: { line: index + 1, from: originalEnd, to: originalEnd },
        });
      }
    }
  }
  const strayLines = new Set(findings.filter((item) => item.id === 'stray_quote_inside_string').map((item) => item.line));
  return findings.filter((item) => !(item.id === 'unterminated_string' && strayLines.has(item.line)));
}

export function literalContents(code: string, tokens = lexCpp(code)): string[] {
  return tokens.filter((token) => (token.kind === 'string' || token.kind === 'char') && token.value.length >= 2)
    .map((token) => {
      const value = token.value.slice(1, token.closed ? -1 : undefined);
      return token.closed ? value : value.replace(/[;,\s)\]}]+$/u, '');
    })
    .filter((value) => /[\p{L}\p{N}]/u.test(value));
}
