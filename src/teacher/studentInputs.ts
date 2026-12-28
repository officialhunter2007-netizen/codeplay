/** يملأ كلام المعلم بما كتبه الطالب فعلاً في الطرفية، لا بأمثلة مفترضة. */
export function fillStudentInputs(text: string, runs: readonly string[]): string {
  const firstLine = (input = '') => input.split(/\r?\n/)[0].replace(/[`|{}]/g, '').trim().slice(0, 40);
  const last = firstLine(runs[runs.length - 1]);
  const [word = '', ...rest] = last.split(/\s+/);
  return text
    .replaceAll('{{prev}}', firstLine(runs[runs.length - 2]) || 'الاسم الأول')
    .replaceAll('{{last}}', last || 'ما كتبته')
    .replaceAll('{{word}}', word || 'الكلمة الأولى')
    .replaceAll('{{rest}}', rest.join(' ') || 'بقية الاسم');
}
