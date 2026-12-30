import { useCallback, useEffect, useRef, useState } from 'react';
import { executeCpp } from '../engine/execute';
import type { ExecutionResult, ProgrammingLanguage, ReferenceOutputRequest } from '../types/scene';
import OutputPanel from './OutputPanel';

interface ReferenceOutputPanelProps {
  request: ReferenceOutputRequest;
  language: ProgrammingLanguage;
}

/** Runs hidden teacher source on the real execution service without touching student code/output. */
export default function ReferenceOutputPanel({ request, language }: ReferenceOutputPanelProps) {
  const [result, setResult] = useState<ExecutionResult | null>(null);
  const [running, setRunning] = useState(true);
  const controllerRef = useRef<AbortController | null>(null);
  const generationRef = useRef(0);

  const run = useCallback(async () => {
    if (request.staticOutput !== undefined) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    const generation = ++generationRef.current;
    setRunning(true);
    setResult(null);
    const execution = await executeCpp(request.code, request.stdin ?? '', controller.signal, {
      language,
      timeoutMs: 10_000,
      outputLineLimit: 200,
    });
    if (generation !== generationRef.current || controller.signal.aborted) return;
    setResult(execution);
    setRunning(false);
  }, [language, request.code, request.stdin, request.staticOutput]);

  useEffect(() => {
    void run();
    return () => {
      generationRef.current += 1;
      controllerRef.current?.abort();
    };
  }, [run]);

  const sample: ExecutionResult | null = request.staticOutput === undefined ? null : {
    ok: true, stdout: request.staticOutput, stderr: '', compileOutput: '', exitCode: 0, timedOut: false, durationMs: 0,
  };

  return (
    <OutputPanel
      reference
      sample={sample !== null}
      title={request.label}
      result={sample ?? result}
      running={sample === null && running}
      code={request.code}
      language={language}
      stdin=""
      blurred={false}
      highlighted={false}
      onStdin={() => {}}
      onRun={() => void run()}
      onClear={() => setResult(null)}
      onUnblur={() => {}}
    />
  );
}
