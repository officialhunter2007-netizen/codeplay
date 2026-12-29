import { useState } from 'react';
import { executeCpp } from '../engine/execute';
import type { ReferenceOutputRequest } from '../types/scene';
import './showcase.css';

/** برنامج جاهز يجربه الطالب قبل أن يتعلم بناءه؛ يُنفَّذ فعلياً على الخادم. */
export default function ShowcasePanel({ request }: { request: ReferenceOutputRequest }) {
  const fields = request.fields ?? [];
  const [values, setValues] = useState(() => fields.map((field) => field.value));
  const [output, setOutput] = useState('');
  const [running, setRunning] = useState(false);

  const run = async () => {
    setRunning(true);
    setOutput('');
    try {
      const result = await executeCpp(request.code, `${values.map((v) => v || '0').join('\n')}\n`, undefined, { language: 'cpp', timeoutMs: 10_000 });
      setOutput(result.ok ? result.stdout : 'تعذّر تشغيل المثال الآن. اضغط الزر مرة أخرى.');
    } catch {
      setOutput('تعذّر الاتصال بالخادم. تأكد من الإنترنت ثم حاول مرة أخرى.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <section className="showcase" aria-label={request.label}>
      <h3>{request.label}</h3>
      <div className="showcase-fields">
        {fields.map((field, index) => (
          <label key={field.label}>
            {field.label}
            <input inputMode="numeric" value={values[index]} onChange={(event) => {
              const digits = event.target.value.replace(/\D/g, '').slice(0, 4);
              setValues((old) => old.map((v, i) => (i === index ? digits : v)));
              setOutput('');
            }} />
          </label>
        ))}
      </div>
      <button type="button" onClick={() => void run()} disabled={running}>{running ? 'يحسب…' : 'احسب الفاتورة'}</button>
      <pre dir="ltr" aria-live="polite">{output}</pre>
    </section>
  );
}
