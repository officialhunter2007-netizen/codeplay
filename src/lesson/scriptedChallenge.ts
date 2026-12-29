/**
 * دروس تُعرض مشاهدها كما كُتبت حرفياً. لا يقودها النموذج
 * حتى لو كان MODEL_ONLY مفعّلاً في config/flags.json.
 */
export function isScriptedChallenge(worldId: string, challengeId: string): boolean {
  return worldId === 'cpp' && ['input', 'conditions', 'loops', 'functions', 'arrays', 'vectors', 'records', 'text', 'saving', 'pass-by-ref', 'ptr-basics', 'pointer-arrays', 'dynamic-memory'].includes(challengeId);
}

/** جلسة محفوظة من وضع النموذج لا تصلح للمشاهد: رسالتها وكودها من درس آخر. */
export function usableSession<T extends { sceneId: string }>(session: T | undefined, scripted: boolean): T | undefined {
  return scripted && session?.sceneId === 'model' ? undefined : session;
}
