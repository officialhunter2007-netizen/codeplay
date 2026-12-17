import { describe, expect, it } from 'vitest';
import { applyRecordingEvents, buildFfmpegArgs } from '../../server/recordings';
import { buildReplayFfmpegArgs, replayFrameTimes } from '../../server/replayRenderer';

type Timeline = Parameters<typeof applyRecordingEvents>[0];

function timeline(): Timeline {
  return {
    activeSinceMs: 0,
    gapStartMs: null,
    gapKind: null,
    ranges: [],
    cuts: [],
  };
}

describe('session recording timeline', () => {
  it('keeps active ranges and removes idle and hidden gaps', () => {
    const state = timeline();
    applyRecordingEvents(state, [
      { type: 'away', atMs: 4_000 },
      { type: 'active', atMs: 20_000 },
      { type: 'hidden', atMs: 30_000 },
      { type: 'visible', atMs: 50_000 },
      { type: 'away', atMs: 60_000 },
    ]);

    expect(state.ranges).toEqual([
      { startMs: 0, endMs: 4_000 },
      { startMs: 20_000, endMs: 30_000 },
      { startMs: 50_000, endMs: 60_000 },
    ]);
    expect(state.cuts).toEqual([
      { kind: 'idle', startMs: 4_000, endMs: 20_000 },
      { kind: 'hidden', startMs: 30_000, endMs: 50_000 },
    ]);
  });

  it('uses the exact HEVC review specification without audio', () => {
    const args = buildFfmpegArgs('/tmp/source.webm', '/tmp/final.mp4', [
      { startMs: 0, endMs: 2_000 },
      { startMs: 15_000, endMs: 18_000 },
    ]);
    const filter = args[args.indexOf('-filter_complex') + 1];

    expect(args).toContain('libx265');
    expect(args[args.indexOf('-preset') + 1]).toBe('slow');
    expect(args[args.indexOf('-crf') + 1]).toBe('30');
    expect(args[args.indexOf('-r') + 1]).toBe('5');
    expect(args).toContain('-an');
    expect(filter).toContain('fps=5');
    expect(filter).toContain('scale=1280:720');
    expect(filter).toContain('concat=n=2');
    expect(filter).toContain('trim=start=0.000:end=2.000');
    expect(filter).toContain('trim=start=15.000:end=18.000');
  });

  it('renders kept ranges at ten frames per second in full HD HEVC', () => {
    const frames = replayFrameTimes([
      { startMs: 0, endMs: 1_000 },
      { startMs: 5_000, endMs: 6_000 },
    ]);
    expect(frames).toHaveLength(20);
    expect(frames.slice(0, 10)).toEqual([0, 100, 200, 300, 400, 500, 600, 700, 800, 900]);
    expect(frames.slice(10)).toEqual([5_000, 5_100, 5_200, 5_300, 5_400, 5_500, 5_600, 5_700, 5_800, 5_900]);

    const args = buildReplayFfmpegArgs('/tmp/final.mp4');
    expect(args).toContain('image2pipe');
    expect(args[args.indexOf('-vcodec') + 1]).toBe('png');
    expect(args[args.indexOf('-framerate') + 1]).toBe('10');
    expect(args[args.indexOf('-vf') + 1]).toContain('1920:1080');
    expect(args).toContain('libx265');
    expect(args[args.indexOf('-preset') + 1]).toBe('medium');
    expect(args[args.indexOf('-crf') + 1]).toBe('18');
    expect(args[args.indexOf('-r') + 1]).toBe('10');
    expect(args).toContain('-an');
  });
});
