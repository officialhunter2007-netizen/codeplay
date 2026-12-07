export const appConfig = {
  name: 'CodePlay',
  defaultLanguage: 'ar',
  defaultWorld: 'cpp',
  executionEndpoint: '/api/execute',
  maxOutputCharacters: 64_000,
  autosaveKey: 'codeplay-progress-v1',
} as const;
