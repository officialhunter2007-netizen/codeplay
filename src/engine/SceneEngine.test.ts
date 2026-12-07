import { describe, expect, it, vi } from 'vitest';
import { SceneEngine, type SceneEngineHost } from './SceneEngine';
import type { ExecutionResult, Scene } from '../types/scene';
import { firstWordChallenge } from '../packs/cpp/scenes/firstWord';

const successful: ExecutionResult = { ok: true, stdout: 'مرحبا', stderr: '', compileOutput: '', exitCode: 0, timedOut: false, durationMs: 1 };

function makeHost(scenes: Scene[] = []) {
  const host: SceneEngineHost = {
    getContext: (result) => ({ code: 'cout;', initialCode: '', output: result?.stdout ?? '', result }),
    say: vi.fn(), setEmotion: vi.fn(), spotlight: vi.fn(), highlightRange: vi.fn(), highlightText: vi.fn(), highlightOutput: vi.fn(), clearHighlights: vi.fn(), blur: vi.fn(), unblur: vi.fn(), annotate: vi.fn(),
    setCode: vi.fn().mockResolvedValue(undefined), editRange: vi.fn(), insertAt: vi.fn(), deleteRange: vi.fn(), clearCode: vi.fn(), snapshot: vi.fn(), restoreCode: vi.fn(), setEditable: vi.fn(), lockRanges: vi.fn(), unlockRanges: vi.fn(), run: vi.fn().mockResolvedValue(undefined),
    onSceneChange: vi.fn(), onWaiting: vi.fn(), onChoices: vi.fn(), onCelebrate: vi.fn(), onConcept: vi.fn(), onStars: vi.fn(), onComplete: vi.fn(), onError: vi.fn(), onProgress: vi.fn(),
    quickCheck: vi.fn(() => [{ id: 'nothing', label: 'تخطٍ' }]),
  };
  return { host, engine: new SceneEngine(scenes, host) };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const scenes: Scene[] = [
  { id: 'intro', next: 'task', steps: [{ say: 'أهلاً', emotion: 'happy' }, { wait_for: { event: 'next' } }, { spotlight: 'editor' }] },
  { id: 'task', steps: [{ say: 'شغّل' }, { wait_for: { event: 'run', check: { type: 'ran_without_error' }, on_success: 'done', hints: ['حاول مجدداً'] } }] },
  { id: 'done', steps: [{ say: 'نجحت' }, { award_stars: { count: 3 } }, { complete_challenge: true }] },
];

describe('SceneEngine', () => {
  it('pauses at next and resumes the same queue', async () => {
    const { host, engine } = makeHost(scenes);
    engine.start();
    await flush();
    expect(host.say).toHaveBeenCalledWith('أهلاً', 'happy');
    expect(host.onWaiting).toHaveBeenCalledWith(expect.objectContaining({ event: 'next' }));
    expect(host.spotlight).not.toHaveBeenCalled();
    engine.next();
    await flush();
    expect(host.spotlight).toHaveBeenCalledWith('editor');
    expect(host.onSceneChange).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'task' }), 1, 3);
    engine.destroy();
  });

  it('branches only after a real successful check', async () => {
    const { host, engine } = makeHost(scenes);
    engine.start('task');
    await flush();
    engine.notifyRun({ ...successful, ok: false, exitCode: 1 });
    await flush();
    expect(host.say).toHaveBeenLastCalledWith('حاول مجدداً', 'encouraging');
    expect(host.onComplete).not.toHaveBeenCalled();
    engine.notifyRun(successful);
    await flush();
    expect(host.onStars).toHaveBeenCalledWith(3);
    expect(host.onComplete).toHaveBeenCalledOnce();
    engine.destroy();
  });

  it('presents choices and resumes after a valid selection', async () => {
    const choiceScenes: Scene[] = [{ id: 'choice', steps: [{ ask_choice: { question: 'ماذا تتوقع؟', options: [{ id: 'a', label: 'أ' }, { id: 'b', label: 'ب' }] } }, { say: 'لنرى' }] }];
    const { host, engine } = makeHost(choiceScenes);
    engine.start();
    await flush();
    expect(host.onChoices).toHaveBeenCalledWith([{ id: 'a', label: 'أ' }, { id: 'b', label: 'ب' }]);
    engine.choose('b');
    await flush();
    expect(host.say).toHaveBeenLastCalledWith('لنرى', undefined);
    engine.destroy();
  });

  it('can complete every scene and branch in the first-word reference challenge', async () => {
    const { host, engine } = makeHost(firstWordChallenge.scenes);
    let sceneId = 'welcome';
    let completed = false;
    const starter = firstWordChallenge.starterCode;
    const triangle = '  *\n ***\n*****';
    const triangleScenes = new Set(['finale', 'triangle-spaces', 'triangle-endl', 'triangle-stars']);

    host.onSceneChange = (scene) => { sceneId = scene.id; };
    host.getContext = (result) => {
      const code = sceneId === 'task-name'
        ? starter.replace('مرحبا', 'سارة')
        : sceneId === 'task-endl'
          ? starter.replace(' << endl', '').replace('مرحبا', 'سارة')
          : starter;
      const stdout = sceneId === 'task-more'
        ? 'سارة\nأنا أتعلم C++\n'
        : triangleScenes.has(sceneId)
          ? triangle
          : sceneId === 'task-name'
            ? 'سارة\n'
            : result?.stdout ?? 'مرحبا\n';
      return { code, initialCode: starter, output: stdout, result, expectedOutput: triangleScenes.has(sceneId) ? triangle : undefined };
    };
    host.onWaiting = (wait) => {
      window.setTimeout(() => {
        if (wait?.event === 'next') engine.next();
        else if (wait?.event === 'choice') engine.choose('nothing');
        else if (wait?.event === 'line') engine.notifyLine(6);
        else if (wait?.event === 'bug_hunt') engine.notifyBugHunt();
        else if (wait?.event === 'run') {
          const compileError = sceneId === 'semicolon';
          engine.notifyRun(compileError
            ? { ...successful, ok: false, stdout: '', exitCode: 1, compileOutput: "main.cpp:5: error: expected ';'" }
            : { ...successful, stdout: host.getContext().output });
        }
      }, 1);
    };
    host.onComplete = () => { completed = true; };

    engine.start();
    await vi.waitFor(() => expect(completed).toBe(true), { timeout: 4000 });
    expect(host.onConcept).toHaveBeenCalled();
    expect(host.onCelebrate).toHaveBeenCalled();
    expect(host.onError).not.toHaveBeenCalled();
    engine.destroy();
  });
});
