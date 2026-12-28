import { useId, useState } from 'react';
import { AlertCircle, Check, ChevronLeft, Circle, Eraser, Keyboard, LoaderCircle, Play, RotateCcw, TerminalSquare } from 'lucide-react';
import { ar } from '../i18n/ar';
import type { ExecutionResult, ProgrammingLanguage } from '../types/scene';
import { parseCompilerErrors } from '../engine/ErrorCoach';
import { decodeCompilerUnicode, sanitizeCompilerOutput } from '../teacher/DiagnosticsCollector';
import InteractiveTerminal from './InteractiveTerminal';

const OUTPUT_LINE_LIMIT = 200;

export interface OutputPanelProps {
  result: ExecutionResult | null;
  running: boolean;
  code?: string;
  language?: ProgrammingLanguage;
  title?: string;
  reference?: boolean;
  stdin: string;
  showInput: boolean;
  blurred: boolean;
  highlighted: boolean;
  diagnostic?: { message: string; line?: number | null } | null;
  modelOnly?: boolean;
  actionsLocked?: boolean;
  /** زر التشغيل مقفل في هذه الخطوة، فلا ندعو الطالب إلى ضغطه. */
  runLocked?: boolean;
  /** onSubmit sends stdin to the active run; onRun below always starts a new run. */
  interactive?: { awaitingInput: boolean; onSubmit: () => void; onCancel?: () => void };
  onStdin: (value: string) => void;
  onRun: () => void;
  onClear: () => void;
  onUnblur: () => void;
}

