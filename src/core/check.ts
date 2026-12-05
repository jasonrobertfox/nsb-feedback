import { MAX_PICKS, type FeedbackPick } from './report.ts';

/**
 * Picks as a server receives them, checked before they are kept: each a part of a page and nothing else, its words cut
 * to their limits, at most MAX_PICKS of them. No dependency, so any app's server checks them the same way.
 */

export class FeedbackInputError extends Error {}

const LIMITS = { words: 300, what: 60, drawnBy: 12, name: 80, path: 400, under: 200, look: 120, comment: 2000, detail: 4000 };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function text(v: unknown, max: number, what: string): string {
  if (typeof v !== 'string') throw new FeedbackInputError(`A pick's ${what} must be words.`);
  if (v.length > max) throw new FeedbackInputError(`A pick's ${what} is longer than ${max} characters.`);
  return v;
}

function pixels(v: unknown, what: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) > 1_000_000) throw new FeedbackInputError(`A pick's ${what} must be a number of pixels.`);
  return v;
}

function numbers<K extends string>(v: unknown, keys: readonly K[], what: string): Record<K, number> {
  if (!isObject(v)) throw new FeedbackInputError(`A pick's ${what} is missing.`);
  return Object.fromEntries(keys.map((k) => [k, pixels(v[k], `${what} ${k}`)])) as Record<K, number>;
}

/** One pick, checked; a FeedbackInputError says what was wrong. */
export function checkPick(v: unknown): FeedbackPick {
  if (!isObject(v)) throw new FeedbackInputError('A pick must be a part of a page.');
  if (!Array.isArray(v.drawnBy)) throw new FeedbackInputError('A pick must name the components that drew it, as a list.');
  if (v.drawnBy.length > LIMITS.drawnBy) throw new FeedbackInputError(`A pick names at most ${LIMITS.drawnBy} components.`);
  const pick: FeedbackPick = {
    words: text(v.words, LIMITS.words, 'words'),
    what: text(v.what, LIMITS.what, 'kind'),
    drawnBy: v.drawnBy.map((n) => text(n, LIMITS.name, 'component')),
    path: text(v.path, LIMITS.path, 'place'),
    under: v.under === null || v.under === undefined ? null : text(v.under, LIMITS.under, 'heading'),
    box: numbers(v.box, ['x', 'y', 'w', 'h'] as const, 'box'),
    window: numbers(v.window, ['w', 'h', 'scrollX', 'scrollY'] as const, 'window'),
    look: text(v.look, LIMITS.look, 'look'),
  };
  if (v.comment !== undefined && v.comment !== null) pick.comment = text(v.comment, LIMITS.comment, 'comment');
  if (v.detail !== undefined && v.detail !== null) {
    if (!isObject(v.detail) || JSON.stringify(v.detail).length > LIMITS.detail) throw new FeedbackInputError(`A pick's detail must be plain JSON of at most ${LIMITS.detail} characters.`);
    pick.detail = v.detail;
  }
  return pick;
}

/** A report's picks, checked: none when there are none. */
export function checkPicks(v: unknown): FeedbackPick[] {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) throw new FeedbackInputError('Picks must be a list.');
  if (v.length > MAX_PICKS) throw new FeedbackInputError(`A report carries at most ${MAX_PICKS} picks.`);
  return v.map(checkPick);
}
