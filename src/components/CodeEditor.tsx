import {
  forwardRef,
  memo,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  drawSelection,
  rectangularSelection,
  Decoration,
  type DecorationSet,
  WidgetType,
} from '@codemirror/view';
import {
  Annotation,
  Compartment,
  EditorState,
  StateEffect,
  StateField,
  type Extension,
  Transaction,
} from '@codemirror/state';
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  undo,
} from '@codemirror/commands';
import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
} from '@codemirror/autocomplete';
import { cpp } from '@codemirror/lang-cpp';
import {
  bracketMatching,
  foldGutter,
  HighlightStyle,
  indentOnInput,
  syntaxHighlighting,
} from '@codemirror/language';
import { tags } from '@lezer/highlight';
import { highlightSelectionMatches, searchKeymap } from '@codemirror/search';
import type { CodeRange } from '../types/scene';
import type { EditorSelection } from '../engine/LiveSnapshot';
import { codeRangeToOffsets, findAnchorOffsets, lineColumnToOffset } from '../engine/ranges';

export interface CodeEditorHandle {
  getCode: () => string;
  getSelection: () => EditorSelection;
  setCode: (code: string, mode?: 'instant' | 'typewriter') => Promise<void>;
  editRange: (range: CodeRange, text: string) => void;
  insertAt: (line: number, text: string) => void;
  deleteRange: (range: CodeRange) => void;
  clear: () => void;
  setEditable: (editable: boolean) => void;
  highlightRange: (range: CodeRange) => void;
  highlightText: (anchor: string, line?: number, style?: CodeRange['style']) => void;
  clearHighlights: () => void;
  blur: (range?: CodeRange) => void;
  unblur: () => void;
  annotate: (range: CodeRange, label: string) => void;
  lockRanges: (ranges: CodeRange[]) => void;
  unlockRanges: () => void;
  insertSymbol: (symbol: string) => void;
  undo: () => void;
  focus: () => void;
  scrollSelectionIntoView: (visibleBottom?: number) => void;
  showGhost: (range: CodeRange, text: string) => void;
  clearGhost: () => void;
  setLineSelectEnabled: (enabled: boolean) => void;
}

interface CodeEditorProps {
  initialCode: string;
  onChange: (code: string) => void;
  onStudentEdit: (change?: { inserted: number; deleted: number }) => void;
  onRun: () => void;
  onSelectionChange?: (selection: EditorSelection) => void;
  onLineSelect?: (line: number) => void;
  onGhostDecision?: (accepted: boolean) => void;
  readOnly?: boolean;
}

interface HighlightSpec {
  from: number;
  to: number;
  style?: CodeRange['style'];
}

const teacherEdit = Annotation.define<boolean>();
const highlightEffect = StateEffect.define<HighlightSpec[]>();
const blurEffect = StateEffect.define<HighlightSpec[]>();
const annotationEffect = StateEffect.define<{ from: number; to: number; label: string } | null>();
const lockEffect = StateEffect.define<Array<{ from: number; to: number }>>();
const ghostEffect = StateEffect.define<{ from: number; text: string; onDecision: (accepted: boolean) => void } | null>();

const highlightField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(decorations, transaction) {
    decorations = decorations.map(transaction.changes);
    for (const effect of transaction.effects) {
      if (effect.is(highlightEffect)) {
        decorations = Decoration.set(effect.value.map((range) =>
          Decoration.mark({
            class: `cm-teacher-highlight cm-teacher-${range.style ?? 'glow'}`,
            attributes: { 'aria-label': 'الجزء الذي يشير إليه رامز' },
          }).range(range.from, Math.max(range.from, range.to)),
        ));
      }
    }
    return decorations;
  },
  provide: (field) => EditorView.decorations.from(field),
});

const blurField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(decorations, transaction) {
    decorations = decorations.map(transaction.changes);
    for (const effect of transaction.effects) {
      if (effect.is(blurEffect)) {
        decorations = Decoration.set(effect.value.map((range) =>
          Decoration.mark({ class: 'cm-blurred-text' }).range(range.from, range.to),
        ));
      }
    }
    return decorations;
  },
  provide: (field) => EditorView.decorations.from(field),
});

class TeacherLabelWidget extends WidgetType {
  constructor(readonly label: string) {
    super();
  }

