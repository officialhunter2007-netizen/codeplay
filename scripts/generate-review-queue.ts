import fs from 'node:fs';
import { executeSandbox } from '../server/interactiveRunner';
import { buildHiddenPlan } from '../server/hiddenFixer';
import { decideTeacher } from '../src/teacher/TeacherDecision';
import { formatHiddenPlanMessage } from '../src/teacher/HiddenPlanMessage';
import { createTeachingPlan } from '../src/teacher/TeachingPlan';
import type { ExecutionResult } from '../src/types/scene';
import type { TeachingIssue } from '../src/teacher/types';

interface GoldenCase { id: string; group: string; code: string; expected_root: { id: string; line: number | null } | null; expected_stdout?: string }
const cases = fs.readFileSync('golden/cases.jsonl', 'utf8').trim().split('\n').map((line) => JSON.parse(line) as GoldenCase);
const levels = ['struggling', 'steady', 'flying'] as const;

function resultOf(sandbox: Awaited<ReturnType<typeof executeSandbox>>): ExecutionResult {
  const run = sandbox.runs[0];
  return {
    ok: sandbox.status !== 'compile_error' && Boolean(run && run.exitCode === 0), stdout: run?.stdout ?? '', stderr: run?.stderr ?? sandbox.compileStderr ?? '',
    compileOutput: [sandbox.compileStdout, sandbox.compileStderr, sandbox.compileError].filter(Boolean).join('\n'),
    exitCode: sandbox.status === 'compile_error' ? 1 : run?.exitCode ?? 1, timedOut: sandbox.status === 'timeout' || Boolean(run?.timedOut), durationMs: 0,
  };
}

const single = cases.filter((item) => ['common', 'arabic', 'advanced'].includes(item.group) && item.expected_root !== null).slice(0, 25);
const multiGolden = cases.filter((item) => item.group === 'multi').slice(0, 15);
const fiveError = `#include <iostream>\nusing namespace std;\n\nint main() {\n    Cout << "مرحبا";\n    cot << "أهلا";\n    cout >> "عمرو";\n    cout << "سلام"\n    cout << "عم"رو";\n    return 0;\n}\n`;
const multiExtra = Array.from({ length: 10 }, (_, position) => ({ id: `five_error_${String(position + 1).padStart(2, '0')}`, group: 'five-error', code: fiveError, expected_root: { id: 'stray_quote_inside_string', line: 9 }, expected_stdout: undefined }));
const multi = [...multiGolden, ...multiExtra];

const lines: string[] = [];
lines.push('# Review queue — 50 teacher conversations (synthetic, no student data)');
lines.push('');
lines.push('Status: **PENDING HUMAN REVIEW**. Generated deterministically from `golden/cases.jsonl` and the current teacher-v2/local rules. Review root, level, language, and pedagogical tone.');
lines.push('');
lines.push('Checklist for each conversation: root correct, one/two-batch size matches student state, Arabic wording is natural, no solution before level 3, no forbidden phrases, progress message reflects the fixed item.');
lines.push('');

let index = 0;
for (const item of single) {
  const level = levels[index % levels.length];
  const sandbox = await executeSandbox({ code: item.code, language: 'cpp', timeoutMs: 1000, maxFiles: 1 });
  const result = resultOf(sandbox);
  const checkPassed = item.expected_stdout !== undefined ? result.stdout.trim() === item.expected_stdout.trim() : result.ok ? false : undefined;
  const first = decideTeacher({ code: item.code, result, checkPassed, expectedOutput: item.expected_stdout, positionStreak: 1, conceptStreak: 1, helpClicks: 0, studentLevel: level });
  const second = decideTeacher({ code: item.code, result, checkPassed, expectedOutput: item.expected_stdout, positionStreak: 2, conceptStreak: 2, helpClicks: 1, studentLevel: level });
  const third = decideTeacher({ code: item.code, result, checkPassed, expectedOutput: item.expected_stdout, positionStreak: 3, conceptStreak: 3, helpClicks: 2, studentLevel: level });
  index += 1;
  lines.push(`## ${index}. ${item.id} — single error — ${level}`);
  lines.push('');
  lines.push('```cpp');
  lines.push(item.code.trimEnd());
  lines.push('```');
  lines.push('');
  lines.push(`- **Turn 1 — الطالب:** شغّل الكود.`);
  lines.push(`  - **المعلم (level ${first.level}, ${first.source}, root=${first.root?.id ?? 'none'}):** ${first.message}`);
  lines.push(`- **Turn 2 — الطالب:** لا أفهم.`);
  lines.push(`  - **المعلم (level ${second.level}, ${second.source}):** ${second.message}`);
  lines.push(`- **Turn 3 — الطالب:** ماذا أفعل الآن؟`);
  lines.push(`  - **المعلم (level ${third.level}, ${third.source}):** ${third.message}`);
  lines.push('- **Turn 4 — الطالب:** أصلحت الموضع ثم شغّلت. النتيجة: نجح البرنامج.');
  lines.push('  - **المعلم:** «أصلحت الخطأ بنفسك. شغّل مرة أخرى إن أردت التأكد، أو انتقل للخطوة التالية.»');
  lines.push('');
}

for (const item of multi) {
  const level = levels[index % levels.length];
  const sandbox = await executeSandbox({ code: item.code, language: 'cpp', timeoutMs: 1000, maxFiles: 1 });
  const result = resultOf(sandbox);
  const response = await buildHiddenPlan({ code: item.code, result, studentLevel: level });
  let firstMessage = '';
  let secondMessage = '';
  let issues: TeachingIssue[] = [];
  if (response.accepted && response.plan?.issues.length) {
    issues = response.plan.issues;
    firstMessage = formatHiddenPlanMessage(response.plan);
    const remaining = issues.slice(1);
    const nextPlan = createTeachingPlan(remaining, level, 2);
    secondMessage = formatHiddenPlanMessage(nextPlan, issues);
  } else {
    const fallback = decideTeacher({ code: item.code, result, positionStreak: 1, conceptStreak: 1, studentLevel: level });
    firstMessage = fallback.message;
    secondMessage = 'لم تتوفر خطة متعددة المواضع لهذه الحالة؛ استخدم المسار المحلي الأحادي.';
  }
  index += 1;
  lines.push(`## ${index}. ${item.id} — multi-error — ${level}`);
  lines.push('');
  lines.push('```cpp');
  lines.push(item.code.trimEnd());
  lines.push('```');
  lines.push('');
  lines.push(`- **Turn 1 — الطالب:** شغّل الكود.`);
  lines.push(`  - **المعلم (scope=hidden-plan, total=${issues.length}, batch=${response.plan?.batch.join(',') || 'n/a'}, source=${response.source}):** ${firstMessage}`);
  lines.push(`- **Turn 2 — الطالب:** أصلحت الموضع الأول فقط ثم شغّلت.`);
  lines.push(`  - **المعلم (scope=hidden-plan, progress=${issues.length > 1 ? 'partial' : 'none'}):** ${secondMessage}`);
  lines.push('- **Turn 3 — الطالب:** أصلحت بقية المواضع بنفسي.');
  lines.push('  - **المعلم:** «أصلحت كل المواضع بنفسك. هذا هو الإصرار.»');
  lines.push('');
}

const output = `# Review queue\n\n${lines.join('\n')}`;
fs.writeFileSync('REVIEW_QUEUE.md', `${output.trim()}\n`);
console.log(`wrote REVIEW_QUEUE.md with ${index} conversations`);
