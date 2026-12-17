import fs from 'node:fs';
import path from 'node:path';

const wrap = (body) => `#include <iostream>\nusing namespace std;\n\nint main() {\n${body}\n    return 0;\n}`;
const cases = [];
const add = (group, code, id, line = 5, tags = [], extra = {}) => {
  const index = cases.filter((item) => item.group === group).length + 1;
  cases.push({
    id: `${group}_${String(index).padStart(2, '0')}`,
    group,
    language: 'cpp',
    code,
    expected_root: id ? { id, line } : null,
    acceptable_root_ids: id ? [id] : [],
    expected_literals: [...new Set(code.match(/[\p{Script=Arabic}]+/gu) ?? [])].slice(0, 8),
    forbidden_phrases: id === 'misspelled_std_name' ? ['عرّف المتغير بنوعه'] : [],
    levels: { 1: { must_not_contain_code_fix: true }, 2: { must_reference_line: line }, 3: { may_contain_fix_sentence: true } },
    tags,
    reviewer: 'ai',
    version: 1,
    ...extra,
  });
};

const common = [
  ['cout << "عم"رو";;', 'stray_quote_inside_string', 5],
  ['cout << "مرحبا;', 'unterminated_string', 5],
  ['cout << مرحبا";', 'unterminated_string', 5],
  ['cout << "مرحبا"', 'missing_semicolon', 5],
  ['cot << "مرحبا";', 'misspelled_std_name', 5],
  ['cout >> "مرحبا";', 'wrong_stream_direction', 5],
  ['Cout << "مرحبا";', 'cout_not_declared', 5],
  ['cout << "مرحبا" << Endl;', 'endl_not_declared', 5],
  ['int x; Cin >> x;', 'cin_not_declared', 5],
];
common.forEach(([body, id, line]) => add('common', wrap(body), id, line, ['compiler']));
add('common', `using namespace std;\n\nint main() {\n    cout << "مرحبا";\n    return 0;\n}`, 'missing_iostream', 1, ['preproc']);
add('common', `#include <iostream>\n\nint main() {\n    cout << "مرحبا";\n    return 0;\n}`, 'missing_namespace_std', 1, ['names']);
add('common', `#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "مرحبا";\n    return 0;`, 'missing_closing_brace', 4, ['brackets']);
add('common', `#include <iostream>\nusing namespace std;\n\nint main()\n    cout << "مرحبا";\n    return 0;\n}`, 'missing_opening_brace', 7, ['brackets']);
add('common', `#include <iostream>\nusing namespace std;\n\nint main( {\n    cout << "مرحبا";\n    return 0;\n}`, 'missing_closing_paren', 4, ['brackets']);
add('common', `#include <iostream>\nusing namespace std;\n\nint main) {\n    cout << "مرحبا";\n    return 0;\n}`, 'missing_opening_paren', 4, ['brackets']);
[
  ['cout < "مرحبا";', 'single_stream_operator'],
  ['cout << "مرحبا" <;', 'stray_stream_operator'],
  ['cout << ;', 'stream_without_value'],
  ['cout << "مرحبا" endl;', 'missing_stream_operator'],
].forEach(([body, id]) => add('common', wrap(body), id, 5, ['stream']));
add('common', wrap('cout << "مرحبا";\n    "الزائدة";'), 'stray_string_literal', 6, ['lexical']);
add('common', `#include iostream\nusing namespace std;\nint main(){ cout << "مرحبا"; return 0; }`, 'invalid_include', 1, ['preproc']);
add('common', wrap('string name = "عمرو";\n    cout << name;'), null, null, ['valid']);
add('common', wrap('cout << age;'), 'undeclared_variable', 5, ['names']);
add('common', wrap('int x = "مرحبا";\n    cout << x;'), 'type_mismatch', 5, ['types']);
add('common', wrap('int x = 0;\n    if (x = 1) cout << "نعم";'), 'assignment_in_condition', 6, ['warning']);
add('common', `#include <iostream>\nusing namespace std;\nint f(int x) { if (x) return 1; }\nint main(){ cout << f(1); return 0; }`, 'missing_return', 3, ['warning']);
add('common', wrap('cout << +;'), 'expected_primary_expression', 5, ['expression']);
add('common', wrap('int 123 = 5;'), 'expected_unqualified_id', 5, ['expression']);
add('common', wrap('int x = 1;\n    int x = 2;\n    cout << x;'), 'redefined_variable', 6, ['types']);
add('common', wrap('int x = true ? 1 2;\n    cout << x;'), 'missing_colon', 5, ['expression']);
add('common', wrap('int x = 1 @ 2;\n    cout << x;'), 'stray_character', 5, ['lexical']);
add('common', `#include <iostream>\nusing namespace std;\n/* تعليق غير مغلق\nint main(){ cout << "مرحبا"; return 0; }`, 'unterminated_comment', 3, ['lexical']);
add('common', wrap('for (int i=0;i<3;i++);\n    cout << "مرحبا";'), 'loop_empty_body', 5, ['warning']);
add('common', `#include <iostream>\nusing namespace std;\nint f(int a){ return a; }\nint main(){ cout << f(); return 0; }`, 'function_argument_mismatch', 4, ['functions']);
add('common', wrap('int n = 3;\n    int a[n];\n    cout << sizeof(a);'), null, null, ['valid_extension']);
add('common', wrap('int x = 1;\n    cout << x[0];'), 'invalid_array_subscript', 6, ['arrays']);
add('common', wrap("char c = 'abc';\n    cout << c;"), 'multicharacter_literal', 5, ['lexical']);
add('common', `#include <iostream>\nusing namespace std;\nint f();\nint main(){ cout << f(); return 0; }`, 'linker_error', 1, ['link']);
add('common', `#include <iostream>\nusing namespace std;\nvoid main(){ cout << "مرحبا"; }`, 'invalid_main', 3, ['names']);
add('common', wrap('cout << "أهلا";\n    cout << "بك";'), 'logic_wrong_output', 1, ['logic'], { expected_stdout: 'أهلا\nبك' });

