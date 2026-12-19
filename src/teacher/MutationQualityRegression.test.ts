import { describe, expect, it } from 'vitest';
import type { ExecutionResult } from '../types/scene';
import { classifyCompilerMessage } from './DiagnosticsCollector';
import { collectTeacherDiagnostics } from './TeacherDecision';
import { issuesFromDiagnostics } from './TeachingPlan';

const failed = (compileOutput: string): ExecutionResult => ({
  ok: false, stdout: '', stderr: '', compileOutput, exitCode: 1, timedOut: false, durationMs: 1,
});

describe('mutation-quality detector regressions', () => {
  it('does not report missing_iostream for an invisible character inside the include directive', () => {
    const code = '#\u200finclude <iostream>\nusing namespace std;\nint main() { cout << "x"; return 0; }';
    const ids = collectTeacherDiagnostics({ code }).map((item) => item.id);
    expect(ids).toContain('invisible_char');
    expect(ids).not.toContain('missing_iostream');
  });

  it('reports missing_semicolon on using namespace std instead of missing_namespace_std', () => {
    const code = '#include <iostream>\nusing namespace std\nint main() { cout << "x"; return 0; }';
    const diagnostics = collectTeacherDiagnostics({ code });
    expect(diagnostics.some((item) => item.id === 'missing_semicolon' && item.line === 2)).toBe(true);
    expect(diagnostics.some((item) => item.id === 'missing_namespace_std')).toBe(false);
  });

  it('does not duplicate missing_semicolon or missing_namespace_std with an Arabic semicolon', () => {
    const code = '#include <iostream>\nusing namespace std؛\nint main() { cout << "x"; return 0; }';
    const diagnostics = collectTeacherDiagnostics({
      code,
      result: failed("main.cpp:2:17: error: expected ';' before 'int'"),
    });
    const ids = diagnostics.map((item) => item.id);
    expect(ids).toContain('arabic_semicolon');
    expect(ids).not.toContain('missing_semicolon');
    expect(ids).not.toContain('missing_namespace_std');
  });

  it('does not classify declared short stream names as misspelled std names', () => {
    const code = '#include <fstream>\nusing namespace std;\nint main() { ofstream out("x"); out << 1; ifstream in("x"); in >> out; }';
    expect(classifyCompilerMessage("'out' was not declared in this scope", code, 3).id).toBe('undeclared_variable');
    expect(classifyCompilerMessage("'in' was not declared in this scope; did you mean 'int'?", code, 3).id).toBe('undeclared_variable');
    expect(classifyCompilerMessage("'cot' was not declared in this scope", '#include <iostream>\nusing namespace std;\nint main() { cot << 1; }', 3).id).toBe('misspelled_std_name');
  });

  it('collapses repeated missing_namespace_std compiler cascades into one line-1 issue', () => {
    const code = '#include <iostream>\nint main() { ofstream out("x"); cout << 1; }';
    const result = failed([
      "main.cpp:2:10: error: 'ofstream' was not declared in this scope; did you mean 'std::ofstream'?",
      "main.cpp:2:39: error: 'cout' was not declared in this scope; did you mean 'std::cout'?",
    ].join('\n'));
    const namespaces = collectTeacherDiagnostics({ code, result }).filter((item) => item.id === 'missing_namespace_std');
    expect(namespaces).toHaveLength(1);
    expect(namespaces[0].line).toBe(1);
  });

  it('collapses static and compiler missing_closing_brace into one issue at the opening brace', () => {
    const code = '#include <iostream>\nusing namespace std;\nint main() {\n    cout << 1;\n    return 0;\n';
    const result = failed("main.cpp:5:13: error: expected '}' at end of input");
    const braces = collectTeacherDiagnostics({ code, result }).filter((item) => item.id === 'missing_closing_brace');
    expect(braces).toHaveLength(1);
    expect(braces[0].line).toBe(3);
  });

  it('detects missing semicolons on stream, assignment, call, and brace-initializer lines', () => {
    const cases: Array<[string, number]> = [
      ['int main() {\n    in >> saved\n    return 0;\n}', 2],
      ['int main() {\n    total = total + score\n    return 0;\n}', 2],
      ['int main() {\n    int a[3] = {1, 2, 3}\n    return 0;\n}', 2],
      ['int main() {\n    out.close()\n    return 0;\n}', 2],
    ];
    for (const [code, line] of cases) {
      expect(collectTeacherDiagnostics({ code }).some((item) => item.id === 'missing_semicolon' && item.line === line)).toBe(true);
    }
  });

  it('flags wrong stream direction on ofstream and ifstream variables', () => {
    const code = '#include <fstream>\nusing namespace std;\nint main() { ofstream out("x"); out >> 1; ifstream in("x"); in << 1; }';
    const issues = issuesFromDiagnostics(collectTeacherDiagnostics({ code }), code);
    expect(issues.filter((issue) => issue.id === 'wrong_stream_direction')).toHaveLength(2);
  });

  it('suppresses a compiler missing_semicolon cascade on a line that already ends with a semicolon', () => {
    const code = '#include <iostream>\n#include <fstream>\nusing namespace std;\nint main() {\n    ofstream out("scores.txt);\n    out << "80";\n    return 0;\n}';
    const result = failed("main.cpp:5:24: error: missing terminating \" character\nmain.cpp:6:13: error: expected ')' before ';' token");
    const diagnostics = collectTeacherDiagnostics({ code, result });
    expect(diagnostics.some((item) => item.id === 'unterminated_string' && item.line === 5)).toBe(true);
    expect(diagnostics.some((item) => item.id === 'missing_semicolon' && item.line === 6)).toBe(false);
  });
});
