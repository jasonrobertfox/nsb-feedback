import type { FeedbackReport, FeedbackSent } from './report.ts';
/**
 * A report sent from the browser to the app's own server to be filed as a GitHub issue (Jason, 2026-12-05: "The feed
 * back engine should always be logging bugs as GitHub issues for whatever repository it is attached to"). The server's
 * end is `handleFeedback` (nsb-feedback/server). With no `send` of the app's own, the provider sends every report this
 * way.
 */
/** Where the provider posts a report unless told otherwise. */
export declare const DEFAULT_ENDPOINT = "/api/feedback";
export interface PostOptions {
    /** The server's address for reports; `/api/feedback` unless given. */
    endpoint?: string;
    /** Headers the app adds (a dev server's write token). */
    headers?: () => Record<string, string>;
    /** A stand-in for the browser's fetch (tests). */
    fetch?: typeof fetch;
}
/**
 * Post the report; what became of it: the issue (and where the server keeps it besides), or, kept by the server but not
 * filed, why not and where. Anything else throws an Error whose message says why in words, for the app to keep the
 * report another way (the provider's `onUnsent`) or the sheet to show.
 */
export declare function postReport(report: FeedbackReport, o?: PostOptions): Promise<FeedbackSent>;
export interface DeliverOptions extends PostOptions {
    /** The app's own place for reports; given, the report goes there and nothing is filed by the provider. */
    send?: (report: FeedbackReport) => Promise<void>;
    /**
     * A report that could not be filed and that the server did not keep: the app keeps it (a queue to download) and
     * answers where, in words for the sheet. Without it the sheet shows why and the report waits there to be sent again.
     */
    onUnsent?: (report: FeedbackReport, why: string) => string | void | Promise<string | void>;
}
/**
 * What the provider does with a report: the app's own `send` if it has one (nothing more to say: undefined); else filed
 * through the endpoint, and if that fails and the server kept it nowhere, handed to `onUnsent`. Throws only when the
 * report is kept nowhere, its message saying why, for the sheet.
 */
export declare function deliverReport(report: FeedbackReport, o: DeliverOptions): Promise<FeedbackSent | undefined>;
