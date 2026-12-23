import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_TEACHER_MODEL, modelProfiles, requestTeacherModel } from '../../server/modelProfiles';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('active teacher model transport', () => {
  it('selects Claude Sonnet 5.6 through TokenRouter native Messages and retains DeepSeek as configured fallback', () => {
    expect(modelProfiles.teacher.provider).toBe('anthropic');
    expect(modelProfiles.teacher.model).toBe(DEFAULT_TEACHER_MODEL);
    expect(DEFAULT_TEACHER_MODEL).toBe('anthropic/claude-sonnet-5.6');
    expect(modelProfiles.teacher.outputConfig).toEqual({ effort: 'low' });
    expect(modelProfiles.deepseek.provider).toBe('deepseek');
    expect(modelProfiles.deepseek.model).toContain('deepseek');
    expect(modelProfiles.deepseek.jsonObject).toBe(true);
  });

  it('uses native Messages by default for Claude and omits unsupported temperature/JSON-mode parameters', async () => {
    const previous = { key: process.env.ANTHROPIC_API_KEY, url: process.env.ANTHROPIC_BASE_URL };
    process.env.ANTHROPIC_API_KEY = 'unit-test-placeholder';
    process.env.ANTHROPIC_BASE_URL = 'https://api.tokenrouter.com/v1/messages';
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      content: [{ type: 'text', text: '{"verdict":"pass"}' }],
      usage: { input_tokens: 29, output_tokens: 42 },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    try {
      const result = await requestTeacherModel('system prompt', 'user evidence');
      expect(result.text).toBe('{"verdict":"pass"}');
      expect(result.inputTokens).toBe(29);
      expect(result.outputTokens).toBe(42);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
      expect(url).toBe('https://api.tokenrouter.com/v1/messages');
      expect(init.method).toBe('POST');
      const headers = init.headers as Record<string, string>;
      expect(headers['x-api-key']).toBe('unit-test-placeholder');
      expect(headers['anthropic-version']).toBe('2023-06-01');
      const body = JSON.parse(String(init.body)) as Record<string, unknown>;
      expect(body.model).toBe('anthropic/claude-sonnet-5.6');
      expect(body.max_tokens).toBe(1800);
      expect(body.output_config).toEqual({ effort: 'low' });
      expect(body.system).toBe('system prompt');
      expect(body.messages).toEqual([{ role: 'user', content: 'user evidence' }]);
      expect(body).not.toHaveProperty('temperature');
      expect(body).not.toHaveProperty('response_format');
      expect(body).not.toHaveProperty('thinking');
    } finally {
      if (previous.key === undefined) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = previous.key;
      if (previous.url === undefined) delete process.env.ANTHROPIC_BASE_URL; else process.env.ANTHROPIC_BASE_URL = previous.url;
    }
  });
});
