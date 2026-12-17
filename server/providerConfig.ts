export const DEFAULT_DEEPSEEK_MODEL = 'deepseek/deepseek-v4.1-flash-1214';
export const DEFAULT_DEEPSEEK_BASE_URL = 'https://api.tokenrouter.com/v1';

export function deepSeekBaseUrl(): string {
  return (process.env.DEEPSEEK_BASE_URL ?? DEFAULT_DEEPSEEK_BASE_URL).replace(/\/$/, '');
}

export function deepSeekModel(): string {
  return process.env.DEEPSEEK_MODEL ?? DEFAULT_DEEPSEEK_MODEL;
}

export function deepSeekApiKey(): string | undefined {
  const base = deepSeekBaseUrl();
  if (base.includes('tokenrouter.com')) {
    return process.env.ANTHROPIC_API_KEY || process.env.DEEPSEEK_API_KEY;
  }
  return process.env.DEEPSEEK_API_KEY;
}
