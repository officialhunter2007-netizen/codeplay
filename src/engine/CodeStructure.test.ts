import { describe, expect, it } from 'vitest';
import { evaluateCodeStructure, type CodeStructureCondition } from './CodeStructure';
import { teacherExampleScene } from '../packs/cpp/scenes/advanced';

const check = (rule: CodeStructureCondition['rule'], code: string, extra: Partial<CodeStructureCondition> = {}) =>
  evaluateCodeStructure({ type: 'code_structure', rule, ...extra }, code);

const loops = `
int main() {
  for (int i = 0; i < 3; ++i) {
    while (i < 2) { ++i; }
  }
  for (int j = 0; j < 2; ++j) { }
  while (false) { }
  return 0;
}`;

describe('code_structure AST checks', () => {
  it('counts for/while statements and detects nesting depth of at least two', () => {
    expect(check('for', loops, { minimum: 2 })).toBe(true);
    expect(check('for', loops, { minimum: 3 })).toBe(false);
    expect(check('while', loops, { minimum: 2 })).toBe(true);
    expect(check('nested-loops', loops)).toBe(true);
    expect(check('nested-loops', 'int main(){ for(;;) { } }')).toBe(false);
  });

  it('checks named function definitions, position, parameters, and value returns', () => {
    const code = `
int add(int left, int right) { return left + right; }
void show(int value) { cout << value; }
int main() { return add(1, 2); }`;
    expect(check('function', code, { name: 'add', beforeMain: true, parameters: 2, returnsValue: true })).toBe(true);
    expect(check('function', code, { name: 'add', parameters: 1 })).toBe(false);
    expect(check('function', code, { name: 'show', returnsValue: false })).toBe(true);
    expect(check('function', code, { name: 'show', returnsValue: true })).toBe(false);
    expect(check('function', code, { name: 'main', beforeMain: true })).toBe(false);
    expect(check('function', 'int add(int a, int b);', { name: 'add', parameters: 2 })).toBe(false);
    expect(check('function', 'int main(){}', { name: 'f(void)', parameters: 0 })).toBe(false);
    expect(check('function', 'void f(void) {} int main(){}', { name: 'f', parameters: 0, returnsValue: false })).toBe(true);
    expect(check('function', 'int f() {} int main(){}', { name: 'f', returnsValue: true })).toBe(false);
  });

  it('distinguishes calls, declarations, array declarations, and array accesses', () => {
    const code = `
int add(int a, int b) { return a + b; }
int main() {
  int values[3] = {1, 2, 3};
  values[0] = add(values[1], 2);
  add(3, 4);
}`;
    expect(check('call', code, { name: 'add', minimum: 2 })).toBe(true);
    expect(check('call', code, { name: 'add', minimum: 3 })).toBe(false);
    expect(check('call', 'int add(int a) { return a; }', { name: 'add' })).toBe(false);
    expect(check('array', code, { name: 'values' })).toBe(true);
    expect(check('array-access', code, { name: 'values', minimum: 2 })).toBe(true);
    expect(check('array-access', 'int main(){ int values[2]; }')).toBe(false);
  });

  it('checks return and if/else nodes independently', () => {
    const code = 'int main(){ if (true) { return 0; } else { return 1; } }';
    expect(check('return', code, { minimum: 2 })).toBe(true);
    expect(check('if', code)).toBe(true);
    expect(check('else', code)).toBe(true);
    expect(check('else', 'int main(){ if (true) return 0; }')).toBe(false);
  });

  it('requires total/count declarations to be outside every loop', () => {
    const valid = 'int main(){ int total = 0; for(int i=0;i<3;++i){ total += i; } }';
    const invalid = 'int main(){ for(int i=0;i<3;++i){ int total = 0; } }';
    expect(check('variable-outside-loop', valid, { name: 'total' })).toBe(true);
    expect(check('variable-outside-loop', invalid, { name: 'total' })).toBe(false);
    expect(check('variable-outside-loop', 'int main(){ int count; }')).toBe(true);
    expect(check('variable-outside-loop', 'int main(){ int other; }')).toBe(false);
  });

  it('finds real cin extraction inside a loop, including std::cin', () => {
    expect(check('cin-in-loop', 'int main(){ int x; while(cin >> x) { } }')).toBe(true);
    expect(check('cin-in-loop', 'int main(){ int x; for(;;){ std::cin >> x; } }')).toBe(true);
    expect(check('cin-in-loop', 'int main(){ int x; cin >> x; for(;;){} }')).toBe(false);
  });

  it('does not count code-like comments or string contents', () => {
    const code = `
// for(;;) { while(true) {} return; cin >> total; }
// int values[2]; values[0] = 1; if(true){} else {}
string text = "for(;;) while(true) return; cin >> total; int a[2]; a[0]; if(x){} else {} add();";
int main() { }`;
    for (const rule of ['for', 'while', 'nested-loops', 'call', 'return', 'array', 'array-access', 'if', 'else', 'variable-outside-loop', 'cin-in-loop'] as const) {
      expect(check(rule, code), rule).toBe(false);
    }
    expect(check('function', code, { name: 'add' })).toBe(false);
  });

  it('is loss-tolerant but never succeeds without the requested structure', () => {
    expect(() => check('for', 'int main(){ for(int i=0; i<3; ++i) {')).not.toThrow();
    expect(check('for', 'int main(){ for(int i=0; i<3; ++i) {')).toBe(true);
    expect(check('while', 'int main(){')).toBe(false);
    expect(check('return', '')).toBe(false);
    expect(check('for', 'int main(){ for(')).toBe(false);
  });
});

