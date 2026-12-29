import { describe, expect, it } from 'vitest';
import { isScriptedChallenge, usableSession } from './scriptedChallenge';

describe('scripted challenge', () => {
  it('keeps the C++ input challenge on its written scenes only', () => {
    expect(isScriptedChallenge('cpp', 'input')).toBe(true);
    expect(isScriptedChallenge('python', 'input')).toBe(false);
    expect(isScriptedChallenge('cpp', 'math')).toBe(true);
    expect(isScriptedChallenge('cpp', 'variables')).toBe(false);
  });

  it('drops a model-led saved session', () => {
    expect(usableSession({ sceneId: 'model' }, true)).toBeUndefined();
    expect(usableSession({ sceneId: 'in-city' }, true)).toEqual({ sceneId: 'in-city' });
    expect(usableSession({ sceneId: 'model' }, false)).toEqual({ sceneId: 'model' });
  });
});
