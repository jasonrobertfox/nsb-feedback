import type { FeedbackReport } from '../core/report.ts';
/**
 * Every report a GitHub issue on the repository the app is attached to (Jason, 2026-12-05: "The feed back engine should
 * always be logging bugs as GitHub issues for whatever repository it is attached to"; "make it part of the feedback
 * package so every app gets it"). One door on web-standard Request and Response, so a Netlify Function, a Node server
 * (nodeFeedback) and a Vite dev server's middleware file the same issue: the request checked (POST, JSON, from the app's
 * own pages, no larger than a report can be), the report checked, the picture and the app's attachments kept on a side
 * branch, then the issue linking them, labelled feedback and bug or feature.
 *
 * The token is the server's (GITHUB_TOKEN where the app runs), never the page's: nothing here logs it or sends it
 * anywhere but GitHub.
 */
/**
 * The most one request may carry, in bytes. The picture is the bulk (captureScreen takes the window at up to 1.5 pixels
 * to the point as a JPEG); a Netlify Function takes at most 6 MB in one request (docs.netlify.com, Functions, "Buffered
 * request/response payload"), so this sits under that.
 */
export declare const MAX_REQUEST_BYTES: number;
/** The most reports filed in an hour across everyone, counted on GitHub itself: the one count every instance shares. */
export declare const HOURLY_CAP = 60;
/** The side branch the pictures and the reports' files are kept on. */
export declare const SIDE_BRANCH = "feedback-assets";
/** The most attachments a report carries, and how long each may be. */
export declare const MAX_ATTACHMENTS = 12;
/** The labels a filed report carries, made on the repository the first time they are missing. */
export declare const LABELS: Record<string, {
    color: string;
    description: string;
}>;
/** Every report filed is feedback and a bug: a report has no kind. */
export declare const ISSUE_LABELS: readonly ["feedback", "bug"];
/** What filing came to: the issue, or why not and the status a server answers with. */
export type FileResult = {
    ok: true;
    issue: {
        number: number;
        url: string | null;
    };
} | {
    ok: false;
    status: number;
    message: string;
};
export interface FeedbackServerOptions {
    /** A GitHub token that may write the repository's issues and contents (GITHUB_TOKEN where the app runs). */
    token?: string;
    /** owner/name: the app's own repository (package.json's `repository`, or FEEDBACK_REPO: feedbackOptionsFromEnv). */
    repo?: string | null;
    /** Pages allowed to send reports besides the request's own origin: the site's other addresses, a dev server's. */
    origins?: string[];
    /** A stand-in for GitHub (standInGitHub; tests). */
    fetch?: typeof fetch;
    /** The most one request may carry; MAX_REQUEST_BYTES unless given. */
    maxBytes?: number;
    /** The most reports filed in an hour; HOURLY_CAP unless given. */
    hourlyCap?: number;
    /** The side branch for pictures and files; SIDE_BRANCH unless given. */
    branch?: string;
    /** Facts the app adds to the issue's table, after the report's own. */
    facts?: (report: FeedbackReport) => [label: string, value: unknown][];
    /** Asked before the body is read: words to refuse with (a 403), or null to go on. A dev server's write token, say. */
    allow?: (request: Request) => string | null | Promise<string | null>;
    /**
     * Told of every report that was checked, filed or not, before the answer goes: what it returns is added to the
     * answer. A dev server keeping its own folder answers `{ kept: 'Its folder: …' }`, which the sheet shows.
     */
    kept?: (report: FeedbackReport, filed: FileResult) => Record<string, unknown> | void | Promise<Record<string, unknown> | void>;
}
/**
 * A report as it arrives, checked before anything is kept of it: its words there (a kind an older client sends is let go), the picks
 * as checkPicks reads them, a picture that is a JPEG, attachments with file names. A FeedbackInputError says what was
 * wrong, in words.
 */
export declare function checkReport(raw: unknown): FeedbackReport;
/** The repository from package.json's `repository` field: "owner/name", "github:owner/name", or a github.com address. */
export declare function repoFrom(repository: unknown): string | null;
/**
 * The options from the environment where the app runs: GITHUB_TOKEN; the repository, FEEDBACK_REPO over the app's
 * package.json `repository`; the site's own addresses a Netlify Function is given (URL, DEPLOY_PRIME_URL, DEPLOY_URL) and
 * any in FEEDBACK_ORIGINS (comma separated). FEEDBACK_GITHUB=fake (files) or fake-fail (refuses) puts the stand-in in
 * GitHub's place for trying an app; a deployed function (AWS_LAMBDA_FUNCTION_NAME set) ignores it, so a stray switch can
 * never make the live site claim an issue it did not file.
 */
export declare function feedbackOptionsFromEnv(env: Record<string, string | undefined>, app?: {
    repository?: unknown;
}): FeedbackServerOptions;
/** A file kept on the side branch, by its name and address, for the issue to link. */
export interface KeptFile {
    name: string;
    url: string;
}
/**
 * The issue a report becomes: its title, body and labels. Pure: the addresses of what was kept on the side branch are
 * given. The facts are the report's own (its kind, build, screen, window, browser, what it is about), then the app's;
 * an attachment marked inBody is shown in the body as well as kept as a file.
 */
export declare function issueFor(r: FeedbackReport, kept?: {
    screenshotUrl?: string | null;
    files?: KeptFile[];
    facts?: [string, unknown][];
    branch?: string;
}): {
    title: string;
    body: string;
    labels: string[];
};
/** A report's id on the side branch: when it was filed and a few random letters, so two in a second are two. */
export declare function reportId(now: Date, random?: () => number): string;
/**
 * A report, checked, filed as an issue: the picture and every attachment on the side branch
 * (feedback/<year>/<month>/<id>.jpg and feedback/<year>/<month>/<id>/<name>), then the issue linking them, labelled
 * feedback and bug. Never throws: a refusal comes back in words, with the status to answer.
 */
export declare function fileFeedback(raw: unknown, o: FeedbackServerOptions, at?: {
    now?: Date;
}): Promise<FileResult>;
/**
 * Whether a request may file a report, read from its method and headers alone: POST, as JSON (which another site's page
 * cannot send here without a preflight this door never answers), from the app's own pages or those named, and no larger
 * than a report can be by its length. A refusal in words; null when it may.
 */
export declare function refusal(req: Request, o: Pick<FeedbackServerOptions, 'origins' | 'maxBytes'>): {
    status: number;
    message: string;
    headers?: Record<string, string>;
} | null;
/**
 * The door: `POST /api/feedback` on any server that speaks web Request and Response (a Netlify Function's default
 * export, Deno, Bun, a Node server through nodeFeedback). The request checked, the app asked (`allow`), the body read
 * no further than the limit, the report checked, the issue filed, the app told (`kept`). Every answer is JSON,
 * `{ ok: true, issue }` or `{ ok: false, message }` with whatever `kept` adds, never a stack.
 */
export declare function handleFeedback(req: Request, o: FeedbackServerOptions, at?: {
    now?: Date;
}): Promise<Response>;