  eq(other: TeacherLabelWidget) {
    return other.label === this.label;
  }

  toDOM() {
    const element = document.createElement('span');
    element.className = 'cm-teacher-label';
    element.textContent = this.label;
    element.dir = 'rtl';
    return element;
  }
}

const annotationField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(decorations, transaction) {
    decorations = decorations.map(transaction.changes);
    for (const effect of transaction.effects) {
      if (effect.is(annotationEffect)) {
        const value = effect.value;
        decorations = value
          ? Decoration.set([
              Decoration.widget({
                widget: new TeacherLabelWidget(value.label),
                side: 1,
              }).range(value.to),
            ])
          : Decoration.none;
      }
    }
    return decorations;
  },
  provide: (field) => EditorView.decorations.from(field),
});

const lockField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(decorations, transaction) {
    decorations = decorations.map(transaction.changes);
    for (const effect of transaction.effects) {
      if (effect.is(lockEffect)) {
        decorations = Decoration.set(effect.value.map((range) =>
          Decoration.mark({ class: 'cm-locked-range' }).range(range.from, range.to),
        ));
      }
    }
    return decorations;
  },
  provide: (field) => EditorView.decorations.from(field),
});

const lockedRangeFilter = EditorState.transactionFilter.of((transaction) => {
  if (!transaction.docChanged || transaction.annotation(teacherEdit)) return transaction;
  const locks = transaction.startState.field(lockField, false);
  if (!locks || locks.size === 0) return transaction;
  let blocked = false;
  transaction.changes.iterChangedRanges((from, to) => {
    if (blocked) return;
    locks.between(from, to, (lockFrom, lockTo) => {
      const overlaps = from === to
        ? from > lockFrom && from < lockTo
        : from < lockTo && to > lockFrom;
      if (overlaps || (from === lockFrom && to === lockTo && from !== to)) blocked = true;
    });
  });
  return blocked ? [] : transaction;
});

class GhostCodeWidget extends WidgetType {
  constructor(readonly text: string, readonly onDecision: (accepted: boolean) => void) {
    super();
  }

  eq(other: GhostCodeWidget) {
    return other.text === this.text;
  }

  toDOM() {
    const wrapper = document.createElement('span');
    wrapper.className = 'cm-ghost-code';
    wrapper.setAttribute('aria-label', 'اقتراح رامز الشبحي');
    const code = document.createElement('code');
    code.textContent = this.text;
    code.dir = 'ltr';
    const accept = document.createElement('button');
    accept.type = 'button';
    accept.textContent = 'طبّق الاقتراح';
    accept.className = 'cm-ghost-accept';
    accept.setAttribute('aria-label', 'طبّق الاقتراح مع إمكانية التراجع');
    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.textContent = 'سأكتبه بنفسي';
    dismiss.className = 'cm-ghost-dismiss';
    for (const [button, accepted] of [[accept, true], [dismiss, false]] as const) {
      button.addEventListener('mousedown', (event) => event.preventDefault());
      button.addEventListener('click', (event) => {
        event.preventDefault();
        this.onDecision(accepted);
      });
    }
    wrapper.append(code, accept, dismiss);
    return wrapper;
  }
}

const ghostField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(decorations, transaction) {
    decorations = decorations.map(transaction.changes);
    for (const effect of transaction.effects) {
      if (effect.is(ghostEffect)) {
        const value = effect.value;
        decorations = value ? Decoration.set([
          Decoration.widget({ widget: new GhostCodeWidget(value.text, value.onDecision), side: 1 }).range(value.from),
        ]) : Decoration.none;
      }
    }
    return decorations;
  },
  provide: (field) => EditorView.decorations.from(field),
});

const editableCompartment = new Compartment();
const readOnlyCompartment = new Compartment();

const codeHighlightStyle = HighlightStyle.define([
  { tag: tags.keyword, color: 'var(--code-keyword)' },
  { tag: [tags.string, tags.special(tags.string)], color: 'var(--code-string)' },
  { tag: [tags.number, tags.bool, tags.null], color: 'var(--code-number)' },
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: 'var(--code-comment)', fontStyle: 'italic' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: 'var(--code-function)' },
  { tag: [tags.operator, tags.punctuation, tags.bracket], color: 'var(--code-operator)' },
  { tag: [tags.typeName, tags.className], color: 'var(--code-keyword)' },
  { tag: tags.definition(tags.variableName), color: 'var(--editor-text)' },
]);

