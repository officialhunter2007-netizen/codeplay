import fs from 'node:fs';
import path from 'node:path';

const forbidden = [
  'شغّل البرنامج بعد إكمال المهمة',
  'المواضع التي تحتاج إصلاحاً',
];
const roots = ['src', 'server'];
const excluded = new Set([
  'src/engine/ErrorCoach.ts',
]);
const extensions = new Set(['.ts', '.tsx', '.json']);
const violations = [];

function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    const relative = full.split(path.sep).join('/');
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      walk(full);
      continue;
    }
    if (!extensions.has(path.extname(entry.name))) continue;
    if (entry.name.endsWith('.test.ts') || entry.name.endsWith('.spec.ts')) continue;
    if (excluded.has(relative)) continue;
    const content = fs.readFileSync(full, 'utf8');
    for (const phrase of forbidden) {
      if (content.includes(phrase)) violations.push({ file: relative, phrase });
    }
  }
}

for (const root of roots) walk(root);
if (violations.length) {
  console.error('Message lint failed: legacy diagnostic wording is forbidden in TEACHER_V2 sources.');
  for (const violation of violations) console.error(`- ${violation.file}: ${violation.phrase}`);
  process.exit(1);
}
console.log('فحص رسائل المعلم: لا عبارات قديمة في مصادر TEACHER_V2.');
