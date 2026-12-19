import { inspectCode as inspectLegacyCode, type StaticFinding } from '../engine/ErrorCoach';
import { inspectArabicSource } from './ArabicGuard';
import { isCppCodePosition, lexicalFindings, lexCpp, maskCppNonCode } from './Lexer';

export interface StaticAnalysisOptions {
  lexerV2?: boolean;
  arabicGuard?: boolean;
}

function hasEmptyLoopBody(line: string): boolean {
  const match = /\b(?:for|while)\s*\(/.exec(line);
  if (!match) return false;
  let depth = 0;
  const start = match.index + match[0].length - 1;
  for (let index = start; index < line.length; index += 1) {
    if (line[index] === '(') depth += 1;
    else if (line[index] === ')') {
      depth -= 1;
      if (depth === 0) return line.slice(index + 1).trimStart().startsWith(';');
    }
  }
  return false;
}

function semanticFindings(code: string): StaticFinding[] {
  const masked = maskCppNonCode(code);
  const findings: StaticFinding[] = [];
  const outputStreams = [...masked.matchAll(/\b(?:ofstream|ostream|ostringstream)\s+([A-Za-z_]\w*)/g)].map((match) => match[1]);
  const inputStreams = [...masked.matchAll(/\b(?:ifstream|istream|istringstream)\s+([A-Za-z_]\w*)/g)].map((match) => match[1]);
  const lines = masked.split('\n');
  lines.forEach((line, index) => {
    if (/\b(?:if|while)\s*\([^)]*\b[A-Za-z_]\w*\s*=\s*[^=]/.test(line)) {
      findings.push({ id: 'assignment_in_condition', line: index + 1, column: Math.max(1, line.search(/\b(?:if|while)\b/) + 1), message: 'داخل الشرط توجد إسناداً (=) لا مقارنة (==).', severity: 'warning', confidence: 'high' });
    }
    if (hasEmptyLoopBody(line)) {
      findings.push({ id: 'loop_empty_body', line: index + 1, column: Math.max(1, line.search(/\b(?:for|while)\b/) + 1), message: 'الحلقة تنتهي بفاصلة منقوطة فجسمها فارغ.', severity: 'warning', confidence: 'high' });
    }
    const coutDirection = /\b(?:std::\s*)?cout\s*>>/.exec(line);
    if (coutDirection) {
      const arrow = line.indexOf('>>', coutDirection.index);
      findings.push({ id: 'wrong_stream_direction', line: index + 1, column: arrow + 1, message: 'cout تستخدم >> بدلاً من <<.', severity: 'warning', confidence: 'high', range: { line: index + 1, from: arrow + 1, to: arrow + 3 }, params: { wrong: '>>', right: '<<' } });
    }
    for (const stream of outputStreams) {
      const direction = new RegExp(`\\b${stream}\\s*>>`).exec(line);
      if (!direction) continue;
      const arrow = line.indexOf('>>', direction.index);
      findings.push({ id: 'wrong_stream_direction', line: index + 1, column: arrow + 1, message: 'مجرى الإخراج يستخدم >> بدلاً من <<.', severity: 'warning', confidence: 'high', range: { line: index + 1, from: arrow + 1, to: arrow + 3 }, params: { wrong: '>>', right: '<<' } });
    }
    const cinDirection = /\b(?:std::\s*)?cin\s*<</.exec(line);
    if (cinDirection) {
      const arrow = line.indexOf('<<', cinDirection.index);
      findings.push({ id: 'wrong_stream_direction', line: index + 1, column: arrow + 1, message: 'cin تستخدم << بدلاً من >>.', severity: 'warning', confidence: 'high', range: { line: index + 1, from: arrow + 1, to: arrow + 3 }, params: { wrong: '<<', right: '>>' } });
    }
    for (const stream of inputStreams) {
      const direction = new RegExp(`\\b${stream}\\s*<<`).exec(line);
      if (!direction) continue;
      const arrow = line.indexOf('<<', direction.index);
      findings.push({ id: 'wrong_stream_direction', line: index + 1, column: arrow + 1, message: 'مجرى الإدخال يستخدم << بدلاً من >>.', severity: 'warning', confidence: 'high', range: { line: index + 1, from: arrow + 1, to: arrow + 3 }, params: { wrong: '<<', right: '>>' } });
    }
    for (const match of line.matchAll(/[@#$]/g)) {
      const at = match.index ?? 0;
      if (match[0] === '#' && line.slice(0, at).trim() === '') continue;
      findings.push({
        id: 'stray_character',
        line: index + 1,
        column: at + 1,
        message: 'رمز غير صالح في الكود.',
        severity: 'warning',
        confidence: 'high',
        range: { line: index + 1, from: at + 1, to: at + 2 },
      });
    }
  });
  const functionPattern = /\b(?:int|double|float|long|bool|char|string)\s+(\w+)\s*\([^;]*\)\s*\{([\s\S]*?)\}/g;
  for (const match of masked.matchAll(functionPattern)) {
    const name = match[1];
    const body = match[2];
    if (name === 'main') continue;
    const returns = body.match(/\breturn\b/g)?.length ?? 0;
    if (returns === 0 || (returns === 1 && /\bif\s*\(/.test(body) && !/\belse\b/.test(body))) {
      const endOffset = (match.index ?? 0) + match[0].length - 1;
      const line = masked.slice(0, endOffset).split('\n').length;
      findings.push({ id: 'missing_return', line, column: 1, message: `الدالة ${name} قد تنهي مساراً دون return.`, severity: 'warning', confidence: 'high' });
    }
  }
  return findings;
}

function unique(findings: StaticFinding[]): StaticFinding[] {
  const seen = new Set<string>();
  return findings.filter((finding) => {
    const key = `${finding.id}:${finding.line}:${finding.range?.from ?? finding.column}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** v2 is additive: the legacy function remains unchanged for TEACHER_V2=off. */
export function inspectCodeV2(code: string, options: StaticAnalysisOptions = {}): StaticFinding[] {
  const tokens = lexCpp(code);
  const masked = maskCppNonCode(code, tokens);
  const legacy = inspectLegacyCode(code).filter((finding) => {
    if (finding.id === 'missing_main' && /\bmain\b/.test(masked)) return false;
    if (finding.id !== 'unterminated_string') return true;
    return isCppCodePosition(code, finding.line, finding.column, tokens);
  });
  const lexical = options.lexerV2 === false ? [] : lexicalFindings(code, tokens);
  const arabic = options.arabicGuard === false ? [] : inspectArabicSource(code);
  const semantic = semanticFindings(code);
  const combined = unique([...arabic, ...lexical, ...legacy, ...semantic]);
  const deduped = combined.filter((finding) => !(
    finding.id === 'unterminated_string'
    && !finding.range
    && combined.some((other) => other !== finding && other.id === 'unterminated_string'
      && other.line === finding.line && Boolean(other.range))
  ));
  return deduped.sort((left, right) =>
    left.line - right.line || left.column - right.column || left.id.localeCompare(right.id));
}
