import { EditorState } from '@codemirror/state';
import { describe, expect, it } from 'vitest';
import { codeSlots, findCodeSlots } from './codeSlots';

const code = 'int main() {\n    // اكتب أمر الاستقبال هنا\n}';
const state = (doc = code) => EditorState.create({ doc, extensions: codeSlots('cpp') });
const at = code.indexOf('//');

describe('code slots', () => {
  it('turns an Arabic comment into a slot and ignores strings and English comments', () => {
    expect(findCodeSlots(state().doc, 'cpp')).toHaveLength(1);
    expect(findCodeSlots(state('cout << "// مرحبا";\n// note').doc, 'cpp')).toHaveLength(0);
  });
  it('removes the comment as soon as the student types on its line', () => {
    const typed = state().update({ changes: { from: at, insert: 'cin >> x;' }, userEvent: 'input.type' }).state;
    expect(typed.doc.toString()).toBe('int main() {\n    cin >> x;\n}');
  });
  it('replaces a selected slot without removing the new text', () => {
    const line = state().doc.line(2);
    const typed = state().update({ changes: { from: at, to: line.to, insert: 'c' }, userEvent: 'input.type' }).state;
    expect(typed.doc.toString()).toBe('int main() {\n    c\n}');
  });
  it('leaves typing elsewhere alone', () => {
    const typed = state().update({ changes: { from: 0, insert: 'x' }, userEvent: 'input.type' }).state;
    expect(typed.doc.toString()).toContain('// اكتب');
  });
});