const arabic = [
  ['cout << "عم"رو";;', 'stray_quote_inside_string'],
  ['cout << "مرحبا;', 'unterminated_string'],
  ['cout << مرحبا";', 'unterminated_string'],
  ['cout << "مرحبا"؛', 'arabic_semicolon'],
  ['int x = 5؛\n    cout << x;', 'arabic_semicolon'],
  ['int x = 1، int y = 2;\n    cout << x + y;', 'arabic_comma'],
  ['cout << ٣;', 'arabic_digit'],
  ['int رقم٣ = 5;\n    cout << رقم٣;', null],
  ['cout << ”مرحبا“;', 'smart_quote'],
  ["cout << 'مرحبا';", 'multicharacter_literal'],
  ['cout << "قال \\"مرحبا\\"";', null],
  ['cout << "عمرو";', null],
];
arabic.forEach(([body, id]) => add('arabic', wrap(body), id, body.startsWith('int x = 1') ? 5 : 5, ['arabic']));
add('arabic', `#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "مرحبا\nبكم";\n    return 0;\n}`, 'unterminated_string', 5, ['arabic', 'multiline']);
add('arabic', wrap('cout << "مرحبا"،'), 'arabic_comma', 5, ['arabic']);
add('arabic', wrap('int عمر = 5;\n    cout << عمر;'), null, null, ['arabic', 'identifier']);

const multi = [
  [['cot << "مرحبا";', 'cout << "ب"'], ['misspelled_std_name', 5]],
  [['Cout << "مرحبا";', 'cout << "ب"'], ['cout_not_declared', 5]],
  [['int x = "مرحبا";', 'cot << "ب";'], ['misspelled_std_name', 6]],
  [['cout < "مرحبا";', 'int y = "ب";'], ['single_stream_operator', 5]],
  [['cout << "أ" endl;', 'cot << "ب";'], ['misspelled_std_name', 6]],
  [['Cout << "أ";', 'int x = "ب";'], ['cout_not_declared', 5]],
  [['cin >> x;', 'cot << "ب";'], ['undeclared_variable', 5]],
  [['int x = "أ";', 'cout << "ب" << Endl;'], ['endl_not_declared', 6]],
  [['int x = "أ";', 'cout << "ب"'], ['missing_semicolon', 6]],
  [['cout << "أ" endl;', 'Cout << "ب";'], ['cout_not_declared', 6]],
  [['Cout << "أ";', 'Cot << "ب";', 'int x = "ج";'], ['cout_not_declared', 5]],
  [['cout < "أ";', 'cout >> "ب";', 'int x = "ج";'], ['single_stream_operator', 5]],
  [['cout << "أ" << Endl;', 'Cout << "ب";', 'cot << "ج";'], ['endl_not_declared', 5]],
  [['cout << "أ" endl;', 'int x = "ب";', 'cot << "ج";'], ['misspelled_std_name', 7]],
  [['Cout << "أ";', 'int x = "ب";', 'cot << "ج";'], ['cout_not_declared', 5]],
];
multi.forEach(([lines, [id, line]]) => add('multi', wrap(lines.join('\n')), id, line, ['multi_error']));

