/**
 * خانات الكتابة: سطر التعليق العربي في كود التحدي ليس كوداً للطالب المبتدئ،
 * فيُعرض خانةً مميزة تقول أين يكتب. النص نفسه يبقى في المستند (للفحص وإعادة الضبط)،
 * ويُمحى تلقائياً عندما يبدأ الطالب الكتابة في سطره.
 */
import { EditorState, StateField, type Extension, type Range, type Text } from '@codemirror/state';
import { Decoration, EditorView, WidgetType, type DecorationSet } from '@codemirror/view';

export interface CodeSlot {
  from: number;
  to: number;
  label: string;
}

/** تعليق عربي في آخر السطر، لا داخل نص بين علامتي تنصيص. */
export function findCodeSlots(doc: Text, language: 'cpp' | 'python'): CodeSlot[] {
  const marker = language === 'python' ? '#' : '//';
  const found: CodeSlot[] = [];
  for (let number = 1; number <= doc.lines; number += 1) {
    const line = doc.line(number);
    const at = line.text.indexOf(marker);
    if (at < 0 || (line.text.slice(0, at).split('"').length - 1) % 2) continue;
    const label = line.text.slice(at + marker.length).trim();
    if (!/[\u0621-\u064A]/.test(label)) continue;
    found.push({ from: line.from + at, to: line.to, label });
  }
  // خانة واحدة: التعليمات عند عمرو. أكثر من خانة: لكل خانة عنوانها.
  return found.length === 1 ? [{ ...found[0]!, label: 'اكتب سطرك هنا' }] : found;
}

class SlotWidget extends WidgetType {
  constructor(readonly label: string) { super(); }
  eq(other: SlotWidget) { return other.label === this.label; }
  toDOM(view: EditorView) {
    const chip = document.createElement('span');
    chip.className = 'cm-code-slot';
    chip.dir = 'rtl';
    chip.textContent = this.label;
    // النقر يضع المؤشر في أول الخانة، وأول حرف يكتبه الطالب يمحوها.
    chip.addEventListener('mousedown', (event) => {
      event.preventDefault();
      if (view.state.readOnly) return;
      const from = view.posAtDOM(chip);
      view.dispatch({ selection: { anchor: from } });
      view.focus();
    });
    return chip;
  }
  ignoreEvent() { return true; }
}

export function codeSlots(language: 'cpp' | 'python'): Extension {
  const build = (doc: Text): DecorationSet => Decoration.set(findCodeSlots(doc, language)
    .map((slot): Range<Decoration> => Decoration.replace({ widget: new SlotWidget(slot.label) }).range(slot.from, slot.to)));

  const field = StateField.define<DecorationSet>({
    create: (state) => build(state.doc),
    update(slots, transaction) {
      if (!transaction.docChanged) return slots;
      // ما يكتبه الطالب بنفسه لا يتحول خانة؛ نعيد البحث فقط عندما يأتي الكود من الدرس.
      if (!transaction.isUserEvent('input') && !transaction.isUserEvent('delete')) return build(transaction.newDoc);
      return slots.map(transaction.changes).update({ filter: (from, to) => to > from && transaction.newDoc.lineAt(from).to === to });
    },
    provide: (self) => [
      EditorView.decorations.from(self),
      EditorView.atomicRanges.of((view) => view.state.field(self)),
    ],
  });

  // من يكتب قبل الخانة أو بعدها في سطرها لا يبقى التعليق معلقاً بكوده.
  const clearOnTyping = EditorState.transactionFilter.of((transaction) => {
    if (!transaction.docChanged || !transaction.isUserEvent('input')) return transaction;
    const removals: Array<{ from: number; to: number }> = [];
    transaction.startState.field(field).between(0, transaction.startState.doc.length, (from, to) => {
      const line = transaction.startState.doc.lineAt(from);
      let typedHere = false;
      let replaced = false;
      transaction.changes.iterChangedRanges((start, end) => {
        if (start <= line.to && end >= line.from) typedHere = true;
        if (start <= from && end >= to) replaced = true;
      });
      if (!typedHere || replaced) return;
      const start = transaction.changes.mapPos(from, 1);
      const end = transaction.changes.mapPos(to, -1);
      if (end > start) removals.push({ from: start, to: end });
    });
    return removals.length ? [transaction, { changes: removals, sequential: true }] : transaction;
  });

  return [field, clearOnTyping];
}
