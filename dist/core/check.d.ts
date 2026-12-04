import { type FeedbackPick } from './report.ts';
/**
 * Picks as a server receives them, checked before they are kept: each a part of a page and nothing else, its words cut
 * to their limits, at most MAX_PICKS of them. No dependency, so any app's server checks them the same way.
 */
export declare class FeedbackInputError extends Error {
}
/** One pick, checked; a FeedbackInputError says what was wrong. */
export declare function checkPick(v: unknown): FeedbackPick;
/** A report's picks, checked: none when there are none. */
export declare function checkPicks(v: unknown): FeedbackPick[];
