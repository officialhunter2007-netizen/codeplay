import type { WaitSpec } from '../../types/scene';

const actionWords = /شغّل|اضغط|اكتب|اختر|المس|استبدل|عدّل|أصلح|أكمل|جرّب|أجب|احذف|أرسل|تابع|أظهر|شاهد|غيّر|بدّل/;

export function nextActionSentence(waiting?: WaitSpec | null): string {
  switch (waiting?.event) {
    case 'next':
      return 'اضغط «التالي».';
    case 'choice':
      return 'اختر أحد الخيارات.';
    case 'line':
      return 'اكتب رقم السطر وأرسله.';
    case 'bug_hunt':
      return 'المس موضع الخطأ ثم شغّل.';
    case 'prediction':
      return 'اختر توقعاً قبل الكشف.';
    case 'interests':
      return 'اختر اهتماماً أو أكمل بأمثلة محايدة.';
    case 'run':
      return 'أصلحه ثم شغّل.';
    default:
      return '';
  }
}

function hasRequiredAction(message: string, waiting?: WaitSpec | null): boolean {
  switch (waiting?.event) {
    case 'next': return /التالي/.test(message);
    case 'choice': return /اختر/.test(message);
    case 'line': return /رقم السطر|رقم سطر/.test(message);
    case 'bug_hunt': return /المس|حدد.*الخطأ|موضع الخطأ/.test(message);
    case 'prediction': return /توقع/.test(message);
    case 'interests': return /اهتمام/.test(message);
    case 'run': return /شغّل|تشغيل/.test(message);
    default: return actionWords.test(message);
  }
}

function correctionSentence(waiting?: WaitSpec | null): string {
  switch (waiting?.event) {
    case 'next': return 'المطلوب الآن الضغط على «التالي».';
    case 'choice': return 'المطلوب الآن اختيار أحد الخيارات.';
    case 'line': return 'المطلوب الآن كتابة رقم السطر.';
    case 'bug_hunt': return 'المطلوب الآن تحديد موضع الخطأ.';
    case 'prediction': return 'المطلوب الآن اختيار توقع.';
    case 'interests': return 'المطلوب الآن اختيار اهتمام.';
    case 'run': return 'أصلحه ثم شغّل.';
    default: return '';
  }
}

export function withNextAction(text: string, waiting?: WaitSpec | null): string {
  // No event means the engine has not published an action yet. Never invent one.
  if (!text || !waiting) return text;
  const structuredDiagnosis = /(?:^|\n)\s*-?\s*السطر \d+ —/.test(text) || text.includes('💡 تذكر:');
  if (text.includes('```') || structuredDiagnosis) return text;
  const message = normalizeTeacherCommand(text, waiting);
  if (!message) return message;
  if (hasRequiredAction(message, waiting)) return message;
  const sentence = actionWords.test(message) ? correctionSentence(waiting) : nextActionSentence(waiting);
  return sentence ? `${message} ${sentence}` : message;
}

function normalizeTeacherCommand(text: string, waiting?: WaitSpec | null): string {
  if (!text) return text;
  const action = nextActionSentence(waiting);
  if (waiting?.event === 'run') {
    const nextCommand = /اضغط(?:\s+على)?(?:\s+زر)?\s*(?:«\s*)?التالي(?:\s*»)?[^.!?\n؟]*[.!?؟]?/g;
    return text.replace(nextCommand, action).replace(/[ \t]{2,}/g, ' ').trim();
  }
  const runCommand = /(?:اضغط(?:\s+على)?(?:\s+زر)?\s*(?:«\s*)?تشغيل(?:\s*»)?(?:\s+البرنامج|\s+الكود)?|شغّل(?:\s+البرنامج|\s+الكود)?)[^.!?\n؟]*[.!?؟]?/g;
  return text.replace(runCommand, action).replace(/[ \t]{2,}/g, ' ').trim();
}