const editorTheme = EditorView.theme({
  '&': {
    height: '100%',
    backgroundColor: 'var(--editor-bg)',
    color: 'var(--editor-text)',
    fontSize: 'var(--font-code-size)',
    direction: 'ltr',
  },
  '.cm-content': {
    fontFamily: 'var(--font-code)',
    padding: '22px 0 80px',
    caretColor: 'var(--info)',
    lineHeight: 'var(--leading-code)',
  },
  '.cm-line': { padding: '0 20px 0 12px' },
  '.cm-gutters': {
    backgroundColor: 'var(--editor-gutter)',
    color: 'var(--code-comment)',
    border: 'none',
    paddingLeft: '8px',
  },
  '.cm-activeLine': { backgroundColor: 'var(--editor-active-line)' },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--text-muted)' },
  '.cm-cursor': { borderLeftColor: 'var(--info)', borderLeftWidth: '2px' },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': {
    backgroundColor: 'var(--editor-selection) !important',
  },
  '.cm-gutterElement': { padding: '0 8px 0 12px' },
  '.cm-foldPlaceholder': { backgroundColor: 'var(--surface-2)', border: 'none', color: 'var(--text-muted)' },
  '.cm-tooltip': { backgroundColor: 'var(--surface-raised)', border: '1px solid var(--border)' },
  '.cm-panels': { backgroundColor: 'var(--surface)', color: 'var(--editor-text)' },
}, { dark: true });

function readSelection(view: EditorView): EditorSelection {
  const selection = view.state.selection.main;
  const line = view.state.doc.lineAt(selection.head);
  return {
    line: line.number,
    column: selection.head - line.from + 1,
    from: selection.from,
    to: selection.to,
    selectedText: view.state.doc.sliceString(selection.from, selection.to),
  };
}

