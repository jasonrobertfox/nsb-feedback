import type { FeedbackReport, FeedbackSent } from '../core/report.ts';

/**
 * The words the button, the picker and the sheet say, plain (NSB's rule: never "said"/"to say" for filling something
 * in). An app gives its own for any of them: the portal says one thing to NSB's people and another to its clients.
 */
export interface FeedbackWords {
  /** The button at the bottom right of every screen. */
  trigger: string;
  /** Beside the button while the app shows how to report. */
  pointer: string;
  bug: string;
  feature: string;
  bugHint: string;
  featureHint: string;
  /**
   * What the sheet says once the report has gone. `sent` is what became of it when the provider filed it (no `send` of
   * the app's own): the issue, or why it was not filed and where it is kept.
   */
  sent: (report: FeedbackReport, sent?: FeedbackSent) => string;
}

const kind = (r: FeedbackReport) => (r.issueType === 'feature' ? 'Feature request' : 'Bug');
const stop = (s: string) => (/[.?]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);

/** The sheet's words once a report has gone: the issue by its number and address, or why not and where it is kept. */
export function sentWords(r: FeedbackReport, s?: FeedbackSent): string {
  const kept = s?.kept ? ` ${stop(s.kept)}` : '';
  if (s?.issue) return `${kind(r)} filed on GitHub as issue #${s.issue.number}${s.issue.url ? ` (${s.issue.url})` : ''}.${kept}`;
  if (s?.notFiled) return `Not filed on GitHub: ${stop(s.notFiled)}${kept}`;
  return `${kind(r)} sent. Thank you.`;
}

export const DEFAULT_WORDS: FeedbackWords = {
  trigger: 'Feedback',
  pointer: 'This one, on every screen',
  bug: 'Report bug',
  feature: 'Request feature',
  bugHint: 'Something not working right.',
  featureHint: 'Something the app should do.',
  sent: sentWords,
};