function friendlyCompileError(result: ExecutionResult, code: string, language: ProgrammingLanguage): { line?: string; message: string } {
  const raw = `${result.compileOutput}\n${result.stderr}`;
  const line = raw.match(/(?:main\.cpp|\.cpp):(\d+):/)?.[1];
  if (result.signal) {
    return { message: 'البرنامج توقف قبل إكمال بقية الأوامر. جرّب مدخلاً مختلفاً أو أضف خطة بديلة.' };
  }
  if (language === 'cpp' && code) {
    if (/missing terminating|unterminated/i.test(raw)) return { line, message: 'علامة تنصيص واحدة على الأقل ناقصة في هذا السطر. راجع بدايته ونهايته.' };
    const structured = parseCompilerErrors(result, code).find((error) => error.guidance);
    if (structured?.guidance) return { message: structured.guidance };
  }
  let message = 'هناك تفصيل صغير يحتاج إلى مراجعة في الكود. اقرأ السطر المشار إليه بهدوء.';
  if (/missing terminating|unterminated/i.test(raw)) message = 'علامة تنصيص واحدة على الأقل ناقصة في هذا السطر. راجع بدايته ونهايته.';
  else if (/expected\s+["“”]/.test(raw)) message = 'راجع علامات التنصيص والأقواس في بداية النص ونهايته.';
  else if (/expected\s+['‘]?;|expected.*before/.test(raw)) message = 'يبدو أن فاصلة منقوطة ; ناقصة. ابحث في نهاية السطر السابق للموضع المشار إليه.';
  else if (/cout.*was not declared|was not declared.*cout/.test(raw)) message = 'الكمبيوتر لم يتعرف إلى cout. راجع كتابتها والسطرين التجهيزيين أعلى البرنامج.';
  return { line, message };
}

function outputLines(text: string): { lines: string[]; count: number } {
  if (!text) return { lines: [], count: 0 };
  const lines = text.split('\n');
  return { lines, count: lines.length - (lines.at(-1) === '' ? 1 : 0) };
}

function cleanTechnicalDetails(text: string): string {
  return text
    .replace(/main\.cpp\.cpp/g, 'main.cpp')
    .split('\n')
    .filter((line) => !/^chmod:\s+cannot access 'a\.out':/.test(line.trim()))
    .join('\n')
    .trim();
}

export default function OutputPanel({
  result,
  running,
  code = '',
  language = 'cpp',
  title,
  reference = false,
  stdin,
  showInput,
  blurred,
  highlighted,
  diagnostic = null,
  modelOnly = false,
  actionsLocked = false,
  runLocked = false,
  interactive,
  onStdin,
  onRun,
  onClear,
  onUnblur,
}: OutputPanelProps) {
  const inputId = useId();
  const [expandedResult, setExpandedResult] = useState<ExecutionResult | null>(null);
  const outputId = useId();
  const runtimeCrash = Boolean(result && !result.ok && result.signal);
  const modelFailure = Boolean(modelOnly && result && !result.ok);
  const compileError = modelFailure
    ? {
      line: diagnostic?.line != null ? String(diagnostic.line) : undefined,
      message: diagnostic?.message?.trim() || 'البرنامج لم يعمل بعد. راجع شرح المعلم في المحادثة ثم صحّح الكود.',
    }
    : diagnostic
      ? { line: diagnostic.line != null ? String(diagnostic.line) : undefined, message: diagnostic.message }
      : result && !result.ok && (runtimeCrash || (!result.timedOut && (result.compileOutput || result.stderr)))
        ? friendlyCompileError(result, code, language)
        : null;
  const outputText = result?.stdout ?? '';
  const fullOutputText = result?.fullStdout ?? outputText;
  const { lines, count: availableLineCount } = outputLines(fullOutputText);
  const count = result?.outputTotalLines ?? availableLineCount;
  const hasHiddenLines = count > OUTPUT_LINE_LIMIT;
  const showAllLines = expandedResult === result;
  const visibleOutput = hasHiddenLines && expandedResult === null ? lines.slice(0, OUTPUT_LINE_LIMIT).join('\n') : fullOutputText;
  const hiddenLineCount = Math.max(0, count - OUTPUT_LINE_LIMIT);
  const rawTechnical = result?.compileOutput?.trim() ? result.compileOutput : result?.stderr ?? '';
  const cleanedTechnical = decodeCompilerUnicode(cleanTechnicalDetails(rawTechnical));
  const technicalText = runtimeCrash
    ? ''
    : language === 'cpp'
      ? sanitizeCompilerOutput(rawTechnical).text || cleanedTechnical
      : cleanedTechnical;
  const showTechnicalDetails = !reference && Boolean(technicalText) && Boolean(result?.timedOut || result?.error || compileError);
  const resultFlash = result && !running && !reference ? (result.ok ? 'result-flash-success' : 'result-flash-danger') : '';
  const resultKey = result ? `${result.ok}-${result.durationMs}-${result.exitCode ?? 'none'}-${result.timedOut}` : 'idle';

  return (
    <section
      key={resultKey}
      className={`output-panel ${reference ? 'reference-output-panel' : ''} ${highlighted ? 'is-output-highlighted' : ''} ${blurred ? 'is-output-blurred' : ''} ${resultFlash}`}
      data-spotlight={reference ? undefined : 'output'}
      aria-label={title ?? ar.output}
    >
      <header className="output-header">
        <div className="output-title"><TerminalSquare size={17} aria-hidden="true" /><span>{title ?? ar.output}</span></div>
        <div className="output-status">
          {interactive?.awaitingInput ? null : running ? <><LoaderCircle className="spin" size={14} aria-hidden="true" /><span>{ar.running}</span></> : result ? (
            result.ok ? <><Check size={14} aria-hidden="true" /><span>{ar.outputSuccess}</span></> : <><AlertCircle size={14} aria-hidden="true" /><span>{result.timedOut ? 'توقف آمن' : ar.outputError}</span></>
          ) : <><Circle size={8} aria-hidden="true" /><span>جاهز</span></>}
          {result && <span className="output-time" dir="ltr">{(result.durationMs / 1000).toFixed(2)}s</span>}
          {reference && <button className="output-clear reference-rerun" onClick={onRun} disabled={running || actionsLocked} title="إعادة تشغيل نتيجة المعلم" aria-label="إعادة تشغيل نتيجة المعلم"><RotateCcw size={15} aria-hidden="true" /></button>}
          {!reference && (result || outputText) && <button className="output-clear" onClick={onClear} disabled={actionsLocked} title={ar.clearOutput} aria-label={ar.clearOutput}><Eraser size={15} aria-hidden="true" /></button>}
        </div>
      </header>

      <div className="output-body">
        {blurred ? (
          <button className="unblur-output" onClick={onUnblur} disabled={actionsLocked}>{ar.revealResult}</button>
        ) : running && !interactive ? (
          <div className="terminal-loading" dir="ltr"><span>$</span><i /><i /><i /></div>
        ) : (result || interactive) ? (
          <>
            {result?.timedOut && (
              <div className="friendly-output-error output-timeout" role="status" data-output-timeout>
                <AlertCircle size={20} aria-hidden="true" />
                <p>{outputText ? 'توقف الدوّار بعد أن طبع هذا الجزء' : 'توقف الدوّار قبل أن يطبع شيئاً'}<small>{ar.timeout}</small></p>
              </div>
            )}
            {result?.error && !compileError && (
              <div className="friendly-output-error" role="status"><AlertCircle size={20} aria-hidden="true" /><p>{result.error || ar.connectionError}</p></div>
            )}
            {compileError && (
              <div
                className="compile-error-content"
                role="status"
                aria-live="polite"
                data-diagnostic-source={modelFailure ? 'model' : diagnostic ? 'teacher-decision' : 'legacy'}
                data-diagnostic-message={diagnostic?.message ?? ''}
              >
                <div className="friendly-output-error">
                  <AlertCircle size={20} aria-hidden="true" />
                  {modelFailure
                    ? <p>{compileError.message}</p>
                    : diagnostic
                      ? <p>{diagnostic.line != null ? `فيه خطأ في السطر ${diagnostic.line}.` : 'فيه خطأ يحتاج إلى مراجعة.'}</p>
                      : <p>{compileError.line && <strong>السطر {compileError.line}: </strong>}{compileError.message}</p>}
                </div>
              </div>
            )}
            {((interactive && (!compileError || Boolean(outputText))) || outputText) && (
              <div
                className="program-output-wrap"
                id={interactive ? outputId : undefined}
                data-output-lines={interactive ? count : undefined}
                data-output-collapsed={interactive ? (hasHiddenLines && !showAllLines ? 'true' : 'false') : undefined}
              >
                {interactive ? (
                  <InteractiveTerminal
                    output={visibleOutput}
                    fullOutput={fullOutputText}
                    outputTotalLines={count}
                    collapsed={hasHiddenLines && !showAllLines}
                    running={running}
                    awaitingInput={interactive.awaitingInput}
                    input={stdin}
                    onInput={onStdin}
                    onSubmit={interactive.onSubmit}
                    onRun={onRun}
                    onCancel={interactive.onCancel}
                    actionsLocked={actionsLocked}
                    timedOut={result?.timedOut}
                    runError={result?.error}
                  />
                ) : (
                  <pre
                    id={outputId}
                    className="program-output"
                    dir="ltr"
                    tabIndex={0}
                    aria-label={ar.output}
                    data-testid="program-output"
                    data-output-lines={count}
                    data-output-collapsed={hasHiddenLines && !showAllLines ? 'true' : 'false'}
                  >{visibleOutput}<span className="terminal-cursor" aria-hidden="true" /></pre>
                )}
                {result?.outputTruncated && (!hasHiddenLines || showAllLines) && (
                  <p className="output-truncation-note" role="status" data-output-character-truncated>الناتج الطويل عُرض ضمن حد آمن؛ التنفيذ والتحقق استعملا الناتج الكامل.</p>
                )}
                {hasHiddenLines && (
                  <div className="output-collapse-bar output-truncation" data-output-collapse data-testid="output-truncation-bar">
                    <span dir="rtl" className="output-truncation" data-testid="output-truncation" role="status">{showAllLines ? 'كل الأسطر ظاهرة' : `+ ${hiddenLineCount} سطراً`}</span>
                    <button
                      type="button"
                      className="output-collapse-toggle"
                      aria-expanded={showAllLines}
                      aria-controls={outputId}
                      onClick={() => setExpandedResult(showAllLines ? null : result)}
                    >{showAllLines ? 'طي الناتج' : 'عرض الكل'}</button>
                  </div>
                )}
              </div>
            )}
            {!interactive && result?.ok && !outputText && !result.timedOut && <pre className="program-output is-empty" dir="rtl">البرنامج انتهى دون أن يطبع شيئاً.</pre>}
            {showTechnicalDetails && (
              <details className="raw-error" data-technical-details>
                <summary>تفاصيل تقنية <ChevronLeft size={13} aria-hidden="true" /></summary>
                <pre className="technical-output" dir="ltr">{technicalText}</pre>
              </details>
            )}
          </>
        ) : (
          <div className="output-empty">
            <span className="empty-terminal-icon"><ChevronLeft size={22} aria-hidden="true" /></span>
            <div><strong>{runLocked ? ar.terminalWaitingTitle : ar.terminalReady}</strong><p>{runLocked ? ar.terminalWaiting : ar.terminalEmpty}</p></div>
          </div>
        )}
      </div>

      {showInput && !blurred && !interactive && (
        <div className="stdin-panel" data-spotlight="input_field">
          <label htmlFor={inputId}><Keyboard size={15} aria-hidden="true" /><span>{ar.stdin}</span><small id={`${inputId}-hint`}>{ar.stdinHint}</small></label>
          <div className="stdin-entry">
            <textarea id={inputId} data-testid="program-stdin" dir="auto" aria-describedby={`${inputId}-hint`} value={stdin} disabled={actionsLocked} onChange={(event) => onStdin(event.target.value)} placeholder={ar.stdinPlaceholder} rows={2} />
            <button type="button" onClick={onRun} disabled={running || actionsLocked} title={actionsLocked ? ar.runWaitingForTeacher : ar.runWithInput}><Play size={15} fill="currentColor" aria-hidden="true" /><span>{ar.runWithInput}</span></button>
          </div>
        </div>
      )}
    </section>
  );
}