describe('exception structure rules', () => {
  const code = `
int parse(int value) {
  try {
    if (value < 0) throw runtime_error("negative");
    return value;
  } catch (const exception& error) {
    throw;
  }
}
int main() {
  for (int i = 0; i < 2; ++i) {
    try { throw 1; } catch (...) { }
  }
  try { throw 2; } catch (...) { }
  return 0;
}`;

  it('counts complete try/catch/throw nodes with minimum and rejects incomplete try/catch', () => {
    expect(check('try', code, { minimum: 3 })).toBe(true);
    expect(check('try', code, { minimum: 4 })).toBe(false);
    expect(check('catch', code, { minimum: 3 })).toBe(true);
    expect(check('catch', code, { minimum: 4 })).toBe(false);
    expect(check('throw', code, { minimum: 4 })).toBe(true);
    expect(check('throw', code, { minimum: 5 })).toBe(false);
    expect(check('try', 'void f() { try { throw 1; } }')).toBe(false);
    expect(check('catch', 'void f() { catch (const exception& error) { } }')).toBe(false);
    expect(check('throw', 'void f() { try { } catch (...) { } }')).toBe(false);
  });

  it('scopes exception nodes by loop, main, and enclosing function', () => {
    expect(check('try', code, { insideLoop: true })).toBe(true);
    expect(check('try', code, { insideLoop: false, minimum: 2 })).toBe(true);
    expect(check('throw', code, { insideLoop: true, minimum: 1 })).toBe(true);
    expect(check('throw', code, { insideLoop: true, minimum: 2 })).toBe(false);
    expect(check('try', code, { functionName: 'parse' })).toBe(true);
    expect(check('throw', code, { functionName: 'parse', minimum: 2 })).toBe(true);
    expect(check('catch', code, { functionName: 'missing' })).toBe(false);
    expect(check('try', code, { inMain: true, minimum: 2 })).toBe(true);
    expect(check('try', code, { inMain: false, minimum: 2 })).toBe(false);
    expect(check('throw', code, { inMain: true, insideLoop: false })).toBe(true);
  });
});

describe('scope and operand edge cases', () => {
  it('لا يقبل التصريح العام في inMain:false ولا يخلط نطاق lambda بالحلقة الخارجية', () => {
    expect(check('pointer-declaration', 'int* global; int main(){return 0;}', { inMain: false })).toBe(false);
    expect(check('return-outside-loop', 'int main(){for(int i=0;i<2;i++){[]{return 1;}();}}')).toBe(true);
    expect(check('return-outside-loop', 'int main(){for(int i=0;i<2;i++){return 1;}}')).toBe(false);
  });

  it('يقرأ اسم المصفوفة في عنوان العنصر ولا يطابق أجزاء الأسماء أو التعليقات', () => {
    expect(check('address-of', 'int main(){int arr[2]={1,2};int* p=&arr[0];}', { name: 'arr' })).toBe(true);
    expect(check('address-of', 'int main(){int arr[2]={1,2};int* p=&arr[0];}', { name: 'i' })).toBe(false);
    expect(check('secret-outside-loop', 'int main(){int secretary=0;/* secret */}')).toBe(false);
  });

  it('لا يحسب التعليق قيمة return', () => {
    expect(check('function', 'int f(){return /* explanation */;}', { returnsValue: true })).toBe(false);
  });
});

