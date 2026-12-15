import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import { ar } from '../i18n/ar';

export interface InteractiveTerminalProps {
  /** Raw program stdout. Input echoes are rendered locally and must not be added here. */
  output: string;
  /** Untruncated output used only to place echoed input in its true position. */
  fullOutput?: string;
  outputTotalLines?: number;
  collapsed?: boolean;
  running: boolean;
  awaitingInput: boolean;
  input: string;
  onInput: (value: string) => void;
  /** Sends the current, edge-trimmed value to the running program. */
  onSubmit: () => void | boolean | Promise<void | boolean>;
  /** Retained for compatibility; runs are started from the editor, not the terminal. */
  onRun?: () => void;
  onCancel?: () => void;
  actionsLocked?: boolean;
  timedOut?: boolean;
  runError?: string;
}

interface TerminalEcho {
  id: number;
  output: string;
  value: string;
}

export default function InteractiveTerminal({
  output,
  fullOutput = output,
  outputTotalLines,
  collapsed,
  running,
  awaitingInput,
  input,
  onInput,
  onSubmit,
  onCancel,
  actionsLocked = false,
  timedOut = false,
  runError,
}: InteractiveTerminalProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const outputRef = useRef<HTMLPreElement>(null);
  const composingRef = useRef(false);
  const submittingRef = useRef(false);
  const inputId = useId();
  const [isFocused, setIsFocused] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const nextEchoId = useRef(0);
  const previousOutput = useRef(output);
  const wasRunning = useRef(running);
  const runEpoch = useRef(0);
  const [echoes, setEchoes] = useState<TerminalEcho[]>([]);
  const showInput = awaitingInput && !timedOut && !runError;
  const canSubmit = showInput && !actionsLocked && !isSubmitting;

  useEffect(() => {
    if (fullOutput === previousOutput.current) return;
    const replacedOutput = !fullOutput.startsWith(previousOutput.current);
    previousOutput.current = fullOutput;
    if (replacedOutput) {
      runEpoch.current += 1;
      submittingRef.current = false;
      setIsSubmitting(false);
      setEchoes([]);
    }
  }, [fullOutput]);

  useEffect(() => {
    if (!awaitingInput || !running) {
      composingRef.current = false;
      submittingRef.current = false;
    } else if (document.activeElement === inputRef.current) {
      outputRef.current?.focus({ preventScroll: true });
    }
  }, [running, awaitingInput]);

  useEffect(() => {
    if (running && !wasRunning.current) {
      runEpoch.current += 1;
      submittingRef.current = false;
      setIsSubmitting(false);
      setEchoes([]);
    }
    wasRunning.current = running;
  }, [running]);

  useEffect(() => {
    if (canSubmit) inputRef.current?.focus({ preventScroll: true });
  }, [canSubmit]);

  const transcript: ReactNode[] = [];
  let outputOffset = 0;
  for (const echo of echoes) {
    // A replaced/reset output invalidates this echo and every later echo.
    if (echo.output.length < outputOffset || !output.startsWith(echo.output)) break;
    transcript.push(output.slice(outputOffset, echo.output.length));
    transcript.push(<span className="terminal-echo" key={echo.id}>{echo.value}</span>);
    // Enter advances the terminal even when the preceding cout had no newline.
    transcript.push('\n');
    outputOffset = echo.output.length;
  }
  transcript.push(output.slice(outputOffset));

  const submit = async () => {
    const value = input.trim();
    if (!value || !canSubmit || composingRef.current || submittingRef.current) return;
    const submissionEpoch = runEpoch.current;
    submittingRef.current = true;
    setIsSubmitting(true);
    flushSync(() => onInput(value));
    try {
      const accepted = await onSubmit();
      if (submissionEpoch !== runEpoch.current) return;
      if (accepted !== false) {
        nextEchoId.current += 1;
        const echo = { id: nextEchoId.current, output: fullOutput, value };
        flushSync(() => setEchoes((current) => [...current, echo]));
      }
    } finally {
      if (submissionEpoch === runEpoch.current) {
        submittingRef.current = false;
        setIsSubmitting(false);
        inputRef.current?.focus({ preventScroll: true });
      }
    }
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229 || composingRef.current) return;
    event.preventDefault();
      void submit();
  };

  return (
    <div className={`interactive-terminal${awaitingInput ? ' terminal-awaiting-input' : ''}${runError ? ' terminal-error' : ''}`} data-testid="interactive-terminal" data-awaiting-input={awaitingInput ? 'true' : 'false'}>
      <pre
        ref={outputRef}
        className="program-output interactive-terminal-output"
        dir="ltr"
        role="document"
        tabIndex={0}
        aria-label={ar.output}
        data-testid="program-output"
        data-output-lines={outputTotalLines}
        data-output-collapsed={collapsed === undefined ? undefined : collapsed ? 'true' : 'false'}>
        <span data-terminal-output aria-live="polite" aria-atomic="false">{transcript}</span>
        {showInput && (
          <span className="terminal-inline-input-wrap" data-spotlight="input_field">
            <input
              ref={inputRef}
              id={inputId}
              data-testid="program-stdin"
              className="program-output terminal-inline-input"
              type="text"
              dir="ltr"
              role="textbox"
              aria-label="إدخال قيمة للبرنامج"
              aria-describedby={`${inputId}-hint`}
              aria-keyshortcuts="Enter Control+Enter"
              placeholder="اكتب القيمة ثم اضغط Enter"
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="send"
              size={Math.min(40, Math.max(12, Array.from(input).length + 1))}
              value={input}
              disabled={actionsLocked || isSubmitting}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              onChange={(event) => onInput(event.target.value)}
              onKeyDown={handleKeyDown}
              onCompositionStart={() => { composingRef.current = true; }}
              onCompositionEnd={() => { composingRef.current = false; }}
            />
            {canSubmit && isFocused && <span className="terminal-inline-caret" aria-hidden="true" />}
            <small id={`${inputId}-hint`} className="sr-only">اكتب المدخل ثم اضغط Enter.</small>
          </span>
        )}
      </pre>
      <div className="stdin-entry terminal-run-actions">
        {(running || timedOut) && onCancel && (
          <button type="button" className="terminal-cancel-button" data-cancel-session onClick={() => {
            runEpoch.current += 1;
            onCancel();
            composingRef.current = false;
            submittingRef.current = false;
            setIsSubmitting(false);
            queueMicrotask(() => outputRef.current?.focus({ preventScroll: true }));
          }} aria-label="إيقاف التنفيذ">إيقاف</button>
        )}
      </div>
    </div>
  );
}
