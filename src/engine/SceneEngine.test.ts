import { afterEach, describe, expect, it, vi } from 'vitest';
import { SceneEngine, type SceneEngineHost } from './SceneEngine';
import type { ExecutionResult, Scene } from '../types/scene';
import { firstWordChallenge } from '../packs/cpp/scenes/firstWord';

const successful: ExecutionResult = { ok: true, stdout: 'مرحبا', stderr: '', compileOutput: '', exitCode: 0, timedOut: false, durationMs: 1 };

function makeHost(scenes: Scene[] = []) {
  const host: SceneEngineHost & { isTeacherReading: () => boolean } = {
    getContext: (result) => ({ code: 'cout;', initialCode: '', output: result?.stdout ?? '', result }),
    say: vi.fn(), setEmotion: vi.fn(), spotlight: vi.fn(), highlightRange: vi.fn(), highlightRanges: vi.fn(), highlightText: vi.fn(), highlightOutput: vi.fn(), clearHighlights: vi.fn(), blur: vi.fn(), unblur: vi.fn(), annotate: vi.fn(),
    setCode: vi.fn().mockResolvedValue(undefined), editRange: vi.fn(), insertAt: vi.fn(), deleteRange: vi.fn(), clearCode: vi.fn(), snapshot: vi.fn(), restoreCode: vi.fn(), setEditable: vi.fn(), lockRanges: vi.fn(), unlockRanges: vi.fn(), run: vi.fn().mockResolvedValue(undefined),
    onSceneChange: vi.fn(), onWaiting: vi.fn(), onChoices: vi.fn(), onCelebrate: vi.fn(), onConcept: vi.fn(), onStars: vi.fn(), onComplete: vi.fn(), onError: vi.fn(), onProgress: vi.fn(),
    onHintAvailable: vi.fn(), isTeacherReading: vi.fn(() => false),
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
  afterEach(() => {
    vi.useRealTimers();
  });

  it('pauses at next and resumes the same queue', async () => {
    const { host, engine } = makeHost(scenes);
    engine.start();
    await flush();
    expect(host.say).toHaveBeenCalledWith('أهلاً', 'happy');
    expect(host.onWaiting).toHaveBeenCalledWith(expect.objectContaining({ event: 'next' }));
    expect(host.spotlight).not.toHaveBeenCalledWith('editor');
    engine.next();
    await flush();
    expect(host.spotlight).toHaveBeenCalledWith('editor');
    expect(host.onSceneChange).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'task' }), 1, 3);
    engine.destroy();
  });

  it('forwards all highlight ranges and their style while preserving single-range highlighting', async () => {
    const ranges = [
      { line: 2, from: 1, to: 5 },
      { line: 4, from: 3, to: 8 },
      { line: 7, from: 2, to: 6 },
    ];
    const highlightScenes: Scene[] = [{
      id: 'highlights',
      steps: [
        { highlight_ranges: { ranges, style: 'soft' } },
        { highlight_range: ranges[0] },
      ],
    }];
    const { host, engine } = makeHost(highlightScenes);

    engine.start();
    await flush();

    expect(host.highlightRanges).toHaveBeenCalledExactlyOnceWith(ranges, 'soft');
    expect(host.highlightRange).toHaveBeenCalledExactlyOnceWith(ranges[0]);
    expect(host.onError).not.toHaveBeenCalled();
    engine.destroy();
  });

  it('branches only after a real successful check', async () => {
    const { host, engine } = makeHost(scenes);
    engine.start('task');
    await flush();
    engine.notifyRun({ ...successful, ok: false, exitCode: 1 });
    await flush();
    // A failed run already produced source-specific feedback in the host. The
    // engine must never replace it with a generic scene hint, even on retries.
    expect(host.say).toHaveBeenLastCalledWith('شغّل', undefined);
    expect(host.onComplete).not.toHaveBeenCalled();
    engine.notifyRun({ ...successful, ok: false, exitCode: 1 });
    await flush();
    expect(host.say).toHaveBeenCalledExactlyOnceWith('شغّل', undefined);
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

    host.quickCheck = vi.fn(() => [{ id: 'answer', label: 'إجابة' }]);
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
        else if (wait?.event === 'choice') engine.choose('answer');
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

  it('makes a timed hint available without speaking or emitting duplicates', async () => {
    vi.useFakeTimers();
    const hintScenes: Scene[] = [{
      id: 'hint',
      steps: [{ wait_for: { event: 'run', hint_after_sec: 10, hints: ['راجع نهاية العبارة.'] } }],
    }];
    const { host, engine } = makeHost(hintScenes);

    try {
      engine.start();
      await vi.advanceTimersByTimeAsync(11_999);
      expect(host.onHintAvailable).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(1);
      expect(host.onHintAvailable).toHaveBeenCalledExactlyOnceWith('راجع نهاية العبارة.', 0);
      expect(host.say).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(30_000);
      expect(host.onHintAvailable).toHaveBeenCalledOnce();
      expect(host.say).not.toHaveBeenCalled();
    } finally {
      engine.destroy();
    }
  });

  it('defers hint availability while the teacher is reading and emits it once afterwards', async () => {
    vi.useFakeTimers();
    let reading = true;
    const hintScenes: Scene[] = [{
      id: 'reading-hint',
      steps: [{ wait_for: { event: 'run', hint_after_sec: 10, hints: ['جرّب خطوة صغيرة.'] } }],
    }];
    const { host, engine } = makeHost(hintScenes);
    host.isTeacherReading = () => reading;

    try {
      engine.start();
      await vi.advanceTimersByTimeAsync(42_000);
      expect(host.onHintAvailable).not.toHaveBeenCalled();
      expect(host.say).not.toHaveBeenCalled();

      reading = false;
      await vi.advanceTimersByTimeAsync(15_000);
      expect(host.onHintAvailable).toHaveBeenCalledExactlyOnceWith('جرّب خطوة صغيرة.', 0);
      expect(host.say).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(30_000);
      expect(host.onHintAvailable).toHaveBeenCalledOnce();
    } finally {
      engine.destroy();
    }
  });

  it('ignores duplicate successful run notifications after consuming their wait', async () => {
    const { host, engine } = makeHost(scenes);
    engine.start('task');
    await flush();

    engine.notifyRun(successful);
    engine.notifyRun(successful);
    await flush();
    engine.notifyRun(successful);
    await flush();

    expect(host.onStars).toHaveBeenCalledExactlyOnceWith(3);
    expect(host.onComplete).toHaveBeenCalledOnce();
    expect(host.onSceneChange).toHaveBeenCalledTimes(2);
    expect(host.onSceneChange).toHaveBeenCalledWith(expect.objectContaining({ id: 'done' }), 2, 3);
    engine.destroy();
  });

  it('revokes an already published hint when its wait is consumed', async () => {
    vi.useFakeTimers();
    const hintScenes: Scene[] = [
      { id: 'published-hint', next: 'after-hint', steps: [{ wait_for: { event: 'next', hint_after_sec: 10, hints: ['تلميح قديم'] } }] },
      { id: 'after-hint', steps: [{ wait_for: { event: 'next' } }] },
    ];
    const { host, engine } = makeHost(hintScenes);

    try {
      engine.start();
      await vi.advanceTimersByTimeAsync(12_000);
      expect(host.onHintAvailable).toHaveBeenCalledExactlyOnceWith('تلميح قديم', 0);

      engine.next();
      await vi.advanceTimersByTimeAsync(0);
      expect(host.onHintAvailable).toHaveBeenLastCalledWith('', 0);
      await vi.advanceTimersByTimeAsync(50_000);
      expect(host.onHintAvailable).toHaveBeenCalledTimes(2);
      expect(host.say).not.toHaveBeenCalled();
    } finally {
      engine.destroy();
    }
  });

  it('cancels a stale hint after moving to another scene', async () => {
    vi.useFakeTimers();
    const timedScenes: Scene[] = [
      { id: 'first-hint', next: 'second-hint', steps: [{ wait_for: { event: 'next', hint_after_sec: 10, hints: ['تلميح قديم'] } }] },
      { id: 'second-hint', steps: [{ wait_for: { event: 'next', hint_after_sec: 20, hints: ['تلميح حالي'] } }] },
    ];
    const { host, engine } = makeHost(timedScenes);

    try {
      engine.start();
      await vi.advanceTimersByTimeAsync(5_000);
      engine.next();
      await vi.advanceTimersByTimeAsync(0);
      expect(engine.currentSceneId).toBe('second-hint');

      await vi.advanceTimersByTimeAsync(7_000);
      expect(host.onHintAvailable).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(15_000);
      expect(host.onHintAvailable).toHaveBeenCalledExactlyOnceWith('تلميح حالي', 0);
      expect(host.say).not.toHaveBeenCalled();
    } finally {
      engine.destroy();
    }
  });
});
