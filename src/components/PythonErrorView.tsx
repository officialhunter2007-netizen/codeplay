import { Fragment, useEffect, useState } from 'react';
import type { PythonError } from '../engine/pythonError';

const FALLBACK = 'Python لم يفهم السطر المكتوب أعلاه. قارنه بمثال المعلم حرفاً حرفاً، أو اطلب المساعدة من عمرو.';

const rich = (text: string) => text.split('`').map((part, index) => (
  index % 2 ? <code key={index} dir="ltr">{part}</code> : <Fragment key={index}>{part}</Fragment>
));

/** رسالة الخطأ كما تظهر في الطرفية، مبسطة، وتحتها معناها. */
export default function PythonErrorView({ error }: { error: PythonError }) {
  const [asked, setAsked] = useState<{ key: string; meaning: string }>();
  const key = `${error.name}:${error.detail}:${error.source ?? ''}`;

  useEffect(() => {
    if (error.meaning) return undefined;
    const controller = new AbortController();
    void fetch('/api/teacher/explain-error', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ error: `${error.name}: ${error.detail}`, line: error.source ?? '' }),
    })
      .then(async (response) => (response.ok ? String(((await response.json()) as { meaning?: string }).meaning ?? '') : ''))
      .then((meaning) => { if (meaning) setAsked({ key, meaning }); })
      .catch(() => undefined);
    return () => controller.abort();
  }, [key, error.meaning, error.name, error.detail, error.source]);

  const meaning = error.meaning ?? (asked?.key === key ? asked.meaning : FALLBACK);
  const { source, caret } = error;

  return (
    <div className="python-error" role="status" aria-live="polite">
      <pre className="python-error-trace" dir="ltr">
        {error.line ? <span className="python-error-where">{'File "main.py", line '}<b>{error.line}</b>{'\n'}</span> : null}
        {source ? <span>{'    '}{caret ? <>{source.slice(0, caret.start)}<mark>{source.slice(caret.start, caret.start + caret.length)}</mark>{source.slice(caret.start + caret.length)}</> : source}{'\n'}</span> : null}
        {source && caret ? <span className="python-error-caret">{' '.repeat(4 + caret.start)}{'^'.repeat(caret.length)}{'\n'}</span> : null}
        <span className="python-error-type">{error.name}</span>
        {error.detail ? <span>{`: ${error.detail}`}</span> : null}
      </pre>
      <p className="python-error-meaning" dir="rtl"><strong>معناه: </strong>{rich(meaning)}</p>
    </div>
  );
}
