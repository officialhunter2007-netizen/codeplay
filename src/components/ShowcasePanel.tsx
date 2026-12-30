import { useCallback, useEffect, useRef, useState } from 'react';
import { executeCpp } from '../engine/execute';
import { InteractiveClient } from '../engine/interactiveClient';
import type { ExecutionResult, ReferenceOutputRequest } from '../types/scene';
import OutputPanel from './OutputPanel';
import './showcase.css';

const partial = (stdout: string): ExecutionResult => ({ ok: false, stdout, stderr: '', compileOutput: '', exitCode: null, timedOut: false, durationMs: 0 });

/** برنامج جاهز يجربه الطالب في طرفية ذهبية، بالشكل نفسه للوحة النتيجة فوقها. */
export default function ShowcasePanel({ request }: { request: ReferenceOutputRequest }) {
  const clientRef = useRef<InteractiveClient>();
  clientRef.current ??= new InteractiveClient();
  const [result, setResult] = useState<ExecutionResult | null>(null);
  const [running, setRunning] = useState(true);
  const [awaitingInput, setAwaitingInput] = useState(false);
  const [input, setInput] = useState('');
  const runRef = useRef(0);

  const run = useCallback(async () => {
    const id = ++runRef.current;
    setResult(null); setInput(''); setAwaitingInput(false); setRunning(true);
    const outcome = await clientRef.current!.execute({
      code: request.code, language: 'cpp', timeoutMs: 60_000,
      onEvent: (event) => {
        if (id !== runRef.current) return;
        if (event.type === 'stdout') setResult(partial(event.stdout));
        else if (event.type === 'awaiting_input') setAwaitingInput(true);
      },
    });
    if (id !== runRef.current || outcome.status === 'cancelled') return;
    // إن لم يتوفر التشغيل التفاعلي نعرض مثالاً منفذاً بأعداد جاهزة.
    const final = outcome.status === 'exit' ? outcome.result : await executeCpp(request.code, request.stdin ?? '', undefined, { language: 'cpp' });
    if (id !== runRef.current) return;
    setResult(final); setAwaitingInput(false); setRunning(false);
  }, [request.code, request.stdin]);

  useEffect(() => {
    void run();
    return () => { runRef.current += 1; clientRef.current?.cancel(); };
  }, [run]);

  return (
    <div className={request.split ? 'showcase is-split' : 'showcase'}>
      <OutputPanel
        reference
        title={request.label}
        result={result}
        running={running}
        code={request.code}
        language="cpp"
        stdin={input}
        interactive={{
          awaitingInput,
          onSubmit: async () => {
            const accepted = await clientRef.current!.sendInput(input.trim());
            // لا نخفي الحقل هنا: قد يسبق طلبُ الإدخال التالي ردَّ الخادم، فيعلق البرنامج.
            if (accepted) setInput('');
            return accepted;
          },
        }}
        blurred={false}
        highlighted={false}
        onStdin={setInput}
        onRun={() => void run()}
        onClear={() => setResult(null)}
        onUnblur={() => {}}
      />
    </div>
  );
}
