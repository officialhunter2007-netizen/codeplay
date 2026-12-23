import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_TEACHER_MODEL, modelProfiles, requestTeacherModel } from '../../server/modelProfiles';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('active teacher model transport', () => {
  it('routes active teaching back to DeepSeek while retaining the tested Claude profile as dormant rollback', () => {
    expect(modelProfiles.deepseek.provider).toBe('deepseek');
    expect(modelProfiles.deepseek.model).toContain('deepseek');
    expect(modelProfiles.deepseek.maxTokens).toBeGreaterThanOrEqual(1200);
    expect(modelProfiles.deepseek.jsonObject).toBe(true);
    expect(DEFAULT_TEACHER_MODEL).toBe('anthropic/claude-sonnet-5.6');
    expect(modelProfiles.teacher.provider).toBe('anthropic');
    expect(modelProfiles.teacher.outputConfig).toEqual({ effort: 'low' });
  });

  it('uses the OpenAI-compatible TokenRouter chat endpoint by default for DeepSeek', async () => {
    const previous = { key: process.env.ANTHROPIC_API_KEY, url: process.env.DEEPSEEK_BASE_URL, model: process.env.DEEPSEEK_MODEL };
    process.env.ANTHROPIC_API_KEY = 'unit-test-placeholder';
    process.env.DEEPSEEK_BASE_URL = 'https://api.tokenrouter.com/v1';
    process.env.DEEPSEEK_MODEL = 'deepseek/deepseek-v4.1-flash-1214';
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      model: 'deepseek/deepseek-v4.1-flash-1214',
      choices: [{ message: { content: '{"verdict":"pass"}' } }],
      usage: { prompt_tokens: 29, completion_tokens: 42 },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    try {
      const result = await requestTeacherModel('system prompt', 'user evidence');
      expect(result.text).toBe('{"verdict":"pass"}');
      expect(result.inputTokens).toBe(29);
      expect(result.outputTokens).toBe(42);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
      expect(url).toBe('https://api.tokenrouter.com/v1/chat/completions');
      expect(init.method).toBe('POST');
      expect((init.headers as Record<string, string>).Authorization).toBe('Bearer unit-test-placeholder');
      const body = JSON.parse(String(init.body)) as Record<string, unknown>;
      expect(body.model).toBe('deepseek/deepseek-v4.1-flash-1214');
      expect(body.stream).toBe(false);
      expect(body.temperature).toBe(0);
      expect(body.response_format).toEqual({ type: 'json_object' });
      expect(body.messages).toEqual([{ role: 'system', content: 'system prompt' }, { role: 'user', content: 'user evidence' }]);
      expect(body.max_tokens).toBe(1400);
    } finally {
      if (previous.key === undefined) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = previous.key;
      if (previous.url === undefined) delete process.env.DEEPSEEK_BASE_URL; else process.env.DEEPSEEK_BASE_URL = previous.url;
      if (previous.model === undefined) delete process.env.DEEPSEEK_MODEL; else process.env.DEEPSEEK_MODEL = previous.model;
    }
  });
});
