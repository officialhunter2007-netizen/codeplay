import { deepSeekApiKey, deepSeekBaseUrl, deepSeekModel } from './providerConfig';

export type TeacherModelId = 'teacher' | 'haiku' | 'sonnet' | 'deepseek';

/** Active teaching model: Claude Sonnet 5.6 via TokenRouter native Messages. DeepSeek remains a configured fallback. */
export const DEFAULT_TEACHER_MODEL = 'anthropic/claude-sonnet-5.6';

export interface ModelProfile {
  provider: 'anthropic' | 'deepseek';
  model: string;
  maxTokens: number;
  temperature: number;
  thinking?: { type: 'disabled' } | { type: 'enabled'; budget_tokens: number };
  jsonObject?: boolean;
  /** Provider-specific adaptive-thinking effort (Claude Sonnet 5.6 supports low/medium/high). */
  outputConfig?: Record<string, unknown>;
  timeoutMs?: number;
}

export const modelProfiles: Record<TeacherModelId, ModelProfile> = {
  teacher: {
    provider: 'anthropic', model: process.env.TEACHER_MODEL ?? DEFAULT_TEACHER_MODEL,
    maxTokens: 1800, temperature: 0, outputConfig: { effort: 'low' }, timeoutMs: 60_000,
  },
  haiku: {
    provider: 'anthropic', model: process.env.HAIKU_MODEL ?? 'anthropic/claude-haiku-5.5',
    maxTokens: 700, temperature: 0, thinking: { type: 'disabled' },
  },
  sonnet: {
    provider: 'anthropic', model: process.env.SONNET_MODEL ?? 'anthropic/claude-sonnet-5.5',
    maxTokens: 1800, temperature: 0, thinking: { type: 'enabled', budget_tokens: 768 },
  },
  deepseek: {
    provider: 'deepseek', model: deepSeekModel(),
    maxTokens: 1400, temperature: 0, jsonObject: true,
  },
};

export interface ModelResponse {
  text: string;
  inputTokens: number;
  outputTokens: number;
  durationMs: number;
}

export type ModelRequester = (system: string, user: string, profile?: ModelProfile) => Promise<ModelResponse>;

export const requestTeacherModel: ModelRequester = async (system, user, profile = modelProfiles.teacher) => {
  const started = Date.now();
  const timeout = AbortSignal.timeout(profile.timeoutMs ?? (profile.provider === 'anthropic' ? 60_000 : 20_000));
  if (profile.provider === 'deepseek') {
    const key = deepSeekApiKey();
    if (!key) throw new Error('model_unavailable');
    const base = deepSeekBaseUrl();
    const response = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      signal: timeout,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: profile.model,
        max_tokens: profile.maxTokens,
        temperature: profile.temperature,
        stream: false,
        enable_thinking: process.env.DEEPSEEK_ENABLE_THINKING === 'true',
        ...(process.env.DEEPSEEK_ENABLE_THINKING === 'true' ? {} : { thinking: { type: 'disabled' }, reasoning: { enabled: false } }),
        ...(profile.jsonObject ? { response_format: { type: 'json_object' } } : {}),
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      }),
    });
    if (!response.ok) throw new Error(`provider_${response.status}`);
    const data = await response.json() as { choices?: Array<{ message?: { content?: string } }>; usage?: { prompt_tokens?: number; completion_tokens?: number } };
    return {
      text: data.choices?.[0]?.message?.content?.trim() ?? '',
      inputTokens: data.usage?.prompt_tokens ?? 0,
      outputTokens: data.usage?.completion_tokens ?? 0,
      durationMs: Date.now() - started,
    };
  }
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error('model_unavailable');
  const response = await fetch(process.env.ANTHROPIC_BASE_URL ?? 'https://api.anthropic.com/v1/messages', {
    method: 'POST',
    signal: timeout,
    headers: { 'Content-Type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: profile.model,
      max_tokens: profile.maxTokens,
      ...(profile.thinking ? { thinking: profile.thinking } : {}),
      ...(profile.outputConfig ? { output_config: profile.outputConfig } : {}),
      system,
      messages: [{ role: 'user', content: user }],
    }),
  });
  if (!response.ok) throw new Error(`provider_${response.status}`);
  const data = await response.json() as { content?: Array<{ type: string; text?: string }>; usage?: { input_tokens?: number; output_tokens?: number } };
  return {
    text: (data.content ?? []).filter((part) => part.type === 'text').map((part) => part.text ?? '').join('').trim(),
    inputTokens: data.usage?.input_tokens ?? 0,
    outputTokens: data.usage?.output_tokens ?? 0,
    durationMs: Date.now() - started,
  };
};
