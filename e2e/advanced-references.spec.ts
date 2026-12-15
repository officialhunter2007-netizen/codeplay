import { expect, test, type APIRequestContext, type APIResponse } from '@playwright/test';
import type { Challenge, CheckCondition } from '../src/types/scene';
import { loopsChallenge } from '../src/packs/cpp/scenes/loops';
import { functionsChallenge } from '../src/packs/cpp/scenes/functions';
import { arraysChallenge } from '../src/packs/cpp/scenes/arrays';
import { stringsChallenge } from '../src/packs/cpp/scenes/strings';
import { charsChallenge } from '../src/packs/cpp/scenes/chars';
import { applyCodeReplacements } from '../src/engine/checks';
import { evaluateCodeStructure } from '../src/engine/CodeStructure';

interface MutationCondition {
  type: 'mutate_and_run';
  referenceCode: string;
  tests: Array<{ input: string; hidden?: boolean; replacements?: Array<{ from: string; to: string }> }>;
}
interface StructureCondition {
  type: 'code_structure';
  rule: Parameters<typeof evaluateCodeStructure>[0]['rule'];
  name?: string;
  minimum?: number;
  beforeMain?: boolean;
  parameters?: number;
  returnsValue?: boolean;
}
interface TaskEntry {
  sceneId: string;
  mutation: MutationCondition;
  structures: StructureCondition[];
}

function collect(condition: CheckCondition, mutations: MutationCondition[], structures: StructureCondition[]): void {
  if (condition.type === 'mutate_and_run') mutations.push(condition as unknown as MutationCondition);
  if (condition.type === 'code_structure') structures.push(condition as unknown as StructureCondition);
  if (condition.type === 'all' || condition.type === 'any') {
    condition.conditions.forEach((child) => collect(child, mutations, structures));
  }
  if (condition.type === 'not') collect(condition.condition, mutations, structures);
}

function tasks(challenge: Challenge): TaskEntry[] {
  const entries: TaskEntry[] = [];
  for (const scene of challenge.scenes) {
    for (const step of scene.steps) {
      if (!('give_task' in step)) continue;
      const mutations: MutationCondition[] = [];
      const structures: StructureCondition[] = [];
      collect(step.give_task.check, mutations, structures);
      for (const mutation of mutations) entries.push({ sceneId: scene.id, mutation, structures });
    }
  }
  return entries;
}

const challenges = [loopsChallenge, functionsChallenge, arraysChallenge, stringsChallenge, charsChallenge];

async function postExecution(request: APIRequestContext, code: string, stdin: string): Promise<APIResponse> {
  let response: APIResponse | undefined;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    response = await request.post('/api/execute', { data: { code, stdin, runTimeoutMs: 2000 } });
    if (response.status() !== 429) return response;
    const retryAfter = Number(response.headers()['retry-after']);
    const delay = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 16_000;
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
  return response!;
}

for (const challenge of challenges) {
  test(`@piston ${challenge.id}: every reference and structural check really works`, async ({ request }) => {
    test.setTimeout(300_000);
    const entries = tasks(challenge);
    expect(entries.length, `${challenge.id} tasks`).toBeGreaterThanOrEqual(6);

    for (const entry of entries) {
      for (const condition of entry.structures) {
        expect(
          evaluateCodeStructure(condition, entry.mutation.referenceCode),
          `${challenge.id}/${entry.sceneId}: AST ${condition.rule}`,
        ).toBe(true);
      }

      const outputs: string[] = [];
      for (const testCase of entry.mutation.tests) {
        const reference = applyCodeReplacements(entry.mutation.referenceCode, testCase.replacements ?? []);
        expect(reference, `${challenge.id}/${entry.sceneId}: mutation anchor`).not.toBeNull();
        const response = await postExecution(request, reference ?? '', testCase.input);
        if (!response.ok()) {
          throw new Error(`${challenge.id}/${entry.sceneId}: HTTP ${response.status()} ${await response.text()}`);
        }
        const result = await response.json() as { ok: boolean; stdout: string; compileOutput: string; stderr: string };
        expect(result.ok, `${challenge.id}/${entry.sceneId}: ${result.compileOutput || result.stderr}`).toBe(true);
        outputs.push(result.stdout);
      }
      expect(new Set(outputs.map((output) => output.trimEnd())).size, `${challenge.id}/${entry.sceneId}: varied behavior`).toBeGreaterThan(1);
    }
  });
}

const projectExpectations: Array<{ id: string; challenge: Challenge; input: string; fragments: string[] }> = [
  {
    id: 'loops', challenge: loopsChallenge, input: '4\n',
    fragments: ['=== لوحة الرقم 4 ===', 'العدّ التنازلي: 4 3 2 1 انطلق!', '4 × 3 = 12', '*\n**\n***\n****', 'المجموع من 1 إلى 4: 10', '4 رقم زوجي'],
  },
  {
    id: 'functions', challenge: functionsChallenge, input: '6\n4\n',
    fragments: ['======\nالمستطيل 6 × 4\nالمساحة: 24\n======'],
  },
  {
    id: 'arrays', challenge: arraysChallenge, input: '80\n90\n70\n100\n60\n',
    fragments: ['1) 80', '5) 60', 'المجموع: 400', 'المتوسط: 80', 'أعلى درجة: 100'],
  },
  {
    id: 'strings', challenge: stringsChallenge, input: 'level\ne\n',
    fragments: ['الطول: 5', 'أول حرف: l', 'آخر حرف: l', 'بالعكس: level', 'عدد e: 2', 'الكلمة متناظرة: نعم'],
  },
  {
    id: 'chars', challenge: charsChallenge, input: '1\nmoon\n13\n',
    fragments: ['النتيجة: zbba'],
  },
];

for (const expectation of projectExpectations) {
  test(`@piston ${expectation.id}: final project output matches the learning contract`, async ({ request }) => {
    const project = tasks(expectation.challenge).find((entry) => entry.sceneId === `${expectation.id}-project`);
    expect(project, `${expectation.id}-project`).toBeDefined();
    const response = await postExecution(request, project!.mutation.referenceCode, expectation.input);
    const result = await response.json() as { ok: boolean; stdout: string; compileOutput: string };
    expect(result.ok, result.compileOutput).toBe(true);
    for (const fragment of expectation.fragments) expect(result.stdout).toContain(fragment);
  });
}
