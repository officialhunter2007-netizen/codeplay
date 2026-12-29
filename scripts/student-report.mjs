// الاستخدام: node scripts/student-report.mjs "student-data/<مجلد الطالب>"
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const folder = process.argv[2];
const events = new Map();
for (const file of readdirSync(folder).filter((f) => f.endsWith('.jsonl'))) {
  for (const line of readFileSync(path.join(folder, file), 'utf8').split('\n').filter(Boolean)) {
    const e = JSON.parse(line);
    events.set(`${e.session}:${e.seq}`, e); // يزيل ما أعيد إرساله
  }
}
let last = 0;
const out = [...events.values()].sort((a, b) => a.at - b.at || a.seq - b.seq).map((e) => {
  const gap = last ? ((e.at - last) / 1000).toFixed(1) : '0';
  last = e.at;
  const head = `### ${new Date(e.at).toISOString()} (+${gap}s) ${e.type} ${e.context?.scene ?? ''}`;
  return e.type === 'code.snapshot' ? `${head} [${e.data.source}]\n\`\`\`cpp\n${e.data.code}\n\`\`\`` : `${head}\n${JSON.stringify(e.data)}`;
});
writeFileSync(path.join(folder, 'timeline.md'), out.join('\n\n'));
console.log(`${out.length} events -> ${path.join(folder, 'timeline.md')}`);
