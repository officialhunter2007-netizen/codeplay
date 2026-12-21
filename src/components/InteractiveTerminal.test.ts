import { act, createElement, useState, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import InteractiveTerminal, { type InteractiveTerminalProps } from './InteractiveTerminal';
import OutputPanel, { type OutputPanelProps } from './OutputPanel';
import type { ExecutionResult } from '../types/scene';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type ControlledTerminalProps = Omit<InteractiveTerminalProps, 'input' | 'onInput'> & {
  initialInput?: string;
  onInput?: (value: string) => void;
};

function ControlledTerminal({ initialInput = '', ...props }: ControlledTerminalProps) {
  const [input, setInput] = useState(initialInput);
  return createElement(InteractiveTerminal, {
    ...props,
    input,
    onInput: (value) => {
      setInput(value);
      props.onInput?.(value);
    },
  });
}

function result(overrides: Partial<ExecutionResult> = {}): ExecutionResult {
  return {
    ok: true,
    stdout: '',
    stderr: '',
    compileOutput: '',
    exitCode: 0,
    timedOut: false,
    durationMs: 10,
    ...overrides,
  };
}

describe('InteractiveTerminal', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.restoreAllMocks();
  });

  const render = (element: ReactElement) => {
    act(() => root.render(element));
  };

  const terminal = (overrides: Partial<ControlledTerminalProps> = {}) => createElement(ControlledTerminal, {
    output: '',
    running: true,
    awaitingInput: true,
    onSubmit: vi.fn(),
    onRun: vi.fn(),
    ...overrides,
  });

  const panel = (overrides: Partial<OutputPanelProps> = {}) => createElement(OutputPanel, {
    result: null,
    running: false,
    stdin: '',
    showInput: true,
    blurred: false,
    highlighted: false,
    onStdin: vi.fn(),
    onRun: vi.fn(),
    onClear: vi.fn(),
    onUnblur: vi.fn(),
    ...overrides,
  });

  const changeValue = (input: HTMLInputElement, value: string) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    if (!setter) throw new Error('Input value setter is unavailable');
    act(() => {
      setter.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  };

  const pressEnter = async (input: HTMLInputElement, ctrlKey = false) => {
    await act(async () => {
      input.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'Enter',
        ctrlKey,
        bubbles: true,
        cancelable: true,
      }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  };

  it('keeps the prompt and inline input on one LTR terminal line only while awaiting input', () => {
    const onRun = vi.fn();
    render(terminal({ output: 'الاسم:  ', onRun }));

    const output = host.querySelector<HTMLElement>('[data-terminal-output]')!;
    const input = host.querySelector<HTMLInputElement>('[data-testid="program-stdin"]')!;
    const pre = input.closest('pre');
    expect(output.textContent).toBe('الاسم:  ');
    expect(pre?.dir).toBe('ltr');
    expect(pre?.contains(output)).toBe(true);
    expect(output.nextElementSibling?.contains(input)).toBe(true);
    expect(input.getAttribute('role')).toBe('textbox');
    expect(input.getAttribute('aria-label')).toBe('إدخال قيمة للبرنامج');
    expect(input.placeholder).toContain('Enter');
    expect(output.getAttribute('aria-live')).toBe('polite');
    expect(host.querySelectorAll('.terminal-inline-caret')).toHaveLength(1);
    expect(host.querySelector('[data-awaiting-input]')?.getAttribute('data-awaiting-input')).toBe('true');
    expect(host.querySelectorAll('[data-testid="program-stdin"]')).toHaveLength(1);

    render(terminal({ output: 'الاسم:  ', running: false, awaitingInput: false, onRun }));
    expect(host.querySelector('[data-testid="program-stdin"]')).toBeNull();
    expect(host.querySelector('.terminal-inline-caret')).toBeNull();
    expect(host.querySelector('[data-awaiting-input]')?.getAttribute('data-awaiting-input')).toBe('false');

    expect(host.querySelector('[data-testid="terminal-run"]')).toBeNull();
    expect(onRun).not.toHaveBeenCalled();
  });

  it('shows cancel only while running or timed out and calls onCancel', () => {
    const onCancel = vi.fn();
    render(terminal({ output: 'working…', running: true, onCancel }));
    const cancel = host.querySelector<HTMLButtonElement>('[data-cancel-session]')!;
    expect(cancel).not.toBeNull();
    expect(cancel.textContent).toBe('إيقاف');

    act(() => cancel.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(onCancel).toHaveBeenCalledTimes(1);

    render(terminal({ output: 'working…', running: false, onCancel }));
    expect(host.querySelector('[data-cancel-session]')).toBeNull();
  });

  it('trims only edges, echoes before later output on the prompt line, and restores focus', async () => {
    const onInput = vi.fn();
    const onSubmit = vi.fn();
    render(terminal({ output: 'Name: ', onInput, onSubmit }));

    const input = host.querySelector<HTMLInputElement>('[data-testid="program-stdin"]')!;
    changeValue(input, '  Ada Lovelace  ');
    input.focus();
    await pressEnter(input);

    expect(onInput).toHaveBeenLastCalledWith('Ada Lovelace');
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(host.querySelector('.terminal-echo')?.textContent).toBe('Ada Lovelace');
    expect(host.querySelector('[data-terminal-output]')?.textContent).toBe('Name: Ada Lovelace\n');
    expect(document.activeElement).toBe(input);

    render(terminal({ output: 'Name: Hello Ada Lovelace', onInput, onSubmit }));
    expect(host.querySelector('[data-terminal-output]')?.textContent)
      .toBe('Name: Ada Lovelace\nHello Ada Lovelace');
    expect(host.querySelector('.terminal-echo')?.textContent).toBe('Ada Lovelace');
    expect(document.activeElement).toBe(input);
  });

  it('supports Ctrl+Enter and never submits a whitespace-only value', async () => {
    const onInput = vi.fn();
    const onSubmit = vi.fn();
    render(terminal({ output: '> ', initialInput: '  ليان  ', onInput, onSubmit }));

    const input = host.querySelector<HTMLInputElement>('[data-testid="program-stdin"]')!;
    await pressEnter(input, true);
    expect(onInput).toHaveBeenLastCalledWith('ليان');
    expect(onSubmit).toHaveBeenCalledTimes(1);

    changeValue(input, ' \t  ');
    await pressEnter(input);
    await pressEnter(input, true);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(host.querySelectorAll('.terminal-echo')).toHaveLength(1);
  });

  it('does not submit during IME composition, then accepts Enter after composition ends', async () => {
    const onInput = vi.fn();
    const onSubmit = vi.fn();
    render(terminal({ output: 'الاسم: ', initialInput: '  سارة  ', onInput, onSubmit }));

    const input = host.querySelector<HTMLInputElement>('[data-testid="program-stdin"]')!;
    act(() => {
      input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, data: 'س' }));
    });
    await pressEnter(input);
    await pressEnter(input, true);

    expect(onInput).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(host.querySelector('.terminal-echo')).toBeNull();

    act(() => {
      input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: 'سارة' }));
    });
    await pressEnter(input);
    expect(onInput).toHaveBeenLastCalledWith('سارة');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('re-enables the input after a rejected submission without leaving a stale echo', async () => {
    const onInput = vi.fn();
    const onSubmit = vi.fn(async () => false);
    render(terminal({ output: 'Name: ', initialInput: '  Ada  ', onInput, onSubmit }));

    const input = host.querySelector<HTMLInputElement>('[data-testid="program-stdin"]')!;
    await pressEnter(input);

    expect(onInput).toHaveBeenLastCalledWith('Ada');
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(input.disabled).toBe(false);
    expect(input.value).toBe('Ada');
    expect(host.querySelector('.terminal-echo')).toBeNull();
  });

  it('drops a pending echo when a new run starts before submission resolves', async () => {
    let resolveSubmission!: (accepted: boolean) => void;
    const onSubmit = vi.fn(() => new Promise<boolean>((resolve) => { resolveSubmission = resolve; }));
    const onRun = vi.fn();
    render(terminal({ output: 'Name: ', onSubmit, onRun }));

    const input = host.querySelector<HTMLInputElement>('[data-testid="program-stdin"]')!;
    changeValue(input, 'Ada');
    await pressEnter(input);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(host.querySelector('.terminal-echo')).toBeNull();

    render(terminal({ output: 'Name: ', running: false, awaitingInput: false, onSubmit, onRun }));
    render(terminal({ output: 'Name: ', running: true, awaitingInput: true, onSubmit, onRun }));
    expect(onRun).not.toHaveBeenCalled();

    await act(async () => {
      resolveSubmission(true);
      await Promise.resolve();
    });
    expect(host.querySelector('.terminal-echo')).toBeNull();
    expect(host.querySelector('[data-terminal-output]')?.textContent).toBe('Name: ');
  });

  it('keeps the result panel a pure terminal with one inline input and no comparison graphics', () => {
    const execution = result({ stdout: 'actual\n' });
    const interactive = { awaitingInput: true, onSubmit: vi.fn() };
    const shared = { result: execution, stdin: 'Ali' };
    render(panel({ ...shared, interactive }));

    expect(host.querySelectorAll('[data-testid="program-stdin"]')).toHaveLength(1);
    expect(host.querySelector('[data-testid="program-stdin"]')?.tagName).toBe('INPUT');
    expect(host.querySelector('textarea[data-testid="program-stdin"]')).toBeNull();
    expect(host.querySelector('.stdin-panel')).toBeNull();
    expect(host.querySelector('[data-terminal-output]')).not.toBeNull();
    expect(host.querySelector('[data-target-output]')).toBeNull();
    expect(host.querySelector('.output-diagram')).toBeNull();
    expect(host.querySelector('[data-output-diff]')).toBeNull();

    render(panel(shared));
    expect(host.querySelectorAll('[data-testid="program-stdin"]')).toHaveLength(1);
    expect(host.querySelector('[data-testid="program-stdin"]')?.tagName).toBe('TEXTAREA');
    expect(host.querySelector('[data-terminal-output]')).toBeNull();
    expect(host.querySelector('[data-target-output]')).toBeNull();
    expect(host.querySelector('[data-output-diff]')).toBeNull();
  });

  it('shows one raw compiler output from stderr and classifies the missing quote correctly', () => {
    const execution = result({
      ok: false,
      compileOutput: '',
      stderr: 'main.cpp.cpp:5:13: error: missing terminating " character\nmain.cpp.cpp:6:5: error: expected primary-expression before \'return\'',
      exitCode: 1,
    });
    render(panel({ result: execution }));

    const output = host.querySelectorAll('.output-panel .program-output');
    expect(output).toHaveLength(0);
    const errorContent = host.querySelector('.compile-error-content');
    expect(errorContent?.textContent).toContain('علامة تنصيص');
    expect(errorContent?.textContent).not.toContain('فاصلة منقوطة');
    expect(errorContent?.textContent).not.toContain('missing terminating');
    const details = host.querySelector<HTMLDetailsElement>('[data-technical-details]');
    expect(details).not.toBeNull();
    expect(details?.open).toBe(false);
    expect(details?.querySelector('summary')?.textContent).toContain('تفاصيل تقنية');
    expect(details?.querySelector('.technical-output')?.textContent).toContain('main.cpp:5:13: error: missing terminating " character');
    expect(details?.textContent).not.toContain('main.cpp.cpp');
  });

  it('uses the exact TeacherDecision diagnostic when provided instead of friendlyCompileError', () => {
    const execution = result({ ok: false, compileOutput: 'main.cpp:5:13: error: missing terminating " character', stderr: '', exitCode: 1 });
    const message = 'رسالة موحدة من قرار المعلم. أصلحه ثم شغّل.';
    render(panel({ result: execution, diagnostic: { line: 5, message } }));
    const errorContent = host.querySelector('.compile-error-content');
    expect(errorContent?.getAttribute('data-diagnostic-source')).toBe('teacher-decision');
    expect(errorContent?.getAttribute('data-diagnostic-message')).toBe(message);
    expect(errorContent?.textContent).toBe('فيه خطأ في السطر 5.');
    expect(errorContent?.textContent).not.toContain(message);
    expect(errorContent?.textContent).not.toContain('علامة تنصيص واحدة');
  });

  it('uses a generic short panel status when a TeacherDecision has no line', () => {
    const execution = result({ ok: false, compileOutput: 'main.cpp:5:13: error: missing terminating " character', stderr: '', exitCode: 1 });
    const message = 'رسالة المعلم الكاملة بدون رقم سطر محدد.';
    render(panel({ result: execution, diagnostic: { line: null, message } }));
    const errorContent = host.querySelector('.compile-error-content');
    expect(errorContent?.getAttribute('data-diagnostic-source')).toBe('teacher-decision');
    expect(errorContent?.getAttribute('data-diagnostic-message')).toBe(message);
    expect(errorContent?.textContent).toBe('فيه خطأ يحتاج إلى مراجعة.');
    expect(host.querySelector<HTMLDetailsElement>('[data-technical-details]')?.open).toBe(false);
  });

  it('in model-only mode shows the model annotation or a neutral message instead of legacy compiler diagnosis', () => {
    const execution = result({ ok: false, compileOutput: 'main.cpp:5:13: error: missing terminating " character', stderr: '', exitCode: 1 });
    render(panel({ result: execution, modelOnly: true, diagnostic: { line: 5, message: 'راجع السطر 5: علامة تنصيص زائدة داخل الاسم.' } }));
    let errorContent = host.querySelector('.compile-error-content');
    expect(errorContent?.getAttribute('data-diagnostic-source')).toBe('model');
    expect(errorContent?.textContent).toBe('راجع السطر 5: علامة تنصيص زائدة داخل الاسم.');
    expect(errorContent?.textContent).not.toContain('علامة تنصيص واحدة على الأقل');

    render(panel({ result: execution, modelOnly: true, diagnostic: null }));
    errorContent = host.querySelector('.compile-error-content');
    expect(errorContent?.textContent).toBe('البرنامج لم يعمل بعد. راجع شرح المعلم في المحادثة ثم صحّح الكود.');
    expect(errorContent?.textContent).not.toContain('علامة تنصيص واحدة على الأقل');
  });

  it('translates a real crash signal without exposing system terminology', () => {
    render(panel({ result: result({ ok: false, signal: 'SIGFPE', stdout: 'قبل القسمة\n', stderr: 'terminate called after SIGFPE', exitCode: null }) }));
    const text = host.textContent ?? '';
    expect(text).toContain('البرنامج توقف');
    expect(text).not.toContain('SIGFPE');
    expect(text).not.toContain('terminate called');
    expect(host.querySelector('.program-output')).not.toBeNull();

    render(panel({ result: result({
      ok: false, signal: 'SIGABRT', timedOut: true, stdout: 'partial\n', stderr: 'terminate called', error: 'Process SIGABRT', exitCode: 134,
    }) }));
    const timeoutText = host.textContent ?? '';
    expect(timeoutText).toContain('البرنامج توقف');
    expect(timeoutText).not.toContain('SIGABRT');
    expect(timeoutText).not.toContain('terminate called');
  });

  it('retains timeout, runtime errors, technical details, and both truncation controls', () => {
    const fullOutput = Array.from({ length: 201 }, (_, index) => `line ${index + 1}`).join('\n');
    const execution = result({
      ok: false,
      stdout: fullOutput,
      fullStdout: fullOutput,
      outputTotalLines: 201,
      outputTruncated: true,
      timedOut: true,
      error: 'تعذر الاتصال بالمنفذ',
      stderr: 'technical detail',
      exitCode: null,
    });
    render(panel({
      result: execution,
      interactive: { awaitingInput: false, onSubmit: vi.fn() },
    }));

    expect(host.querySelector('[data-output-timeout]')).not.toBeNull();
    expect(host.textContent).toContain('تعذر الاتصال بالمنفذ');
    expect(host.querySelector('[data-technical-details]')).not.toBeNull();
    expect(host.querySelector('[data-testid="output-truncation-bar"]')).not.toBeNull();
    expect(host.querySelector('[data-terminal-output]')?.textContent).toContain('line 1');
    expect(host.querySelector('[data-terminal-output]')?.textContent).not.toContain('line 201');
    expect(host.querySelector('textarea[data-testid="program-stdin"]')).toBeNull();

    const expand = host.querySelector<HTMLButtonElement>('.output-collapse-toggle')!;
    act(() => expand.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(host.querySelector('[data-terminal-output]')?.textContent).toContain('line 201');
    expect(host.querySelector('[data-output-character-truncated]')).not.toBeNull();
  });
});
