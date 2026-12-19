import type { FeedbackReport, FeedbackSent } from '../core/report.ts';
/**
 * The words the button, the picker and the sheet say, plain (NSB's rule: never "said"/"to say" for filling something
 * in). The sheet asks one thing, for an issue or an idea alike (Jason, 2026-12-18: "Just go right to what's the issue,
 * or what's your idea"). An app gives its own for any of them: the portal says one thing to NSB's people and another
 * to its clients.
 */
export interface FeedbackWords {
    /** The button at the bottom right of every screen. */
    trigger: string;
    /** Beside the button while the app shows how to report. */
    pointer: string;
    /** The sheet's heading: what its one field asks. */
    heading: string;
    /** The one field's placeholder. */
    placeholder: string;
    /**
     * What the sheet says once the report has gone. `sent` is what became of it when the provider filed it (no `send` of
     * the app's own): the issue, or why it was not filed and where it is kept.
     */
    sent: (report: FeedbackReport, sent?: FeedbackSent) => string;
}
/** The sheet's words once a report has gone: the issue by its number and address, or why not and where it is kept. */
export declare function sentWords(_r: FeedbackReport, s?: FeedbackSent): string;
export declare const DEFAULT_WORDS: FeedbackWords;