describe('reference and pointer structure rules', () => {
  const referenceCode = `
void update(int& value, const string& label, int *pointer) { value = *pointer; }
void consume(int&& value) { }
void byValue(int value) { }
int main() { return 0; }`;

  it('requires lvalue references in parameters of a named function definition', () => {
    expect(check('reference-parameter', referenceCode, { functionName: 'update', minimum: 2 })).toBe(true);
    expect(check('reference-parameter', referenceCode, { functionName: 'update', minimum: 3 })).toBe(false);
    expect(check('reference-parameter', referenceCode, { functionName: 'update', name: 'value' })).toBe(true);
    expect(check('reference-parameter', referenceCode, { functionName: 'update', name: 'label' })).toBe(true);
    expect(check('reference-parameter', referenceCode, { functionName: 'update', name: 'pointer' })).toBe(false);
    expect(check('reference-parameter', referenceCode, { functionName: 'byValue' })).toBe(false);
    expect(check('reference-parameter', referenceCode, { functionName: 'consume' })).toBe(false);
    expect(check('reference-parameter', 'void update(int& value);', { functionName: 'update' })).toBe(false);
    expect(check('reference-parameter', 'void update(int value) { try { } catch (const exception& error) { } }', {
      functionName: 'update',
    })).toBe(false);
    expect(check('reference-parameter', 'void update(int value) { auto lambda = [](int& inner) { inner = 1; }; }', {
      functionName: 'update',
    })).toBe(false);
  });

  const pointerCode = `
int* global;
void inspect(int* param) {
  int value = 7;
  int* first = &value;
  int *second = nullptr;
  int **third = &first;
  if (first != nullptr && second == NULL) {
    *first = **third;
  }
}
int main() {
  int number = 3;
  int* pointer = &number;
  if (pointer == nullptr) { return 1; }
  *pointer = 4;
  return 0;
}`;

  it('counts pointer declarations once per variable or parameter, including ** as one declaration', () => {
    expect(check('pointer-declaration', pointerCode, { minimum: 6 })).toBe(true);
    expect(check('pointer-declaration', pointerCode, { minimum: 7 })).toBe(false);
    expect(check('pointer-declaration', pointerCode, { name: 'third' })).toBe(true);
    expect(check('pointer-declaration', pointerCode, { name: 'missing' })).toBe(false);
    expect(check('pointer-declaration', pointerCode, { functionName: 'inspect', minimum: 4 })).toBe(true);
    expect(check('pointer-declaration', pointerCode, { inMain: true, name: 'pointer' })).toBe(true);
    expect(check('pointer-declaration', pointerCode, { inMain: true, name: 'global' })).toBe(false);
    expect(check('pointer-declaration', 'int main(){ int value = 0; int& reference = value; }')).toBe(false);
  });

  it('distinguishes address-of and dereference from multiplication and reference declarations', () => {
    expect(check('address-of', pointerCode, { minimum: 3 })).toBe(true);
    expect(check('address-of', pointerCode, { minimum: 4 })).toBe(false);
    expect(check('address-of', pointerCode, { functionName: 'inspect', name: 'value' })).toBe(true);
    expect(check('address-of', pointerCode, { inMain: true, name: 'number' })).toBe(true);
    expect(check('address-of', pointerCode, { name: 'pointer' })).toBe(false);
    expect(check('pointer-dereference', pointerCode, { minimum: 4 })).toBe(true);
    expect(check('pointer-dereference', pointerCode, { minimum: 5 })).toBe(false);
    expect(check('pointer-dereference', pointerCode, { name: 'third', minimum: 2 })).toBe(true);
    expect(check('pointer-dereference', pointerCode, { inMain: true, name: 'pointer' })).toBe(true);
    expect(check('address-of', 'int main(){ int a = 2; int b = a * 3; }')).toBe(false);
    expect(check('pointer-dereference', 'int main(){ int a = 2; int b = a * 3; }')).toBe(false);
  });

  it('recognizes explicit nullptr/NULL comparisons in either operand order', () => {
    expect(check('null-pointer-check', pointerCode, { minimum: 3 })).toBe(true);
    expect(check('null-pointer-check', pointerCode, { minimum: 4 })).toBe(false);
    expect(check('null-pointer-check', pointerCode, { functionName: 'inspect', minimum: 2 })).toBe(true);
    expect(check('null-pointer-check', pointerCode, { name: 'first' })).toBe(true);
    expect(check('null-pointer-check', pointerCode, { name: 'second' })).toBe(true);
    expect(check('null-pointer-check', pointerCode, { inMain: true, name: 'pointer' })).toBe(true);
    expect(check('null-pointer-check', 'bool f(int* p){ return nullptr != p; }', { name: 'p' })).toBe(true);
    expect(check('null-pointer-check', 'bool f(int* p){ return p == 0; }', { name: 'p' })).toBe(false);
    expect(check('null-pointer-check', 'void f(int* p){ if (!p) { } if (p) { } }', { name: 'p' })).toBe(false);
  });
});

