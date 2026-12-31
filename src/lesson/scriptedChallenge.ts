/**
 * دروس تُعرض مشاهدها كما كُتبت حرفياً. لا يقودها النموذج
 * حتى لو كان MODEL_ONLY مفعّلاً في config/flags.json.
 */
export function isScriptedChallenge(worldId: string, challengeId: string): boolean {
  return (worldId === 'python' && challengeId === 'python-invoice') || (worldId === 'cpp' && challengeId === 'static-members') || (worldId === 'cpp' && ['input', 'math', 'conditions', 'loops', 'functions', 'arrays', 'vectors', 'records', 'text', 'saving', 'pass-by-ref', 'ptr-basics', 'pointer-arrays', 'dynamic-memory', 'classes', 'object-lists', 'constructors', 'init-lists', 'enum-states', 'copy-constructor', 'const-objects', 'const-members'].includes(challengeId));
}

/** جلسة محفوظة من وضع النموذج لا تصلح للمشاهد: رسالتها وكودها من درس آخر. */
export function usableSession<T extends { sceneId: string }>(
  session: T | undefined,
  scripted: boolean,
  sceneIds?: readonly string[],
): T | undefined {
  if (scripted && session?.sceneId === 'model') return undefined;
  // درس أُعيد بناؤه: مشهد محفوظ لم يعد موجوداً يبدأ الدرس من أوله.
  if (scripted && session && sceneIds && !sceneIds.includes(session.sceneId)) return undefined;
  return session;
}
