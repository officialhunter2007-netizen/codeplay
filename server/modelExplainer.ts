import type { CodeRange, ExecutionResult } from '../src/types/scene';
import { validateModelExplanation } from '../src/teacher/ModelExplainer';
import { decideTeacher, collectTeacherDiagnostics } from '../src/teacher/TeacherDecision';
import { candidateHiddenEdits } from './hiddenFixer';
import { sanitizeCompilerOutput } from '../src/teacher/DiagnosticsCollector';
import type { TeacherLevel, TeacherSource } from '../src/teacher/types';
import { modelProfiles, requestTeacherModel, type ModelRequester, type ModelProfile } from './modelProfiles';

export interface ExplainerInput {
  code: string;
  result?: ExecutionResult | null;
  localCandidate?: { id: string; line: number | null; range?: CodeRange };
  compilerDiagnostics?: Array<{ line: number; column: number; severity: string; message: string }>;
  level?: TeacherLevel;
  fixAllowed?: boolean;
}

export interface ExplainerResult {
  source: TeacherSource;
  message: string;
  root?: { id: string; line: number; range?: CodeRange };
  usage: { input: number; output: number; durationMs: number };
  reasons: string[];
}

export async function explainWithModel(input: ExplainerInput, requester: ModelRequester = requestTeacherModel, profile: ModelProfile = modelProfiles.deepseek): Promise<ExplainerResult> {
  const level = input.level ?? 1;
  const local = decideTeacher({ code: input.code, result: input.result, positionStreak: level, conceptStreak: level });
  const fallback = (reasons: string[]): ExplainerResult => ({
    source: 'fallback', message: local.message, root: local.root ? { id: local.root.id, line: local.root.line ?? 1, range: local.root.range } : undefined,
    usage: { input: 0, output: 0, durationMs: 0 }, reasons,
  });
  if (process.env.AI_MOCK === 'true') return fallback(['mock']);
  const diagnostics = input.compilerDiagnostics ?? sanitizeCompilerOutput(`${input.result?.compileOutput ?? ''}\n${input.result?.stderr ?? ''}`).diagnostics;
  const payload = {
    schema_version: 1,
    code: input.code.slice(0, 50_000),
    local_candidate: input.localCandidate ?? (local.root ? { id: local.root.id, line: local.root.line, range: local.root.range } : null),
    compiler_diagnostics: diagnostics.slice(0, 8).map((item) => ({ line: item.line, column: item.column, severity: item.severity, message: item.message.slice(0, 240) })),
    level,
    fix_allowed: input.fixAllowed === true,
  };
  const system = 'أنت معلم C++ عربي. راجع المرشح المحلي والتشخيص المنقّى، وأعد JSON فقط بالمخطط {"schema_version":1,"decision":"accept_local|correct_local|reject_local","root":{"id":"...","line":5},"message":"نص عربي ≤220 حرفاً","evidence":["..."],"confidence":0.9}. لا تغيّر نصاً حرفياً من كود الطالب، ولا تخترع مواضع، ولا تعط حلاً قبل المستوى 3.';
  let lastReasons = ['provider_unavailable'];
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await requester(system, `<student_data>${JSON.stringify(payload)}</student_data>`, profile);
      const candidateRepairs = candidateHiddenEdits(input.code, collectTeacherDiagnostics({ code: input.code, result: input.result })).map((edit) => edit.replacement);
      const guarded = validateModelExplanation(response.text, {
        code: input.code,
        level,
        localCandidate: input.localCandidate ?? (local.root ? { id: local.root.id, line: local.root.line } : undefined),
        allowedRepairs: [...candidateRepairs, 'int main()', 'int main() {', '#include <iostream>', 'using namespace std;', '}', ')', '<<', ';'],
        allowedText: diagnostics.map((diagnostic) => diagnostic.message),
      });
      if (guarded.ok && guarded.value) {
        return {
          source: 'model_verified',
          message: guarded.value.message,
          root: guarded.value.root,
          usage: { input: response.inputTokens, output: response.outputTokens, durationMs: response.durationMs },
          reasons: [],
        };
      }
      lastReasons = guarded.reasons;
    } catch {
      lastReasons = ['provider_unavailable'];
    }
  }
  return fallback(lastReasons);
}
