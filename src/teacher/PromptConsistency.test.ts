import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { redactTelemetryEvent } from '../engine/telemetry';

describe('prompt consistency and privacy', () => {
  it('removes contradictory execution fields and legacy 14-step JSON instructions', () => {
    const environment = readFileSync('src/packs/cpp/environment.md', 'utf8');
    const prompt = readFileSync('src/packs/cpp/prompt.md', 'utf8');
    expect(environment).not.toContain('اعتمد على `last_run`');
    expect(environment).not.toContain('و`structured_errors` و`static_findings`');
    expect(environment).toContain('static_findings');
    expect(prompt).not.toContain('14 خطوة');
    expect(prompt).toContain('JSON Lines');
    expect(prompt).toContain('220');
  });

  it('keeps student code and teacher message bodies out of telemetry', () => {
    const event = redactTelemetryEvent('teacher.message', {
      source: 'run_review', kind: 'diagnostic', original: 'نص الطالب السري', spoken: 'النص المنطوق',
      code: 'cout << "private";', stdout: 'secret output', error_ids: ['missing_semicolon'],
    });
    expect(event.original).toBeUndefined();
    expect(event.spoken).toBeUndefined();
    expect(event.code).toBeUndefined();
    expect(event.stdout).toBeUndefined();
    expect(event.source).toBe('run_review');
    expect(event.error_ids).toEqual(['missing_semicolon']);
  });

  it('never logs raw partial model output or actions in Fastify warnings', () => {
    const director = readFileSync('server/director.ts', 'utf8');
    expect(director).not.toContain('partialLine:');
    expect(director).not.toContain('parsedActions:');
  });
});
