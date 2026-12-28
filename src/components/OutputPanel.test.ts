import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import OutputPanel from './OutputPanel';

const unfinished = { ok: false, stdout: 'Enter your name:\n', stderr: '', compileOutput: '', exitCode: null, timedOut: false, durationMs: 0 };
const render = (running: boolean) => renderToStaticMarkup(createElement(OutputPanel, {
  result: unfinished, running, stdin: '', blurred: false, highlighted: false,
  diagnostic: { message: 'خطأ من تشغيل سابق', line: 9 },
  interactive: { awaitingInput: running, onSubmit: () => {} },
  onStdin: () => {}, onRun: () => {}, onClear: () => {}, onUnblur: () => {},
}));

describe('OutputPanel', () => {
  it('shows no error while the program is still running and waiting for input', () => {
    expect(render(true)).not.toContain('فيه خطأ في السطر');
  });

  it('still shows the diagnosis of a finished failed run', () => {
    expect(render(false)).toContain('فيه خطأ في السطر 9');
  });
});
