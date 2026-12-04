import { type ReactNode } from 'react';
import { type PickAt } from '../core/pick.ts';
import type { FeedbackAttachment, FeedbackReport } from '../core/report.ts';
import { type FeedbackWords } from './words.ts';
/**
 * One capture tool on every screen of an app (the portal's spec §10, made app-neutral 2026-12-04: Jason, "ensure the
 * architecture for this feadback engine can be mostly selfcontained and application independant so that all of my
 * software projects can use it"). Pressing the button first lets the reporter pick the parts of the page the report
 * is about, on the page itself, or Skip; then the sheet: what was picked, each with a comment of its own, a picture of
 * the window with each pick outlined and numbered, Circle, Box, Arrow and Pen for anything more, and their words. The
 * app decides where it goes (`send`). The layer sits above everything else in the app, so a page that broke can still
 * be reported.
 */
export interface FeedbackProviderProps {
    children?: ReactNode;
    /** Where a report goes: the app's API, a folder, a download, a queue. A refusal throws, its message shown on the sheet. */
    send: (report: FeedbackReport) => Promise<void>;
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
