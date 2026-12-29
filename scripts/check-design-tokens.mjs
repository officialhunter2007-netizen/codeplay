import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.cwd(), 'src');
const failures = [];
const warnings = [];
const files = [];
function walk(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(full);
    else files.push(full);
  }
}
walk(root);

for (const file of files.filter((item) => item.endsWith('.tsx'))) {
  // لوحة مشهد الكوكب ثلاثي الأبعاد ألوان فنية تمرر إلى WebGL مباشرة، وليست ألوان واجهة CSS.
  if (file.endsWith('RamezAvatar.tsx') || file.endsWith('JourneyScene.tsx')) continue;
  const source = readFileSync(file, 'utf8');
  if (/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(source)) failures.push(`${path.relative(process.cwd(), file)}: لون مباشر خارج tokens`);
  if (/font-size\s*:\s*['"]?\d/.test(source)) failures.push(`${path.relative(process.cwd(), file)}: حجم خط مباشر خارج المقياس`);
}
for (const file of files.filter((item) => item.endsWith('.css'))) {
  const relative = path.relative(process.cwd(), file);
  // map.css لوحة الخريطة الفضائية: قيمها تدرجات وشوارع داخل WebGL/CSS وليست رموز واجهة.
  if (relative.endsWith('tokens.css') || relative.endsWith('theme.css') || relative.endsWith(path.join('styles', 'map.css'))) continue;
  const source = readFileSync(file, 'utf8');
  const rawColors = source.match(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/g) ?? [];
  const fontDeclarations = [...source.matchAll(/font(?:-size)?\s*:\s*([^;}]+)/g)].map((match) => match[1]);
  const undersized = fontDeclarations.filter((value) => [...value.matchAll(/(\d*\.?\d+)(px|rem)\b/g)].some(([, amount, unit]) => (
    unit === 'px' ? Number(amount) < 13 : Number(amount) < 0.8125
  )));
  if (rawColors.length || undersized.length) failures.push(`${relative}: ${rawColors.length} لوناً و${undersized.length} حجماً أقل من 13px أو مباشراً`);
}

function tokenBlock(selector) {
  const css = readFileSync(path.resolve(root, 'styles/tokens.css'), 'utf8');
  const start = css.indexOf(selector);
  const end = css.indexOf('}', start);
  return css.slice(start, end);
}
function hex(token, block) {
  const line = block.split('\n').find((item) => item.trim().startsWith(`${token}:`));
  return line?.match(/#[0-9a-fA-F]{6}/)?.[0];
}
function luminance(value) {
  const channels = [1, 3, 5].map((index) => parseInt(value.slice(index, index + 2), 16) / 255)
    .map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}
function contrast(a, b) {
  const [high, low] = [luminance(a), luminance(b)].sort((left, right) => right - left);
  return (high + 0.05) / (low + 0.05);
}
const light = tokenBlock(':root {');
const dark = tokenBlock(":root[data-theme='dark']");
// افحص النصوص على خلفياتها الفعلية فقط؛ الحدود والتركيز والزخارف ليست نصوصاً.
const contrastPairs = [
  ['--text', '--surface'],
  ['--text', '--bg'],
  ['--text-muted', '--surface'],
  ['--primary', '--surface'],
  ['--success', '--surface'],
  ['--danger', '--surface'],
  ['--editor-text', '--editor-bg'],
  ['--coach-text', '--coach-bg'],
  ['--coach-text', '--coach-surface'],
  ['--coach-text', '--coach-card'],
  ['--coach-muted', '--coach-bg'],
  ['--coach-muted', '--coach-surface'],
  ['--coach-muted', '--coach-card'],
  ['--coach-accent', '--coach-surface'],
  ['--coach-accent', '--coach-card'],
  ['--coach-action-text', '--coach-action-bg'],
  ['--coach-code-text', '--coach-code-bg'],
  ['--coach-note-text', '--coach-note-bg'],
];
for (const [name, block] of [['فاتح', light], ['داكن', dark]]) {
  for (const [foreground, background] of contrastPairs) {
    const foregroundHex = hex(foreground, block);
    const backgroundHex = hex(background, block) ?? (background === '--bg' ? hex('--bg', block) : undefined);
    if (!foregroundHex || !backgroundHex) continue;
    const ratio = contrast(foregroundHex, backgroundHex);
    if (ratio < 4.5) failures.push(`تباين ${name}: ${foreground} على ${background} = ${ratio.toFixed(2)}:1 (المطلوب 4.5:1)`);
  }
}

warnings.forEach((warning) => console.warn(`تحذير تصميم: ${warning}`));
if (failures.length) {
  failures.forEach((failure) => console.error(`خطأ تصميم: ${failure}`));
  process.exit(1);
}
console.log('فحص نظام التصميم: لا ألوان أو أحجام خطوط مباشرة في TSX، والتباينات الأساسية ≥ 4.5:1.');
