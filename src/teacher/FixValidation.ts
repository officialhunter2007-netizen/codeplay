import type { CodeRange } from '../types/scene';
import { codeRangeToOffsets } from '../engine/ranges';
import { literalContents } from './Lexer';
import type { ValidatedFix } from './types';

export interface FixShapeInput {
  code: string;
  range: CodeRange;
  replacement: string;
  errorId?: string;
}

export interface FixShapeResult {
  ok: boolean;
  fixedCode?: string;
  reasons: string[];
}

export function applyCodeFix(code: string, range: CodeRange, replacement: string): string | null {
  const offsets = codeRangeToOffsets(code, range);
  if (!offsets) return null;
  return `${code.slice(0, offsets.from)}${replacement}${code.slice(offsets.to)}`;
}

function stripQuotes(value: string): string {
  return value.replace(/["'«»“”‘’]/g, '');
}

function arabicLetters(value: string): string {
  return Array.from(value).filter((character) => /[\u0600-\u06FF]/.test(character) && /\p{L}/u.test(character)).join('');
}

function isSubsequence(original: string, fixed: string): boolean {
  let index = 0;
  for (const character of fixed) if (character === original[index]) index += 1;
  return index === original.length;
}

export function collapseStrayQuoteDuplicates(value: string): string {
  return value.replace(/(\p{L})["'“”]\1/gu, '$1');
}

export function literalsPreserved(originalCode: string, fixedCode: string): boolean {
  const originalLetters = arabicLetters(originalCode);
  const fixedLetters = arabicLetters(fixedCode);
  if (!isSubsequence(originalLetters, fixedLetters)) {
    const collapsed = collapseStrayQuoteDuplicates(originalCode);
    const collapsedLetters = arabicLetters(collapsed);
    if (collapsed === originalCode || !isSubsequence(collapsedLetters, fixedLetters)) return false;
  }
  if (stripQuotes(originalCode) === stripQuotes(fixedCode)) return true;
  const originals = literalContents(originalCode);
  return originals.length === 0 || originals.every((literal) => fixedCode.includes(literal));
}

/** Shared syntactic guards; compile verification is a separate server step. */
export function validateFixShape(input: FixShapeInput): FixShapeResult {
  const reasons: string[] = [];
  const offsets = codeRangeToOffsets(input.code, input.range);
  if (!offsets) reasons.push('range_out_of_bounds');
  if (input.replacement.length > 500) reasons.push('replacement_too_large');
  if (offsets) {
    const original = input.code.slice(offsets.from, offsets.to);
    if (original === input.replacement) reasons.push('no_change');
    const fixedCode = applyCodeFix(input.code, input.range, input.replacement);
    if (fixedCode === null) reasons.push('range_out_of_bounds');
    else {
      const deletingStandaloneLiteral = input.replacement.trim() === '' && /^\s*["'][^"']*["']\s*;?\s*$/.test(original);
      if (!deletingStandaloneLiteral && !literalsPreserved(input.code, fixedCode)) reasons.push('literal_changed');
      else return { ok: reasons.length === 0, fixedCode, reasons };
    }
  }
  return { ok: false, reasons };
}

export function toValidatedFix(input: FixShapeInput & { source: 'local' | 'model'; instruction: string; certificate: ValidatedFix['certificate'] }): ValidatedFix | null {
  const result = validateFixShape(input);
  if (!result.ok || !result.fixedCode) return null;
  return {
    source: input.source,
    errorId: input.errorId ?? 'unknown',
    range: input.range,
    replacement: input.replacement,
    instruction: input.instruction,
    certificate: input.certificate,
  };
}