const runtime = [
  ['int a=10,b=0; cout << a/b;', 'runtime_div_zero'],
  ['while(true){} cout << "x";', 'runtime_infinite_loop'],
  ['int x=0; cin >> x; cout << x;', 'runtime_waiting_input', { simulate: 'waiting_input' }],
  ['int* p=nullptr; cout << *p;', 'runtime_segfault'],
  ['int f(int x){ return f(x+1); } int main(){ cout << f(0); }', 'runtime_stack_or_memory', null, true],
  ['#include <vector>\nusing namespace std; int main(){ vector<char> v(1000000000000ULL); cout << v.size(); }', 'runtime_bad_alloc', null, true],
  ['cout << "bye"; return 1;', 'runtime_nonzero_exit'],
  ['int a[3]={1,2,3}; cout << a[10];', null],
  ['int a[3]={1,2,3}; a[10]=7; cout << a[0];', null],
  ['int x=42; cin >> x; cout << x;', 'logic_wrong_output', { expected_stdout: '100' }],
];
runtime.forEach(([body, id, extra]) => {
  const full = body.includes('int main()')
    ? `#include <iostream>\n${body.includes('using namespace std') ? '' : 'using namespace std;\n'}${body}`
    : wrap(body);
  add('runtime', full, id, id === 'logic_wrong_output' ? 1 : null, ['runtime'], extra ?? {});
});
[
  ['cout << "مرحبا";', 'مرحبا منك'],
  ['cout << "*\\n***\\n*****";', '  *\n ***\n*****'],
  ['cout << "******";', '  *\n ***\n*****'],
  ['cout << "  *\\n **\\n*****";', '  *\n ***\n*****'],
  ['int coffee=20,cake=30,juice=15; int total=coffee-cake+juice; cout << total << endl;', '70'],
].forEach(([body, expected], index) => add('logic', wrap(body), 'logic_wrong_output', index === 3 ? 2 : 1, ['logic'], { expected_stdout: expected }));

const bugDir = 'src/packs/cpp/curriculum/checks';
for (const file of fs.readdirSync(bugDir).filter((name) => name.endsWith('.bugs.json'))) {
  for (const bug of JSON.parse(fs.readFileSync(path.join(bugDir, file), 'utf8'))) {
    if (bug.fixedCode && cases.filter((item) => item.group === 'valid').length < 25) add('valid', bug.fixedCode, null, null, ['valid', 'bug_fixed']);
  }
}
while (cases.filter((item) => item.group === 'valid').length < 25) {
  const n = cases.filter((item) => item.group === 'valid').length + 1;
  add('valid', wrap(`cout << "برنامج سليم ${n}" << endl;`), null, null, ['valid']);
}

