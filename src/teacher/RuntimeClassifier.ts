import type { ExecutionResult } from '../types/scene';
import type { Diagnostic } from './types';

export interface RuntimeInput {
  awaitingInput?: boolean;
  code?: string;
}

/** Classifies process outcomes, never treating runtime stderr as a compiler error. */
export function classifyRuntime(result: ExecutionResult, options: RuntimeInput = {}): Diagnostic[] {
  if (result.ok) return [];
  const stderr = `${result.stderr}\n${result.compileOutput}`.trim();
  const exit = result.exitCode;
  let id = '';
  let message = '';
  if (result.timedOut) {
    id = options.awaitingInput ? 'runtime_waiting_input' : 'runtime_infinite_loop';
    message = options.awaitingInput ? 'البرنامج ينتظر إدخالاً في خانة الإدخال.' : 'البرنامج لم ينتهِ؛ راجع شرط الحلقة وما يتغير داخلها.';
  } else if (exit === 136 || /floating point exception/i.test(stderr)) {
    id = 'runtime_div_zero';
    message = 'توقف البرنامج أثناء عملية حسابية؛ تحقق من أن المقسوم عليه ليس صفراً.';
  } else if (exit === 137 || /^\s*Killed\b/i.test(stderr) || (exit === 139 && /\breturn\s+(\w+)\s*\([^)]*\)/.test(options.code ?? ''))) {
    id = 'runtime_stack_or_memory';
    message = 'استهلك البرنامج مورداً أكثر من المسموح؛ راجع عمق الاستدعاء أو حجم الذاكرة.';
  } else if (exit === 139 || /segmentation fault|segfault/i.test(stderr)) {
    id = 'runtime_segfault';
    message = 'انهار البرنامج عند الوصول إلى ذاكرة غير صالحة؛ راجع المؤشر أو الفهرس.';
  } else if (/bad_alloc/i.test(stderr)) {
    id = 'runtime_bad_alloc';
    message = 'لم يجد البرنامج ذاكرة كافية لإكمال التخصيص؛ راجع حجم البيانات.';
  } else if (exit === 134) {
    id = 'runtime_error';
    message = 'توقف البرنامج باستثناء غير ملتقط؛ راجع سبب الاستثناء وموضع رميه.';
  } else if (exit === 137 || /^\s*Killed\b/i.test(stderr)) {
    id = 'runtime_stack_or_memory';
    message = 'استهلك البرنامج مورداً أكثر من المسموح؛ راجع عمق الاستدعاء أو حجم الذاكرة.';
  } else if (exit !== null && exit !== 0) {
    id = 'runtime_nonzero_exit';
    message = `انتهى البرنامج بكود خروج ${exit}؛ تحقق من مسار الإنهاء وقيمة return.`;
  } else if (stderr) {
    id = 'runtime_error';
    message = 'توقف البرنامج أثناء التشغيل؛ راجع آخر عملية قبل موضع التوقف.';
  }
  if (!id) return [];
  return [{
    id,
    language: 'cpp',
    origin: 'runtime',
    line: null,
    rawMessage: stderr.slice(0, 240) || undefined,
    confidence: 'high',
    cls: 'runtime',
    params: { message },
  }];
}
