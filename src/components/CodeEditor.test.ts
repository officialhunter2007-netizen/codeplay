import { act, createElement, createRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CodeEditor, { type CodeEditorHandle } from './CodeEditor';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (typeof Range !== 'undefined' && !Range.prototype.getClientRects) {
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
}
if (typeof Range !== 'undefined' && !Range.prototype.getBoundingClientRect) {
  Range.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 0, 0);
}

const initialCode = 'int main() {\n    cout << "مرحبا" << endl;\n    return 0;\n}';
const insertionRange = { line: 2, from: 10, to: 12 };
const endlRange = { line: 2, from: 24, to: 28 };
const semicolonRange = { line: 2, from: 28, to: 29 };

describe('CodeEditor highlights', () => {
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
  });

  const renderEditor = (onChange = vi.fn(), code = initialCode) => {
    const ref = createRef<CodeEditorHandle>();
    act(() => {
      root.render(createElement(CodeEditor, {
        ref,
        initialCode: code,
        onChange,
        onStudentEdit: vi.fn(),
        onRun: vi.fn(),
      }));
    });
    if (!ref.current) throw new Error('CodeEditor handle is unavailable');
    return ref.current;
  };

  const highlightedText = () => Array.from(
    host.querySelectorAll<HTMLElement>('.cm-teacher-highlight'),
    (element) => element.textContent,
  );

  it('shows << and endl together, then replaces them with the next single range', () => {
    const editor = renderEditor();

    act(() => editor.highlightRanges([endlRange, insertionRange]));
    expect(highlightedText()).toEqual(['<<', 'endl']);

    act(() => editor.highlightRange({ line: 2, from: 5, to: 9 }));
    expect(highlightedText()).toEqual(['cout']);
  });

  it('keeps semicolon, <<, and endl mapped after a student edit until cleared explicitly', () => {
    const onChange = vi.fn();
    const editor = renderEditor(onChange);

    act(() => editor.highlightRanges([semicolonRange, endlRange, insertionRange]));
    act(() => editor.annotate({ line: 2, from: 5, to: 9 }, 'شرح'));
    expect(highlightedText()).toEqual(['<<', 'endl', ';']);

    act(() => editor.insertSymbol(' '));

    expect(onChange).toHaveBeenCalledWith(` ${initialCode}`, 'student');
    expect(editor.getCode()).toBe(` ${initialCode}`);
    expect(highlightedText()).toEqual(['<<', 'endl', ';']);
    expect(host.querySelector('[data-teacher-label]')?.textContent).toBe('شرح');

    act(() => editor.clearHighlights());
    expect(highlightedText()).toEqual([]);
    expect(host.querySelector('[data-teacher-label]')).toBeNull();
  });

  it('does not create or retain a highlight for a missing anchor', () => {
    const editor = renderEditor();

    act(() => editor.highlightRange(insertionRange));
    expect(highlightedText()).toEqual(['<<']);
    act(() => editor.highlightText('missing-anchor', 2));

    expect(highlightedText()).toEqual([]);
  });

  it('ignores invalid ranges and does not dispatch an empty highlight', () => {
    const editor = renderEditor();
    const invalidRange = { line: 99, from: 1, to: 2 };

    act(() => editor.highlightRanges([invalidRange]));
    expect(highlightedText()).toEqual([]);

    act(() => editor.highlightRanges([invalidRange, insertionRange]));
    expect(highlightedText()).toEqual(['<<']);

    act(() => editor.highlightRanges([invalidRange]));
    expect(highlightedText()).toEqual(['<<']);
  });

  it('applies multiple scoped edits in one teacher transaction without rewriting untouched lines', async () => {
    const broken = '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "عم"رو";;\n    Cout << "x";\n    return 0;\n}\n';
    const onChange = vi.fn();
    const editor = renderEditor(onChange, broken);

    await act(async () => {
      await editor.applyEdits([
        { line: 5, from: 13, to: 20, replacement: '"عمرو"' },
        { line: 6, from: 5, to: 9, replacement: 'cout' },
      ]);
    });

    const expected = broken
      .replace('cout << "عم"رو";;', 'cout << "عمرو";;')
      .replace('Cout << "x";', 'cout << "x";');
    expect(editor.getCode()).toBe(expected);
    expect(onChange).toHaveBeenCalledWith(expected, 'teacher');
    expect(editor.getCode()).toContain('#include <iostream>');
    expect(editor.getCode()).toContain('return 0;');

    act(() => editor.undo());
    expect(editor.getCode()).toBe(broken);
  });

  it('streams scoped edits character by character in typewriter mode', async () => {
    const broken = '#include <iostream>\nusing namespace std;\n\nint main() {\n    Cout << "x";\n    return 0;\n}\n';
    const onChange = vi.fn();
    const editor = renderEditor(onChange, broken);
    const expected = broken.replace('Cout', 'cout');
    let pending: Promise<void> = Promise.resolve();
    await act(async () => {
      pending = editor.applyEdits([{ line: 5, from: 5, to: 9, replacement: 'cout' }], 'typewriter');
      await new Promise((resolve) => setTimeout(resolve, 260));
      expect(editor.getCode()).not.toBe(broken);
      expect(editor.getCode()).not.toBe(expected);
      await pending;
    });
    expect(editor.getCode()).toBe(expected);
    expect(onChange).toHaveBeenCalledWith(expected, 'teacher');
  });

  it('rejects overlapping scoped edits without touching the document', async () => {
    const onChange = vi.fn();
    const editor = renderEditor(onChange);

    await act(async () => {
      await editor.applyEdits([
        { line: 2, from: 5, to: 12, replacement: 'x' },
        { line: 2, from: 10, to: 14, replacement: 'y' },
      ]);
    });

    expect(editor.getCode()).toBe(initialCode);
    expect(onChange).not.toHaveBeenCalled();
  });
});
