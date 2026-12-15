import { existsSync, readFileSync } from 'node:fs';

// تحميل .env قبل تقييم إعدادات المخرج الحي. لا يطبع أي قيمة سرية.
if (existsSync('.env')) {
  try {
    for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
      const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
      if (!match) continue;
      const [, key, raw] = match;
      if (process.env[key] !== undefined) continue;
      let value = raw.trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      process.env[key] = value;
    }
  } catch {
    // غياب ملف صالح ليس خطأً؛ سيعمل المحاكي المحلي.
  }
}
