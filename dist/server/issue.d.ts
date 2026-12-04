import type { FeedbackAttachment, FeedbackPick } from '../core/report.ts';
/**
 * A report as a GitHub issue, for whoever works from it (Claude Code, mostly): the reporter's words fenced as data, a
 * table of facts the app chooses, what they picked as the page knew it, the picture, and a link back. Everything a
 * reporter or a page wrote is data in it, never markup and never instructions.
 */
/** An issue's title: the report's first line, cut to 80. */
export declare function issueTitle(body: string): string;
/** A table cell from what someone typed or their browser sent: one line, no cell breaks, no markup. */
export declare const cell: (v: unknown) => string;
/** What a reporter wrote, as data: in a fence longer than any run of backticks in it, so it can never become markup. */
export declare function fenced(text: string, lang?: string): string;
/**
 * The parts of the page the reporter picked, as the page knew them at the click, so whoever works from the issue goes
 * straight to the code that drew each. Every cell is data from the page or the reporter: one line, no markup.
 */
export declare function pickedTable(picks: FeedbackPick[]): string[];
export interface IssueContent {
    /** The reporter's words. */
    body: string;
    /** The facts the app shows in a table under them, in order: a label and its value (blank shows as —). */
    facts: [label: string, value: unknown][];
    picks?: FeedbackPick[];
    /** What the app said about the screen, shown as JSON. */
    where?: Record<string, unknown>;
    /** Text and JSON sent beside the picture, each shown fenced under its name. */
    attachments?: FeedbackAttachment[];
    /** The picture's address, once uploaded; and whether the reporter marked it. */
    screenshotUrl?: string | null;
    annotated?: boolean;
    /** The last line: the report where the app keeps it ("In the portal: https://…"). */
    link?: string | null;
}
/** The issue's body. */
export declare function issueBody(c: IssueContent): string;
