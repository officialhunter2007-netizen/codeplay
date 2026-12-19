import type { CodeRange } from '../types/scene';
import type { StaticFinding } from '../engine/ErrorCoach';
import { lexCpp, maskCppNonCode } from './Lexer';

const invisible = /[\u061C\u200C\u200D\u200E\u200F\u202A-\u202E\u2060\u2066-\u2069\u200B\uFEFF\u00A0]/u;
const digitMap: Record<string, string> = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };

function replacementFor(code: string, index: number, kind: 'semicolon' | 'comma' | 'smart_quote'): string {
  const lineStart = code.lastIndexOf('\n', index - 1) + 1;
  const before = code.slice(lineStart, index);
  const after = code.slice(index + 1, code.indexOf('\n', index) < 0 ? code.length : code.indexOf('\n', index));
  if (kind === 'smart_quote') {
    const hasPair = /[”“]/.test(before) || /[”“]/.test(after);
    return /<<[^;]*$/.test(before) && hasPair ? '"' : '';
  }
  const nextNonSpace = after.trimStart()[0] ?? '';
  if (kind === 'comma' && (nextNonSpace === '' || nextNonSpace === '}' || nextNonSpace === ')' || nextNonSpace === ';')) return ';';
  const identifierBefore = /[\p{L}_][\p{L}\p{N}_]*$/u.test(before);
  const identifierAfter = /^[\p{L}_]/u.test(after);
  return identifierBefore || identifierAfter ? '' : kind === 'comma' ? ',' : ';';
}

function finding(id: string, line: number, column: number, replacement: string, message: string, params: Record<string, string> = {}): StaticFinding {
  const range: CodeRange = { line, from: column, to: column + 1 };
  return {
    id, line, column, message, severity: 'warning', confidence: 'high', range,
    candidateFix: { range, replacement }, params,
  };
}

/** Detects Arabic lookalikes outside literals and invisible characters anywhere. */
export function inspectArabicSource(code: string): StaticFinding[] {
  const findings: StaticFinding[] = [];
  const masked = maskCppNonCode(code);
  let line = 1;
  let column = 1;
  for (let index = 0; index < code.length; index += 1) {
    const character = code[index];
    const isCode = masked[index] === character;
    if (character === '\n') {
      line += 1;
      column = 1;
      continue;
    }
    if (invisible.test(character)) {
      findings.push(finding('invisible_char', line, column, '', 'يوجد حرف غير مرئي في الكود قد دخل بالنسخ واللصق.', { codepoint: `U+${character.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}` }));
    } else if (isCode) {
      if (character === '؛') findings.push(finding('arabic_semicolon', line, column, replacementFor(code, index, 'semicolon'), 'هذه فاصلة منقوطة عربية؛ استخدم الفاصلة الإنجليزية ; في الكود.'));
      else if (character === '،') findings.push(finding('arabic_comma', line, column, replacementFor(code, index, 'comma'), 'هذه فاصلة عربية؛ استخدم الفاصلة الإنجليزية , في الكود.'));
      else if (character === '”' || character === '“') findings.push(finding('smart_quote', line, column, replacementFor(code, index, 'smart_quote'), 'علامة التنصيص منحنية؛ استخدم علامة تنصيص إنجليزية مستقيمة.'));
      else if (character === '‘' || character === '’') findings.push(finding('smart_quote', line, column, replacementFor(code, index, 'smart_quote'), 'علامة التنصيص المفردة منحنية؛ استخدم العلامة الإنجليزية.'));
      else if (character === '«' || character === '»') findings.push(finding('smart_quote', line, column, replacementFor(code, index, 'smart_quote'), 'علامة الاقتباس زخرفية وليست علامة C++ المطلوبة.'));
      else if (digitMap[character]) {
        const before = code[index - 1] ?? '';
        const after = code[index + 1] ?? '';
        const identifierPart = (value: string) => /[\p{L}\p{N}_]/u.test(value);
        // Arabic-Indic digits are valid inside identifiers in this compiler;
        // only flag them as numeric literals/punctuation mistakes, not names.
        if (!identifierPart(before) && !identifierPart(after)) {
          findings.push(finding('arabic_digit', line, column, digitMap[character], `الرقم ${character} عربي؛ اكتب الرقم الإنجليزي ${digitMap[character]} في الكود.`, { right: digitMap[character], wrong: character }));
        }
      }
      else if (character === 'ـ') findings.push(finding('tatweel', line, column, '', 'علامة التطويل غير مطلوبة في صياغة C++.'));
    }
    column += 1;
  }
  return findings;
}

export function collectInvisibleCharacters(code: string): StaticFinding[] {
  return inspectArabicSource(code).filter((finding) => finding.id === 'invisible_char');
}