const CodeEditor = forwardRef<CodeEditorHandle, CodeEditorProps>(function CodeEditor(
  { initialCode, onChange, onStudentEdit, onRun, onSelectionChange, onLineSelect, onGhostDecision, readOnly = false },
  forwardedRef,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView>();
  const typingGeneration = useRef(0);
  const lineSelectEnabledRef = useRef(false);
  const callbacksRef = useRef({ onChange, onStudentEdit, onRun, onSelectionChange, onLineSelect, onGhostDecision });
  callbacksRef.current = { onChange, onStudentEdit, onRun, onSelectionChange, onLineSelect, onGhostDecision };

  useEffect(() => {
    if (!containerRef.current) return;
    const runKeymap = {
      key: 'Mod-Enter',
      run: () => {
        callbacksRef.current.onRun();
        return true;
      },
    };

    const extensions: Extension[] = [
      lineNumbers(),
      foldGutter({ openText: '⌄', closedText: '›' }),
      highlightActiveLineGutter(),
      highlightActiveLine(),
      history(),
      drawSelection(),
      rectangularSelection(),
      indentOnInput(),
      bracketMatching(),
      closeBrackets(),
      autocompletion(),
      highlightSelectionMatches(),
      cpp(),
      syntaxHighlighting(codeHighlightStyle, { fallback: true }),
      editableCompartment.of(EditorView.editable.of(!readOnly)),
      readOnlyCompartment.of(EditorState.readOnly.of(readOnly)),
      keymap.of([
        runKeymap,
        ...closeBracketsKeymap,
        ...defaultKeymap,
        ...searchKeymap,
        ...historyKeymap,
        ...completionKeymap,
        indentWithTab,
      ]),
      highlightField,
      blurField,
      annotationField,
      lockField,
      ghostField,
      lockedRangeFilter,
      editorTheme,
      EditorView.lineWrapping,
      EditorView.contentAttributes.of({ 'aria-label': 'محرر كود C++', dir: 'ltr' }),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          callbacksRef.current.onChange(update.state.doc.toString());
          const isTeacherEdit = update.transactions.some((transaction) => transaction.annotation(teacherEdit));
          if (!isTeacherEdit) {
            let insertedCount = 0;
            let deletedCount = 0;
            update.changes.iterChanges((_fromA, toA, _fromB, _toB, inserted) => {
              insertedCount += inserted.toString().length;
              deletedCount += toA - _fromA;
            });
            callbacksRef.current.onStudentEdit({ inserted: insertedCount, deleted: deletedCount });
          }
        }
        if (update.selectionSet || update.docChanged) callbacksRef.current.onSelectionChange?.(readSelection(update.view));
      }),
    ];

    const view = new EditorView({
      state: EditorState.create({ doc: initialCode, extensions }),
      parent: containerRef.current,
    });
    viewRef.current = view;
    const handleLineClick = (event: MouseEvent) => {
      if (!lineSelectEnabledRef.current) return;
      const target = event.target as HTMLElement;
      const gutter = target.closest('.cm-lineNumbers .cm-gutterElement');
      if (!gutter) return;
      const lineNumber = Number(gutter.textContent?.trim());
      if (!Number.isInteger(lineNumber) || lineNumber <= 0) return;
      event.preventDefault();
      callbacksRef.current.onLineSelect?.(lineNumber);
    };
    view.dom.addEventListener('mousedown', handleLineClick);
    return () => {
      view.dom.removeEventListener('mousedown', handleLineClick);
      typingGeneration.current += 1;
      view.destroy();
      viewRef.current = undefined;
    };
    // The editor is created once; all subsequent changes use its command API.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useImperativeHandle(forwardedRef, () => ({
    getCode: () => viewRef.current?.state.doc.toString() ?? '',
    getSelection: () => viewRef.current ? readSelection(viewRef.current) : { line: 1, column: 1, from: 0, to: 0, selectedText: '' },
    setCode: async (code, mode = 'instant') => {
      const view = viewRef.current;
      if (!view) return;
      const generation = ++typingGeneration.current;
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (mode === 'instant' || reduceMotion) {
        const selection = view.state.selection.main;
        const scrollTop = view.scrollDOM.scrollTop;
        const scrollLeft = view.scrollDOM.scrollLeft;
        view.dispatch({
          changes: { from: 0, to: view.state.doc.length, insert: code },
          selection: { anchor: Math.min(selection.head, code.length) },
          annotations: teacherEdit.of(true),
        });
        view.scrollDOM.scrollTop = scrollTop;
        view.scrollDOM.scrollLeft = scrollLeft;
        return;
      }

      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: '' },
        annotations: [teacherEdit.of(true), Transaction.addToHistory.of(true)],
      });
      for (let index = 0; index < code.length; index += 1) {
        if (generation !== typingGeneration.current || !viewRef.current) return;
        view.dispatch({
          changes: { from: view.state.doc.length, insert: code[index] },
          selection: { anchor: index + 1 },
          annotations: [teacherEdit.of(true), Transaction.addToHistory.of(false)],
          scrollIntoView: true,
        });
        const pause = /[.;{}\n]/.test(code[index]) ? 36 : 20;
        await new Promise((resolve) => setTimeout(resolve, pause));
      }
    },
    editRange: (range, text) => {
      const view = viewRef.current;
      if (!view) return;
      const offsets = codeRangeToOffsets(view.state.doc.toString(), range);
      if (!offsets) return;
      view.dispatch({ changes: { ...offsets, insert: text }, annotations: teacherEdit.of(true) });
    },
    insertAt: (line, text) => {
      const view = viewRef.current;
      if (!view) return;
      const offset = lineColumnToOffset(view.state.doc.toString(), line, 1);
      if (offset === null) return;
      view.dispatch({
        changes: { from: offset, insert: text.endsWith('\n') ? text : `${text}\n` },
        annotations: teacherEdit.of(true),
      });
    },
    deleteRange: (range) => {
      const view = viewRef.current;
      if (!view) return;
      const offsets = codeRangeToOffsets(view.state.doc.toString(), range);
      if (!offsets) return;
      view.dispatch({ changes: { ...offsets, insert: '' }, annotations: teacherEdit.of(true) });
    },
    clear: () => {
      const view = viewRef.current;
      if (!view) return;
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: '' },
        annotations: teacherEdit.of(true),
      });
    },
    setEditable: (editable) => {
      viewRef.current?.dispatch({
        effects: [
          editableCompartment.reconfigure(EditorView.editable.of(editable)),
          readOnlyCompartment.reconfigure(EditorState.readOnly.of(!editable)),
        ],
      });
    },
    highlightRange: (range) => {
      const view = viewRef.current;
      if (!view) return;
      const offsets = codeRangeToOffsets(view.state.doc.toString(), range);
      if (!offsets) return;
      view.dispatch({ effects: [
        highlightEffect.of([{ ...offsets, style: range.style }]),
        annotationEffect.of(null),
      ] });
      view.dispatch({ effects: EditorView.scrollIntoView(offsets.from, { y: 'center' }) });
    },
    highlightText: (anchor, line, style = 'glow') => {
      const view = viewRef.current;
      if (!view) return;
      const offsets = findAnchorOffsets(view.state.doc.toString(), anchor, line);
      if (!offsets) return;
      view.dispatch({ effects: [
        highlightEffect.of([{ ...offsets, style }]),
        annotationEffect.of(null),
      ] });
      view.dispatch({ effects: EditorView.scrollIntoView(offsets.from, { y: 'center' }) });
    },
    clearHighlights: () => {
      viewRef.current?.dispatch({ effects: [highlightEffect.of([]), annotationEffect.of(null)] });
    },
    blur: (range) => {
      const view = viewRef.current;
      if (!view) return;
      if (!range) {
        view.dom.classList.add('cm-whole-editor-blurred');
        return;
      }
      const offsets = codeRangeToOffsets(view.state.doc.toString(), range);
      if (offsets) view.dispatch({ effects: blurEffect.of([offsets]) });
    },
    unblur: () => {
      const view = viewRef.current;
      if (!view) return;
      view.dom.classList.remove('cm-whole-editor-blurred');
      view.dispatch({ effects: blurEffect.of([]) });
    },
    annotate: (range, label) => {
      const view = viewRef.current;
      if (!view) return;
      const offsets = codeRangeToOffsets(view.state.doc.toString(), range);
      if (offsets) view.dispatch({ effects: annotationEffect.of({ ...offsets, label }) });
    },
    lockRanges: (ranges) => {
      const view = viewRef.current;
      if (!view) return;
      const code = view.state.doc.toString();
      const offsets = ranges.map((range) => codeRangeToOffsets(code, range))
        .filter((range): range is { from: number; to: number } => Boolean(range));
      view.dispatch({ effects: lockEffect.of(offsets) });
    },
    unlockRanges: () => viewRef.current?.dispatch({ effects: lockEffect.of([]) }),
    insertSymbol: (symbol) => {
      const view = viewRef.current;
      if (!view || !view.state.facet(EditorView.editable)) return;
      const selection = view.state.selection.main;
      view.dispatch({
        changes: { from: selection.from, to: selection.to, insert: symbol },
        selection: { anchor: selection.from + symbol.length },
        scrollIntoView: true,
      });
      view.focus();
    },
    undo: () => {
      if (viewRef.current) undo(viewRef.current);
    },
    focus: () => viewRef.current?.focus(),
    showGhost: (range, text) => {
      const view = viewRef.current;
      if (!view) return;
      const offsets = codeRangeToOffsets(view.state.doc.toString(), range);
      if (!offsets) return;
      view.dispatch({ effects: ghostEffect.of({ from: offsets.from, text, onDecision: (accepted) => callbacksRef.current.onGhostDecision?.(accepted) }) });
    },
    clearGhost: () => viewRef.current?.dispatch({ effects: ghostEffect.of(null) }),
    setLineSelectEnabled: (enabled) => {
      lineSelectEnabledRef.current = enabled;
      viewRef.current?.dom.classList.toggle('cm-line-select-enabled', enabled);
    },
    scrollSelectionIntoView: (visibleBottom) => {
      const view = viewRef.current;
      if (!view) return;
      const head = view.state.selection.main.head;
      view.dispatch({ effects: EditorView.scrollIntoView(head, { y: 'nearest' }) });
      if (visibleBottom === undefined) return;
      requestAnimationFrame(() => {
        const coordinates = view.coordsAtPos(head);
        if (!coordinates) return;
        const safeBottom = visibleBottom - 16;
        if (coordinates.bottom > safeBottom) {
          view.scrollDOM.scrollTop += coordinates.bottom - safeBottom + 16;
        }
      });
    },
  }), []);

  return <div ref={containerRef} className="code-editor-host" dir="ltr" data-testid="code-editor" />;
});

export default memo(CodeEditor);
