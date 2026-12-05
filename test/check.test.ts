import { describe, expect, it } from 'vitest';
import { checkPicks, FeedbackInputError } from '../src/core/check.ts';
import { MAX_PICKS } from '../src/core/report.ts';

const one = {
  words: 'Test',
  what: 'p',
  drawnBy: ['Page'],
  path: 'main › p',
  under: null,
  box: { x: 0, y: 0, w: 1, h: 1 },
  window: { w: 100, h: 100, scrollX: 0, scrollY: 0 },
  look: '16px Inter',
};

/** Picks as a server receives them: parts of a page and nothing else. */
describe('picks a server receives', () => {
  it('keeps a part of a page as it came, its comment and the app’s detail with it', () => {
    expect(checkPicks([one])).toEqual([one]);
    expect(checkPicks([{ ...one, comment: 'Test: wrong', detail: { member: 'T1' } }])[0]).toMatchObject({ comment: 'Test: wrong', detail: { member: 'T1' } });
    expect(checkPicks(undefined)).toEqual([]);
  });

  it('drops what is not a part of a page', () => {
    expect(Object.keys(checkPicks([{ ...one, extra: 'Test: smuggled' }])[0]!)).not.toContain('extra');
  });

  it('refuses too many, too long, or not a page’s part, in words', () => {
    const refused = (v: unknown) => {
      try {
        checkPicks(v);
      } catch (e) {
        return e instanceof FeedbackInputError ? e.message : `not ours: ${String(e)}`;
      }
      return null;
    };
    expect(refused(Array.from({ length: MAX_PICKS + 1 }, () => one))).toMatch(/at most 20/);
    expect(refused([{ ...one, words: 'x'.repeat(301) }])).toMatch(/words is longer/);
    expect(refused([{ ...one, comment: 'x'.repeat(2001) }])).toMatch(/comment is longer/);
    expect(refused([{ ...one, drawnBy: Array.from({ length: 13 }, () => 'Test') }])).toMatch(/at most 12 components/);
    // Missing altogether is missing, not too many.
    expect(refused([{ ...one, drawnBy: undefined }])).toBe('A pick must name the components that drew it, as a list.');
    expect(refused([{ ...one, box: { x: 'a', y: 0, w: 1, h: 1 } }])).toMatch(/box x/);
    expect(refused([{ ...one, detail: [1] }])).toMatch(/plain JSON/);
    expect(refused('Test')).toMatch(/must be a list/);
  });
});
