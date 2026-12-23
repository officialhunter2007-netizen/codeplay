import {
  forwardRef,
  memo,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import { collectInvisibleCharacters } from '../teacher/ArabicGuard';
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
import { python } from '@codemirror/lang-python';
import {
  bracketMatching,
  HighlightStyle,
  indentOnInput,
  syntaxHighlighting,
} from '@codemirror/language';
import { tags } from '@lezer/highlight';
import { highlightSelectionMatches, searchKeymap } from '@codemirror/search';
import type { CodeRange, HighlightAnchor, ProgrammingLanguage } from '../types/scene';
import type { EditorSelection } from '../engine/LiveSnapshot';
import { codeRangeToOffsets, findAnchorOffsets, lineColumnToOffset } from '../engine/ranges';
import { logEvent } from '../engine/telemetry';

export interface EditorScopeEdit {
  line: number;
  from: number;
  to: number;
  replacement: string;
  endLine?: number;
}

export interface CodeEditorHandle {
  getCode: () => string;
  getSelection: () => EditorSelection;
  setCode: (code: string, mode?: 'instant' | 'typewriter') => Promise<void>;
  editRange: (range: CodeRange, text: string, mode?: 'instant' | 'typewriter') => Promise<void>;
  applyEdits: (edits: EditorScopeEdit[], mode?: 'instant' | 'typewriter') => Promise<void>;
  prepareEdit: (range: CodeRange) => void;
  cancelPreparation: () => void;
  insertAt: (line: number, text: string) => void;
  deleteRange: (range: CodeRange) => void;
  clear: () => void;
  setEditable: (editable: boolean) => void;
  highlightRange: (range: CodeRange) => void;
  highlightRanges: (ranges: CodeRange[], style?: CodeRange['style']) => void;
  highlightTexts: (anchors: HighlightAnchor[]) => void;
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
  setCodeView: (mode: 'full' | 'focus', focusLines?: number[]) => void;
}

interface CodeEditorProps {
  initialCode: string;
  language?: ProgrammingLanguage;
  onChange: (code: string, source: 'student' | 'teacher') => void;
  onStudentEdit: (change?: { inserted: number; deleted: number }) => void;
  onRun: () => void;
  onSelectionChange?: (selection: EditorSelection) => void;
  onGhostDecision?: (accepted: boolean) => void;
  onPasteNotice?: (count: number) => void;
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
const codeViewEffect = StateEffect.define<{ mode: 'full' | 'focus'; focusLines: number[] }>();

interface CodeViewState {
  mode: 'full' | 'focus';
  focusLines: number[];
  decorations: DecorationSet;
}

const codeViewField = StateField.define<CodeViewState>({
  create: () => ({ mode: 'full', focusLines: [], decorations: Decoration.none }),
  update(state, transaction) {
    let next = state;
    for (const effect of transaction.effects) {
      if (effect.is(codeViewEffect)) next = { ...next, mode: effect.value.mode, focusLines: effect.value.focusLines };
    }
    if (next !== state || transaction.docChanged) {
      const decorations: Array<ReturnType<Decoration['range']>> = [];
      const doc = transaction.newDoc;
      const focus = new Set(next.focusLines.filter((line) => Number.isInteger(line) && line >= 1 && line <= doc.lines));
      if (focus.size > 0) {
        for (let line = 1; line <= doc.lines; line += 1) {
          decorations.push(Decoration.line({ class: focus.has(line) ? 'cm-code-task-line' : 'cm-code-frame-dim' }).range(doc.line(line).from));
        }
      }
      return { ...next, decorations: Decoration.set(decorations, true) };
    }
    return state;
  },
  provide: (field) => EditorView.decorations.from(field, (state) => state.decorations),
});

class TeacherInsertionWidget extends WidgetType {
  constructor(readonly style: CodeRange['style'] = 'glow') {
    super();
  }

  eq(other: TeacherInsertionWidget) {
    return other.style === this.style;
  }

  toDOM() {
    const element = document.createElement('span');
    element.className = `cm-teacher-highlight cm-teacher-insertion-point cm-teacher-${this.style ?? 'glow'}`;
    element.setAttribute('data-teacher-anchor', 'true');
    element.setAttribute('data-teacher-insertion', 'true');
    element.setAttribute('aria-label', 'موضع الإدراج الذي يشير إليه عمرو');
    element.setAttribute('role', 'img');
    element.dir = 'ltr';
    element.textContent = '\u200b';
    return element;
  }
}

const highlightField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(decorations, transaction) {
    decorations = decorations.map(transaction.changes);
    for (const effect of transaction.effects) {
      if (effect.is(highlightEffect)) {
        decorations = Decoration.set(effect.value.map((range) => {
          if (range.from === range.to) {
            return Decoration.widget({
              widget: new TeacherInsertionWidget(range.style),
              side: 1,
            }).range(range.from);
          }
          return Decoration.mark({
            class: `cm-teacher-highlight cm-teacher-${range.style ?? 'glow'}`,
            attributes: {
              'aria-label': 'الجزء الذي يشير إليه عمرو',
              'data-teacher-anchor': 'true',
            },
          }).range(range.from, Math.max(range.from, range.to));
        }), true);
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
    const element = document.createElement('div');
    element.className = 'cm-teacher-label cm-teacher-label-block';
    element.setAttribute('data-teacher-label', 'true');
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
        if (value) {
          const lineEnd = transaction.state.doc.lineAt(value.to).to;
          decorations = Decoration.set([
            Decoration.widget({
              widget: new TeacherLabelWidget(value.label),
              block: true,
              side: 1,
            }).range(lineEnd),
          ]);
        } else {
          decorations = Decoration.none;
        }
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
    wrapper.setAttribute('aria-label', 'اقتراح عمرو الشبحي');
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
const wholeBlurCompartment = new Compartment();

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

function insertIndentedNewline(view: EditorView): boolean {
  const { state } = view;
  const range = state.selection.main;
  const line = state.doc.lineAt(range.from);
  const before = state.sliceDoc(line.from, range.from);
  const indent = before.match(/^[ \t]*/)?.[0] ?? '';
  const insert = `\n${indent}`;
  view.dispatch({
    changes: { from: range.from, to: range.to, insert },
    selection: { anchor: range.from + insert.length },
    scrollIntoView: true,
  });
  return true;
}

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
  '.cm-teacher-highlight': { color: 'var(--editor-text)' },
  '.cm-gutters': {
    backgroundColor: 'var(--editor-gutter)',
    color: 'var(--code-comment)',
    border: 'none',
    paddingLeft: '0',
    minWidth: '2.5rem',
  },
  '.cm-activeLine': { backgroundColor: 'var(--editor-active-line)' },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--text-muted)' },
  '.cm-teacher-label-block': {
    display: 'block',
    margin: '0',
    padding: '2px 20px 6px 12px',
    transform: 'none',
    whiteSpace: 'normal',
  },
  '.cm-cursor': { borderLeftColor: 'var(--info)', borderLeftWidth: '2px' },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': {
    backgroundColor: 'var(--editor-selection)',
  },
  '.cm-gutterElement': {
    minWidth: '2.5rem',
    padding: '0 6px',
    textAlign: 'right',
    fontFamily: 'var(--font-code)',
    lineHeight: 'var(--leading-code)',
  },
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
  { initialCode, language = 'cpp', onChange, onStudentEdit, onRun, onSelectionChange, onGhostDecision, onPasteNotice, readOnly = false },
  forwardedRef,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView>();
  const typingGeneration = useRef(0);
  const callbacksRef = useRef({ onChange, onStudentEdit, onRun, onSelectionChange, onGhostDecision, onPasteNotice });
  callbacksRef.current = { onChange, onStudentEdit, onRun, onSelectionChange, onGhostDecision, onPasteNotice };
  const setTeacherStage = (stage?: 'preparing' | 'editing') => {
    const host = containerRef.current;
    if (!host) return;
    if (stage) host.setAttribute('data-teacher-stage', stage);
    else host.removeAttribute('data-teacher-stage');
  };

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
      language === 'python' ? python() : cpp(),
      syntaxHighlighting(codeHighlightStyle, { fallback: true }),
      editableCompartment.of(EditorView.editable.of(!readOnly)),
      readOnlyCompartment.of(EditorState.readOnly.of(readOnly)),
      wholeBlurCompartment.of(EditorView.editorAttributes.of({})),
      keymap.of([
        runKeymap,
        ...closeBracketsKeymap,
        ...searchKeymap,
        ...historyKeymap,
        ...completionKeymap,
        { key: 'Enter', run: insertIndentedNewline },
        ...defaultKeymap,
        indentWithTab,
      ]),
      highlightField,
      blurField,
      annotationField,
      lockField,
      ghostField,
      codeViewField,
      lockedRangeFilter,
      EditorView.domEventHandlers({
        paste(event) {
          const pasted = event.clipboardData?.getData('text/plain') ?? '';
          const count = collectInvisibleCharacters(pasted).length;
          if (count > 0) callbacksRef.current.onPasteNotice?.(count);
          return false;
        },
      }),
      editorTheme,
      EditorView.lineWrapping,
      EditorView.contentAttributes.of({
        'aria-label': language === 'python' ? 'محرر كود Python' : 'محرر كود C++',
        dir: 'ltr',
        autocapitalize: 'off',
        autocorrect: 'off',
        spellcheck: 'false',
        translate: 'no',
      }),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          const isTeacherEdit = update.transactions.some((transaction) => transaction.annotation(teacherEdit));
          const source = isTeacherEdit ? 'teacher' : 'student';
          if (!isTeacherEdit) {
            typingGeneration.current += 1;
            setTeacherStage();
          }
          const changes: Array<{ from: number; to: number; inserted: string }> = [];
          let insertedCount = 0;
          let deletedCount = 0;
          update.changes.iterChanges((fromA, toA, _fromB, _toB, inserted) => {
            const text = inserted.toString();
            insertedCount += text.length;
            deletedCount += toA - fromA;
            changes.push({ from: fromA, to: toA, inserted: text.slice(0, 4_000) });
          });
          const code = update.state.doc.toString();
          logEvent('editor.change', {
            source,
            code: code.slice(0, 50_000),
            length: code.length,
            changes,
          });
          callbacksRef.current.onChange(code, source);
          if (!isTeacherEdit) {
            const change = { inserted: insertedCount, deleted: deletedCount };
            queueMicrotask(() => callbacksRef.current.onStudentEdit(change));
          }
        }
        if (update.selectionSet || update.docChanged) {
          const selection = readSelection(update.view);
          logEvent('editor.selection', selection);
          callbacksRef.current.onSelectionChange?.(selection);
        }
      }),
    ];

    const view = new EditorView({
      state: EditorState.create({ doc: initialCode, extensions }),
      parent: containerRef.current,
    });
    viewRef.current = view;
    let disposed = false;
    const remeasure = () => {
      if (!disposed) view.requestMeasure();
    };
    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(remeasure) : null;
    resizeObserver?.observe(view.dom);
    if (typeof document !== 'undefined' && document.fonts?.ready) void document.fonts.ready.then(remeasure);
    window.addEventListener('load', remeasure);
    window.setTimeout(remeasure, 0);
    return () => {
      disposed = true;
      resizeObserver?.disconnect();
      window.removeEventListener('load', remeasure);
      typingGeneration.current += 1;
      setTeacherStage();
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
      setTeacherStage();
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
        const pause = /[.;{}\n]/.test(code[index]) ? 52 : 30;
        await new Promise((resolve) => setTimeout(resolve, pause));
      }
    },
    prepareEdit: (range) => {
      const view = viewRef.current;
      if (!view) return;
      const offsets = codeRangeToOffsets(view.state.doc.toString(), range);
      if (!offsets) return;
      typingGeneration.current += 1;
      setTeacherStage('preparing');
      view.dispatch({ effects: [
        highlightEffect.of([{ ...offsets, style: 'glow' }]),
        annotationEffect.of(null),
      ] });
      view.dispatch({ effects: EditorView.scrollIntoView(offsets.from, { y: 'center' }) });
    },
    cancelPreparation: () => {
      typingGeneration.current += 1;
      setTeacherStage();
    },
    editRange: async (range, text, mode = 'instant') => {
      const view = viewRef.current;
      if (!view) return;
      const offsets = codeRangeToOffsets(view.state.doc.toString(), range);
      if (!offsets) {
        setTeacherStage();
        return;
      }
      const generation = ++typingGeneration.current;
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      setTeacherStage(mode === 'instant' || reduceMotion ? undefined : 'editing');
      if (mode === 'instant' || reduceMotion) {
        view.dispatch({ changes: { ...offsets, insert: text }, annotations: teacherEdit.of(true) });
        return;
      }

      const isCurrent = () => generation === typingGeneration.current && viewRef.current === view;
      const pause = (milliseconds: number) => new Promise<void>((resolve) => window.setTimeout(resolve, milliseconds));
      view.dispatch({ effects: [
        highlightEffect.of([{ ...offsets, style: 'glow' }]),
        annotationEffect.of(null),
      ] });
      view.dispatch({ effects: EditorView.scrollIntoView(offsets.from, { y: 'center' }) });
      await pause(480);

      for (let position = offsets.to; position > offsets.from; position -= 1) {
        if (!isCurrent()) return;
        view.dispatch({
          changes: { from: position - 1, to: position, insert: '' },
          selection: { anchor: position - 1 },
          annotations: teacherEdit.of(true),
          scrollIntoView: true,
        });
        await pause(105);
      }
      for (let index = 0; index < text.length; index += 1) {
        if (!isCurrent()) return;
        const position = offsets.from + index;
        view.dispatch({
          changes: { from: position, insert: text[index] },
          selection: { anchor: position + 1 },
          annotations: teacherEdit.of(true),
          scrollIntoView: true,
        });
        await pause(/[.;{}\n]/.test(text[index]) ? 165 : 110);
      }
      if (!isCurrent()) return;
      setTeacherStage();
      view.dispatch({ effects: [highlightEffect.of([{
        from: offsets.from,
        to: offsets.from + text.length,
        style: 'soft',
      }])] });
    },
    applyEdits: async (edits, mode = 'instant') => {
      const view = viewRef.current;
      if (!view || edits.length === 0) return;
      const code = view.state.doc.toString();
      const resolved = edits.flatMap((edit) => {
        const offsets = codeRangeToOffsets(code, {
          line: edit.line,
          from: edit.from,
          to: edit.to,
          ...(edit.endLine !== undefined ? { endLine: edit.endLine } : {}),
        });
        return offsets ? [{ ...offsets, insert: edit.replacement }] : [];
      });
      if (resolved.length !== edits.length) {
        setTeacherStage();
        return;
      }
      resolved.sort((left, right) => left.from - right.from || left.to - right.to);
      for (let index = 1; index < resolved.length; index += 1) {
        if (resolved[index].from < resolved[index - 1].to) {
          setTeacherStage();
          return;
        }
      }
      const generation = ++typingGeneration.current;
      const reduceMotion = typeof window !== 'undefined'
        && typeof window.matchMedia === 'function'
        && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (mode === 'instant' || reduceMotion) {
        setTeacherStage();
        view.dispatch({
          changes: resolved.map(({ from, to, insert }) => ({ from, to, insert })),
          annotations: [teacherEdit.of(true), Transaction.addToHistory.of(true)],
          scrollIntoView: true,
        });
        if (generation === typingGeneration.current && viewRef.current === view && resolved.length) {
          const first = resolved[0];
          view.dispatch({ effects: EditorView.scrollIntoView(first.from, { y: 'center' }) });
        }
        return;
      }

      setTeacherStage('editing');
      const isCurrent = () => generation === typingGeneration.current && viewRef.current === view;
      const pause = (milliseconds: number) => new Promise<void>((resolve) => window.setTimeout(resolve, milliseconds));
      let delta = 0;
      let firstChange = true;
      for (let editIndex = 0; editIndex < resolved.length; editIndex += 1) {
        if (!isCurrent()) return;
        const item = resolved[editIndex];
        const from = item.from + delta;
        const to = item.to + delta;
        const currentLength = view.state.doc.length;
        if (from < 0 || to < from || to > currentLength) {
          setTeacherStage();
          return;
        }
        if (view.state.doc.sliceString(from, to) === item.insert) {
          delta += item.insert.length - (to - from);
          continue;
        }
        const highlightFrom = Math.max(0, Math.min(from, currentLength));
        const highlightTo = Math.max(highlightFrom, Math.min(to, currentLength));
        const effects = [EditorView.scrollIntoView(highlightFrom, { y: 'center' })];
        if (highlightTo > highlightFrom) effects.unshift(highlightEffect.of([{ from: highlightFrom, to: highlightTo, style: 'glow' }]));
        view.dispatch({ effects });
        await pause(180);
        if (!isCurrent()) return;

        const deletePause = item.to - item.from > 24 ? 30 : 42;
        for (let position = to; position > from; position -= 1) {
          if (!isCurrent()) return;
          view.dispatch({
            changes: { from: position - 1, to: position, insert: '' },
            selection: { anchor: position - 1 },
            annotations: [teacherEdit.of(true), Transaction.addToHistory.of(firstChange)],
            scrollIntoView: true,
          });
          firstChange = false;
          await pause(deletePause);
        }
        if (!isCurrent()) return;

        for (let index = 0; index < item.insert.length; index += 1) {
          if (!isCurrent()) return;
          const character = item.insert[index];
          const position = from + index;
          view.dispatch({
            changes: { from: position, insert: character },
            selection: { anchor: position + 1 },
            annotations: [teacherEdit.of(true), Transaction.addToHistory.of(firstChange)],
            scrollIntoView: true,
          });
          firstChange = false;
          const typePause = character === '\n'
            ? 150
            : /[.;,،؛:{}()]/.test(character)
              ? 110
              : /\s/.test(character)
                ? 45
                : 48;
          await pause(typePause);
        }
        if (!isCurrent()) return;

        delta += item.insert.length - (to - from);
        const resultFrom = from;
        const resultTo = from + item.insert.length;
        const softEffects = [EditorView.scrollIntoView(resultFrom, { y: 'center' })];
        if (resultTo > resultFrom) softEffects.unshift(highlightEffect.of([{ from: resultFrom, to: resultTo, style: 'soft' }]));
        view.dispatch({ effects: softEffects });
        await pause(editIndex === resolved.length - 1 ? 240 : 220);
      }
      if (isCurrent()) setTeacherStage();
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
    highlightRanges: (ranges, style) => {
      const view = viewRef.current;
      if (!view) return;
      const code = view.state.doc.toString();
      const highlights: HighlightSpec[] = ranges.flatMap((range) => {
        const offsets = codeRangeToOffsets(code, range);
        return offsets ? [{ ...offsets, style: style ?? range.style }] : [];
      });
      if (highlights.length === 0) return;
      view.dispatch({ effects: [highlightEffect.of(highlights), annotationEffect.of(null)] });
      view.dispatch({ effects: EditorView.scrollIntoView(highlights[0].from, { y: 'center' }) });
    },
    highlightTexts: (anchors) => {
      const view = viewRef.current;
      if (!view) return;
      const code = view.state.doc.toString();
      const highlights = anchors.flatMap((item) => {
        const offsets = findAnchorOffsets(code, item.anchor, item.line, item.occurrence);
        return offsets ? [{ ...offsets, style: item.style }] : [];
      });
      view.dispatch({ effects: [highlightEffect.of(highlights), annotationEffect.of(null)] });
      if (highlights.length) view.dispatch({ effects: EditorView.scrollIntoView(highlights[0].from, { y: 'center' }) });
    },
    highlightText: (anchor, line, style = 'glow') => {
      const view = viewRef.current;
      if (!view) return;
      const offsets = findAnchorOffsets(view.state.doc.toString(), anchor, line);
      if (!offsets) {
        view.dispatch({ effects: [highlightEffect.of([]), annotationEffect.of(null)] });
        return;
      }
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
        view.dispatch({ effects: wholeBlurCompartment.reconfigure(EditorView.editorAttributes.of({ class: 'cm-whole-editor-blurred' })) });
        return;
      }
      const offsets = codeRangeToOffsets(view.state.doc.toString(), range);
      if (offsets) view.dispatch({ effects: blurEffect.of([offsets]) });
    },
    unblur: () => {
      const view = viewRef.current;
      if (!view) return;
      view.dispatch({ effects: [
        wholeBlurCompartment.reconfigure(EditorView.editorAttributes.of({})),
        blurEffect.of([]),
      ] });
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
    setCodeView: (mode, focusLines = []) => {
      const view = viewRef.current;
      if (!view) return;
      const doc = view.state.doc;
      const focus = new Set(focusLines.filter((line) => Number.isInteger(line) && line >= 1 && line <= doc.lines));
      const lockedRanges: Array<{ from: number; to: number }> = [];
      if (mode === 'focus') {
        for (let start = 1; start <= doc.lines;) {
          if (focus.has(start)) { start += 1; continue; }
          let end = start;
          while (end + 1 <= doc.lines && !focus.has(end + 1)) end += 1;
          const from = doc.line(start).from;
          const last = doc.line(end);
          lockedRanges.push({ from, to: last.to < doc.length ? last.to + 1 : last.to });
          start = end + 1;
        }
      }
      const firstFocus = [...focus].sort((a, b) => a - b)[0];
      view.dispatch({
        effects: [
          codeViewEffect.of({ mode, focusLines: [...focus] }),
          lockEffect.of(mode === 'focus' ? lockedRanges : []),
          ...(mode === 'focus' && firstFocus ? [EditorView.scrollIntoView(doc.line(firstFocus).from, { y: 'center' })] : []),
        ],
        ...(mode === 'focus' && firstFocus ? { selection: { anchor: doc.line(firstFocus).from + Math.min(4, doc.line(firstFocus).length) } } : {}),
      });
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
