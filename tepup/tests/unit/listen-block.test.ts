import { describe, it, expect } from 'vitest';
import { checkBlock, STRICT_BLOCK_SCHEMAS } from '@/lib/schemas/blocks';
import { validateContributorBlocks } from '@/lib/schemas/content-validation';

const clip = (id: string, meaning = 'xin chào') => ({ id, audio: '/audio/x.mp3', text: 'नमस्ते', roman: 'namaste', meaning });

const valid = {
  intro: { type: 'listen', mode: 'intro', clips: [clip('a')] },
  'pick-meaning': {
    type: 'listen',
    mode: 'pick-meaning',
    clips: [clip('a')],
    options: [
      { id: '1', text: 'xin chào', isCorrect: true },
      { id: '2', text: 'cảm ơn', isCorrect: false },
      { id: '3', text: 'vâng', isCorrect: false },
      { id: '4', text: 'tạm biệt', isCorrect: false },
    ],
  },
  'pick-audio': { type: 'listen', mode: 'pick-audio', clips: [clip('a'), clip('b', 'cảm ơn')], answerId: 'b' },
  match: { type: 'listen', mode: 'match', clips: [clip('a'), clip('b', 'cảm ơn')] },
  build: {
    type: 'listen',
    mode: 'build',
    clips: [clip('a')],
    tiles: [
      { id: 't1', text: 'नमस्ते' },
      { id: 't2', text: 'दिदी' },
      { id: 't3', text: 'दाइ' },
    ],
    order: ['t1', 't2'],
  },
  dialogue: { type: 'listen', mode: 'dialogue', clips: [{ ...clip('a'), speaker: 'Sita' }, clip('b')] },
};

describe('listen block schemas', () => {
  for (const [mode, block] of Object.entries(valid)) {
    it(`accepts a valid ${mode} block (normal and strict)`, () => {
      expect(checkBlock(block).ok).toBe(true);
      expect(STRICT_BLOCK_SCHEMAS.listen.safeParse(block).success).toBe(true);
    });
  }

  it('rejects intro with two clips', () => {
    expect(checkBlock({ ...valid.intro, clips: [clip('a'), clip('b')] }).ok).toBe(false);
  });

  it('rejects pick-meaning without exactly one correct option', () => {
    const options = valid['pick-meaning'].options.map((o) => ({ ...o, isCorrect: true }));
    expect(checkBlock({ ...valid['pick-meaning'], options }).ok).toBe(false);
  });

  it('rejects pick-audio whose answerId is missing or has no meaning', () => {
    expect(checkBlock({ ...valid['pick-audio'], answerId: 'zzz' }).ok).toBe(false);
    expect(checkBlock({ ...valid['pick-audio'], clips: [clip('a'), clip('b', '')] }).ok).toBe(false);
  });

  it('rejects match clips without meaning', () => {
    expect(checkBlock({ ...valid.match, clips: [clip('a'), clip('b', '')] }).ok).toBe(false);
  });

  it('rejects build order pointing at unknown or repeated tiles', () => {
    expect(checkBlock({ ...valid.build, order: ['t1', 'nope'] }).ok).toBe(false);
    expect(checkBlock({ ...valid.build, order: ['t1', 't1'] }).ok).toBe(false);
  });

  it('rejects duplicate clip ids', () => {
    expect(checkBlock({ ...valid.match, clips: [clip('a'), clip('a', 'cảm ơn')] }).ok).toBe(false);
  });

  it('strict validation refuses audio from a host outside the allowlist', () => {
    const bad = { ...valid.intro, clips: [{ ...clip('a'), audio: 'https://evil.example/x.mp3' }] };
    const r = validateContributorBlocks([bad]);
    expect(r.ok).toBe(false);
    const good = validateContributorBlocks([valid.intro]);
    expect(good.ok).toBe(true);
  });
});
