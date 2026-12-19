import { type ReactNode } from 'react';
import { type PickAt } from '../core/pick.ts';
import type { FeedbackAttachment, FeedbackReport, FeedbackSent } from '../core/report.ts';
import { type FeedbackWords } from './words.ts';
/**
 * One capture tool on every screen of an app (the portal's spec §10, made app-neutral 2026-12-04: Jason, "ensure the
 * architecture for this feadback engine can be mostly selfcontained and application independant so that all of my
 * software projects can use it"). Pressing the button first lets the reporter pick the parts of the page the report
 * is about, on the page itself, or Skip; then the sheet, which asks one thing, the issue or idea (Jason, 2026-12-18:
 * "Just go right to what's the issue, or what's your idea"), then lists what was picked, each with a comment of its own
 * if the reporter writes one, beside a picture of the window with each pick outlined and numbered and the marks drawn on
 * the page (the first bar's Circle, Box, Arrow and Pen) burnt in where they were. A report is filed as a GitHub issue through the app's endpoint (`handleFeedback` on its server; Jason, 2026-12-05:
 * "make it part of the feedback package so every app gets it"), or goes wherever the app's own `send` puts it. The layer
 * sits above everything else in the app, so a page that broke can still be reported.
 */
export interface FeedbackProviderProps {
    children?: ReactNode;
    /**
     * Where a report goes, if the app keeps reports its own way: its API, a folder, a download, a queue. A refusal throws,
     * its message shown on the sheet. Without it, every report is posted to `endpoint` to be filed as a GitHub issue.
     */
    send?: (report: FeedbackReport) => Promise<void>;
    /** Where reports are posted to be filed: `/api/feedback` unless given. */
    endpoint?: string;
    /** Headers the app adds to that post (a dev server's write token). */
    headers?: () => Record<string, string>;
    /**
     * A report that could not be filed and that the server kept nowhere, with why: the app keeps it (a queue to download)
     * and answers where, in words the sheet shows after why. Without it the sheet shows why and the report waits there.
     */
    onUnsent?: (report: FeedbackReport, why: string) => string | void | Promise<string | void>;
    /** Told once a report has gone, and what became of it (undefined after the app's own send). */
    onSent?: (report: FeedbackReport, sent: FeedbackSent | undefined) => void;
    /** Whether the button shows (the portal: only to someone signed in). */
    show?: boolean;
    words?: Partial<FeedbackWords>;
    /** What the app says about the screen as the report is sent: plain JSON. */
    where?: () => Record<string, unknown>;
    /** What the app sends beside the picture (its state, the console's last lines). */
    attachments?: () => FeedbackAttachment[] | Promise<FeedbackAttachment[]>;
    /** What the app says of a point picked where the page cannot (a part of a 3D scene on a canvas). */
    pickAt?: PickAt;
    /** A note above the words (the portal: you are seeing it as a client). */
    note?: ReactNode;
    /** The build the app runs, sent with the report. */
    build?: string;
    /** A refusal in the app's own words; its message otherwise. */
    errorWords?: (e: unknown) => string;
}
export declare function FeedbackProvider(props: FeedbackProviderProps): import("react").JSX.Element;
