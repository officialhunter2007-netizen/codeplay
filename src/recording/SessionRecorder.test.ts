import { createElement, act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SessionRecorder from './SessionRecorder';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const replay = vi.hoisted(() => ({
  startSessionReplay: vi.fn(),
}));

vi.mock('./SessionReplay', () => ({
  startSessionReplay: replay.startSessionReplay,
}));

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('SessionRecorder automatic capture', () => {
  let host: HTMLDivElement;
  let root: Root;
  let replayStop: ReturnType<typeof vi.fn>;
  let getDisplayMedia: ReturnType<typeof vi.fn>;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    replayStop = vi.fn();
    replay.startSessionReplay.mockReset();
    replay.startSessionReplay.mockReturnValue({ stop: replayStop });
    getDisplayMedia = vi.fn();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getDisplayMedia },
    });
    fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/recordings/config')) {
        return jsonResponse({ enabled: true, inactivityCutMs: 10_000, idleFinalizeMs: 600_000 });
      }
      if (url.endsWith('/api/recordings/start')) {
        return jsonResponse({ id: 'rec-test-session', token: 'test-recording-token-value', format: 'replay' }, 201);
      }
      return jsonResponse({ ok: true }, 202);
    });
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: undefined });
  });

  it('records lightweight DOM changes automatically and exposes only the optional voice button', async () => {
    act(() => {
      root.render(createElement(SessionRecorder, {
        user: { id: 'amr', name: 'عمرو خالد', role: 'reviewer' },
      }));
    });
    for (let index = 0; index < 10 && replay.startSessionReplay.mock.calls.length === 0; index += 1) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    }

    expect(replay.startSessionReplay).toHaveBeenCalledTimes(1);
    const micButton = host.querySelector('button.reviewer-mic-button');
    expect(micButton).not.toBeNull();
    expect(micButton?.textContent).toContain('تسجيل صوتي');
    expect(micButton?.getAttribute('aria-pressed')).toBe('false');
    expect(host.querySelector('aside, video')).toBeNull();
    expect(getDisplayMedia).not.toHaveBeenCalled();

    const startCall = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/api/recordings/start'));
    expect(startCall).toBeDefined();
    expect(JSON.parse(String((startCall?.[1] as RequestInit | undefined)?.body))).toMatchObject({ format: 'rrweb' });

    const options = replay.startSessionReplay.mock.calls[0]?.[0] as {
      upload: (events: Array<{ type: number; timestamp: number }>) => Promise<void>;
    };
    await act(async () => {
      await options.upload([{ type: 2, timestamp: 1_000 }]);
    });
    const batchCall = fetchMock.mock.calls.find(([url]) => String(url).includes('/replay?seq=0'));
    expect(batchCall).toBeDefined();
    expect(JSON.parse(String((batchCall?.[1] as RequestInit | undefined)?.body))).toEqual({
      events: [{ type: 2, timestamp: 1_000 }],
    });
  });
});
