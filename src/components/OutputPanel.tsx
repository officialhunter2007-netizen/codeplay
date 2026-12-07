import { useState } from 'react';
import { AlertCircle, Check, ChevronLeft, Circle, Eraser, Keyboard, LoaderCircle, Play, TerminalSquare } from 'lucide-react';
import { ar } from '../i18n/ar';
import { diffOutput } from '../engine/ErrorCoach';
import type { ExecutionResult } from '../types/scene';

interface OutputPanelProps {
  result: ExecutionResult | null;
  running: boolean;
  stdin: string;
  showInput: boolean;
  blurred: boolean;
  highlighted: boolean;
  target?: { output: string; label: string } | null;
  expectedOutput?: string;
  onStdin: (value: string) => void;
  onRun: () => void;
  onClear: () => void;
  onUnblur: () => void;
}

function friendlyCompileError(result: ExecutionResult): { line?: string; message: string } {
  const raw = `${result.compileOutput}\n${result.stderr}`;
  const line = raw.match(/(?:main\.cpp|\.cpp):(\d+):/)?.[1];
  let message = 'هناك تفصيل صغير يحتاج إلى مراجعة في الكود. اقرأ السطر المشار إليه بهدوء.';
  if (/expected\s+['‘"`]?;|expected.*before/.test(raw)) message = 'يبدو أن فاصلة منقوطة ; ناقصة. ابحث في نهاية السطر السابق للموضع المشار إليه.';
  else if (/expected.*[‘'"`"]|missing terminating/.test(raw)) message = 'يبدو أن علامة تنصيص أو قوساً لم يُغلق. راجع بداية النص ونهايته.';
  else if (/cout.*was not declared|was not declared.*cout/.test(raw)) message = 'الكمبيوتر لم يتعرف إلى cout. راجع كتابتها والسطرين التجهيزيين أعلى البرنامج.';
  return { line, message };
}

export default function OutputPanel({
  result,
  running,
  stdin,
  showInput,
  blurred,
  highlighted,
  target,
  expectedOutput,
  onStdin,
  onRun,
  onClear,
  onUnblur,
}: OutputPanelProps) {
  const compileError = result && !result.ok && !result.timedOut && !result.error
    ? friendlyCompileError(result)
    : null;
  const outputText = result?.stdout ?? '';
  const [showWhitespace, setShowWhitespace] = useState(false);
  const expected = expectedOutput ?? target?.output;
  const outputDiff = result && expected && result.ok && result.stdout.replace(/[ \t]+$/gm, '').trimEnd() !== expected.trimEnd()
    ? diffOutput(expected, result.stdout, showWhitespace)
    : null;

  return (
    <section
      className={`output-panel ${highlighted ? 'is-output-highlighted' : ''} ${blurred ? 'is-output-blurred' : ''}`}
      data-spotlight="output"
      aria-label={ar.output}
    >
      <header className="output-header">
        <div className="output-title"><TerminalSquare size={17} /><span>{ar.output}</span></div>
        <div className="output-status">
          {running ? <><LoaderCircle className="spin" size={14} /><span>{ar.running}</span></> : result ? (
            result.ok ? <><Check size={14} /><span>{ar.outputSuccess}</span></> : <><AlertCircle size={14} /><span>{ar.outputError}</span></>
          ) : <><Circle size={8} /><span>جاهز</span></>}
          {result && <span className="output-time" dir="ltr">{(result.durationMs / 1000).toFixed(2)}s</span>}
          {(result || outputText) && <button className="output-clear" onClick={onClear} title={ar.clearOutput} aria-label={ar.clearOutput}><Eraser size={15} /></button>}
        </div>
      </header>

      {target && (
        <section className="target-output" aria-label={target.label} data-target-output>
          <header><span>{target.label}</span><small>المسافات جزء من الشكل</small></header>
          <pre dir="ltr">{target.output}</pre>
        </section>
      )}
      <div className="output-body">
        {blurred ? (
          <button className="unblur-output" onClick={onUnblur}>أرني النتيجة</button>
        ) : running ? (
          <div className="terminal-loading" dir="ltr"><span>$</span><i /><i /><i /></div>
        ) : result?.timedOut ? (
          <div className="friendly-output-error"><AlertCircle size={20} /><p>{ar.timeout}</p></div>
        ) : result?.error ? (
          <div className="friendly-output-error"><AlertCircle size={20} /><p>{result.error || ar.connectionError}</p></div>
        ) : compileError ? (
          <div className="compile-error-content">
            <div className="friendly-output-error"><AlertCircle size={20} /><p>{compileError.line && <strong>السطر {compileError.line}: </strong>}{compileError.message}</p></div>
            <details className="raw-error">
              <summary>تفاصيل المترجم <ChevronLeft size={13} /></summary>
              <pre dir="ltr">{result?.compileOutput || result?.stderr}</pre>
            </details>
          </div>
        ) : result && outputText ? (
          <>
            <pre className="program-output" dir="ltr">{outputText}<span className="terminal-cursor" /></pre>
            {outputDiff && (
              <section className="output-diff" aria-label="الفرق بين الناتج والهدف" data-output-diff>
                <header><strong>قارن بالهدف</strong><button onClick={() => setShowWhitespace((visible) => !visible)}>{showWhitespace ? 'إخفاء المسافات' : 'أظهر المسافات'}</button></header>
                {outputDiff.map((line) => (
                  <div className="output-diff-line" key={line.line}>
                    <span>{line.line}</span>
                    <pre aria-label={`المطلوب في السطر ${line.line}`} dir="ltr">{line.expected.map((part, index) => <mark className={`diff-${part.type}`} key={index}>{part.value || ' '}</mark>)}</pre>
                    <pre aria-label={`الناتج في السطر ${line.line}`} dir="ltr">{line.actual.map((part, index) => <mark className={`diff-${part.type}`} key={index}>{part.value || ' '}</mark>)}</pre>
                  </div>
                ))}
              </section>
            )}
          </>
        ) : result?.ok ? (
          <pre className="program-output is-empty" dir="ltr">البرنامج انتهى دون أن يطبع شيئاً.</pre>
        ) : (
          <div className="output-empty">
            <span className="empty-terminal-icon"><ChevronLeft size={22} /></span>
            <div><strong>{ar.terminalReady}</strong><p>{ar.terminalEmpty}</p></div>
          </div>
        )}
      </div>

      {showInput && !blurred && (
        <div className="stdin-panel" data-spotlight="input_field">
          <label htmlFor="program-stdin"><Keyboard size={15} /><span>{ar.stdin}</span><small>{ar.stdinHint}</small></label>
          <div className="stdin-entry">
            <textarea id="program-stdin" dir="ltr" value={stdin} onChange={(event) => onStdin(event.target.value)} placeholder={ar.stdinPlaceholder} rows={2} />
            <button onClick={onRun} disabled={running}><Play size={15} fill="currentColor" /><span>{ar.runWithInput}</span></button>
          </div>
        </div>
      )}
    </section>
  );
}