describe('function relationship structure rules', () => {
  const returnCode = `
int total(int n) {
  int result = 0;
  for (int i = 0; i < n; ++i) {
    if (i < 0) return -1;
    result += i;
  }
  return result;
}
int main() {
  for (int i = 0; i < 1; ++i) { if (i < 0) return 1; }
  return total(2);
}`;

  it('counts returns outside every loop in the selected function', () => {
    expect(check('return-outside-loop', returnCode, { minimum: 2 })).toBe(true);
    expect(check('return-outside-loop', returnCode, { minimum: 3 })).toBe(false);
    expect(check('return-outside-loop', returnCode, { functionName: 'total' })).toBe(true);
    expect(check('return-outside-loop', returnCode, { inMain: true })).toBe(true);
    expect(check('return-outside-loop', returnCode, { inMain: false, minimum: 2 })).toBe(false);
    expect(check('return-outside-loop', 'int main(){ for(;;) { return 0; } }')).toBe(false);
  });

  const callCode = `
int helper() { return 1; }
int caller() {
  for (int i = 0; i < 2; ++i) { helper(); }
  return helper();
}
int main() { return caller(); }
int global = helper();`;

  it('requires a real call inside a function and supports caller/callee and location filters', () => {
    expect(check('function-calls-function', callCode, { minimum: 3 })).toBe(true);
    expect(check('function-calls-function', callCode, { minimum: 4 })).toBe(false);
    expect(check('function-calls-function', callCode, {
      functionName: 'caller', calleeName: 'helper', minimum: 2,
    })).toBe(true);
    expect(check('function-calls-function', callCode, {
      functionName: 'caller', name: 'helper', insideLoop: true,
    })).toBe(true);
    expect(check('function-calls-function', callCode, {
      functionName: 'caller', calleeName: 'helper', insideLoop: false,
    })).toBe(true);
    expect(check('function-calls-function', callCode, { inMain: true, calleeName: 'caller' })).toBe(true);
    expect(check('function-calls-function', callCode, { inMain: false, calleeName: 'caller' })).toBe(false);
    expect(check('function-calls-function', callCode, { functionName: 'caller', calleeName: 'missing' })).toBe(false);
    expect(check('function-calls-function', 'int helper(){ return 1; } int global = helper();')).toBe(false);
    expect(check('function-calls-function', 'int helper(){ return 1; } void caller(){ auto lambda = [](){ helper(); }; }', {
      functionName: 'caller', calleeName: 'helper',
    })).toBe(false);
  });
});

describe('new AST rules ignore comments and strings', () => {
  const code = `
// try { throw 1; } catch (const exception& error) { throw; }
// void update(int& value) { }
/* int* pointer = &value; *pointer = 3; if (pointer == nullptr) { } */
const char text[] = "try throw catch int* p=&v; *p; p != NULL; return 0; helper();";
int main() { }`;
  const rules = [
    'try', 'catch', 'throw', 'reference-parameter', 'pointer-declaration',
    'address-of', 'pointer-dereference', 'null-pointer-check',
    'return-outside-loop', 'function-calls-function',
  ] as const;

  it('does not manufacture exception, reference, pointer, return, or call nodes from text', () => {
    for (const rule of rules) expect(check(rule, code), rule).toBe(false);
  });
});

describe('teacherExampleScene', () => {
  it('runs a real teacher_demo without target, diff, or diagram steps', () => {
    const scene = teacherExampleScene({
      id: 'exceptions-example',
      title: 'مثال المعلم',
      code: 'int main() { try { throw 1; } catch (...) { } }',
      intro: 'شاهد البرنامج يعمل.',
      explanation: 'كان الاستثناء داخل try والتقاطه catch.',
      next: 'exceptions-task',
    });
    expect(scene.steps).toContainEqual({ teacher_demo: { code: 'int main() { try { throw 1; } catch (...) { } }' } });
    expect(scene.steps.some((step) => 'show_target' in step || 'diff_output' in step || 'show_diagram' in step)).toBe(false);
    expect(scene.steps).toContainEqual({ wait_for: { event: 'next' } });
    expect(scene.steps.at(-1)).toEqual({ goto: { scene_id: 'exceptions-task' } });
  });
});
