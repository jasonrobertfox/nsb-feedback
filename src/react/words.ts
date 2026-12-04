import type { FeedbackReport } from '../core/report.ts';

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
  /** What the sheet says once the report has gone. */
  sent: (report: FeedbackReport) => string;
}

export const DEFAULT_WORDS: FeedbackWords = {
  trigger: 'Feedback',
  pointer: 'This one, on every screen',
  bug: 'Report bug',
  feature: 'Request feature',
  bugHint: 'Something not working right.',
  featureHint: 'Something the app should do.',
  sent: (r) => `${r.issueType === 'feature' ? 'Feature request' : 'Bug'} sent. Thank you.`,
};