const advanced = [
  [`#include <iostream>\nusing namespace std;\nint main(){ int x=2; if (x > 1 { cout << x; } return 0; }`, 'missing_closing_paren', 3],
  [`#include <iostream>\nusing namespace std;\nint main(){ int x=2; if x > 1) { cout << x; } return 0; }`, 'missing_opening_paren', 3],
  [`#include <iostream>\nusing namespace std;\nint main(){ for(int i=0; i<3; i++ { cout << i; } return 0; }`, 'missing_closing_paren', 3],
  [`#include <iostream>\nusing namespace std;\nint main(){ int x=0; while(x<3) { x++; } return 0; }`, null, null],
  [`#include <iostream>\nusing namespace std;\nint main(){ for(int i=0; i<"3"; i++) { cout << i; } return 0; }`, 'type_mismatch', 3],
  [`#include <iostream>\nusing namespace std;\nint add(int a,int b){return a+b;}\nint main(){ cout << add(1); return 0; }`, 'function_argument_mismatch', 4],
  [`#include <iostream>\nusing namespace std;\nint add(int a){return a;}\nint main(){ cout << add(1,2); return 0; }`, 'function_argument_mismatch', 4],
  [`#include <iostream>\nusing namespace std;\nint f(int x){ if(x) return 1; }\nint main(){ cout << f(1); return 0; }`, 'missing_return', 3],
  [`#include <iostream>\nusing namespace std;\nint f(int x){ int x=2; return x; }\nint main(){ cout << f(1); return 0; }`, 'redefined_variable', 3],
  [`#include <iostream>\nusing namespace std;\nint main(){ int x=1; cout << x[0]; return 0; }`, 'invalid_array_subscript', 3],
  [`#include <iostream>\n#include <string>\nusing namespace std;\nint main(){ string s="abc"; cout << s["x"]; return 0; }`, 'invalid_array_subscript', 4],
  [`#include <iostream>\nusing namespace std;\nstruct Book { int pages; }\nint main(){ Book b{3}; cout << b.pages; return 0; }`, 'missing_semicolon', 3],
  [`#include <iostream>\nusing namespace std;\nint main(){ int x=1; double* p=&x; cout << p; return 0; }`, 'type_mismatch', 3],
  [`#include <iostream>\nusing namespace std;\nint main(){ int& r=5; cout << r; return 0; }`, 'type_mismatch', 3],
  [`#include <iostream>\nusing namespace std;\nint main(){ int x=1; switch(x){ case 1 cout << x; } return 0; }`, 'missing_colon', 3],
  [`#include <iostream>\nusing namespace std;\nint main(){ int x=1; int x=2; cout << x; return 0; }`, 'redefined_variable', 3],
  [`#include <iostream>\n#include <string>\nint main(){ string s="x"; cout << s.size(); return 0; }`, 'missing_namespace_std', 1],
  [`#include <iostream>\n#include <vector>\nusing namespace std;\nint main(){ vector<int> v; cout << v.at(5); return 0; }`, 'runtime_error', null],
  [`#include <iostream>\nusing namespace std;\nint f(){ return "x"; }\nint main(){ cout << f(); return 0; }`, 'type_mismatch', 3],
  [`#include <iostream>\nusing namespace std;\nint main(){ cout << unknown; return 0; }`, 'undeclared_variable', 3],
];
advanced.forEach(([code, id, line]) => add('advanced', code, id, line, ['advanced']));

const extras = [
  ['Cout << "أ";', 'cout_not_declared'],
  ['cout << "أ" << Endl;', 'endl_not_declared'],
  ['cout << "أ" <;', 'stray_stream_operator'],
  ['cout << ;', 'stream_without_value'],
  ['cout << "أ" endl;', 'missing_stream_operator'],
  ['cout << "أ" << endl', 'missing_semicolon'],
  ['cout << "أ"', 'missing_semicolon'],
  ['cout << "أ";', null],
  ['int x=1; int x=2;', 'redefined_variable'],
  ['cout << missing;', 'undeclared_variable'],
  ['int x="أ";', 'type_mismatch'],
  ['int x = 1 @ 2;', 'stray_character'],
  ['cout << +;', 'expected_primary_expression'],
  ['int 123 = 5;', 'expected_unqualified_id'],
  ['cout < "أ";', 'single_stream_operator'],
  ['cout >> "أ";', 'wrong_stream_direction'],
  ['cout << "أ" << ;', 'stream_without_value'],
  ['cout << "أ" << endl', 'missing_semicolon'],
  ['cout << "أ";', null],
  ['cout << "أ";', null],
];
extras.forEach(([body, id]) => add('extra', wrap(body), id, 5, ['additional']));

if (cases.length !== 150) throw new Error(`expected 150 cases, got ${cases.length}`);
fs.mkdirSync('golden', { recursive: true });
fs.writeFileSync('golden/cases.jsonl', `${cases.map((item) => JSON.stringify(item)).join('\n')}\n`);
console.log(`wrote ${cases.length} golden cases`);
