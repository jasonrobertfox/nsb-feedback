import type { FeedbackAbout, IssueType } from '../core/report.ts';
export interface FeedbackState {
    /** What the screen is about, as it pinned it: sent with a report opened from it. */
    about: FeedbackAbout | null;
    setAbout: (about: FeedbackAbout | null) => void;
    /** Start a report: picking first, then the sheet, already a bug or a feature if given, about a record if given (the screen's otherwise). */
    open: (o?: {
        issueType?: IssueType;
        about?: FeedbackAbout | null;
    }) => void;
    /** Whether the app is showing how to report: the button is pointed at meanwhile. */
    how: boolean;
    showHow: (open: boolean) => void;
}
export declare const FeedbackContext: import("react").Context<FeedbackState | null>;
export declare function useFeedback(): FeedbackState;
/** Declare what this screen is about (a record on it), for as long as it is shown. */
export declare function useFeedbackAbout(about: FeedbackAbout | null): void;
