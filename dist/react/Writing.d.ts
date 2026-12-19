import type { FeedbackAbout, FeedbackAttachment, FeedbackReport } from '../core/report.ts';
import type { Picked } from './Picker.tsx';
import type { FeedbackWords } from './words.ts';
/**
 * The sheet's one question and what goes with it (Jason, 2026-12-18: "Just go right to what's the issue, or what's
 * your idea, or like, what are you thinking? And then you can add commentary if you want"): the issue or idea first,
 * the only field Send waits on; then the parts picked, numbered as on the picture, each with a comment of its own if
 * the reporter writes one; then the picture's switch and Send. Pure, so its rules are tested without a browser.
 */
/** Send waits for the issue or idea alone: a comment on a picked part never stands in for it. */
export declare const canSend: (body: string, sending: boolean) => boolean;
/** The report the sheet sends: its words trimmed, a pick's comment kept only when written. A report has no kind. */
export declare function reportFrom(o: {
    body: string;
    about: FeedbackAbout | null;
    picks: Picked[];
    screen: string;
    context: FeedbackReport['context'];
    where: Record<string, unknown>;
    screenshot: string | null;
    annotated: boolean;
    attachments: FeedbackAttachment[];
}): FeedbackReport;
export interface WritingColumnProps {
    words: FeedbackWords;
    picks: Picked[];
    about: FeedbackAbout | null;
    body: string;
    onBody: (body: string) => void;
    onComment: (i: number, comment: string) => void;
    onTakeOut: (i: number) => void;
    onPickAgain: () => void;
    /** Whether anything was drawn on the page. */
    marked?: boolean;
    /** Whether a picture of the screen was taken (or is being taken), so it can be left out. */
    hasPicture: boolean;
    includeShot: boolean;
    onIncludeShot: (include: boolean) => void;
    sending: boolean;
    error: string | null;
    onSend: () => void;
    /** Beside the picture, with room for more lines. */
    large: boolean;
}
export declare function WritingColumn(p: WritingColumnProps): import("react").JSX.Element;
