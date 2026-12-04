/**
 * Shipped means closed (Jason, 2026-10-14: an issue closes "when it's live"). A commit names the issues it fixes on
 * a line of its own, `Reports: #81, #82`, never with GitHub's closing words ("fixes #81"), which close an issue
 * when the commit reaches main, before it is live. Once a release answers with its commit, scripts/deploy.ts closes
 * every issue the commits since production name, as completed, saying when and in which commit; the portal's own
 * pull of closed issues (pullClosedIssues) then marks the report fixed. A commit closes an issue once (Jason,
 * 2026-10-17): reopened, an issue stays open until a later commit names it.
 */
/** The issue numbers on a commit message's Reports: lines. */
export declare function reportsIn(message: string): number[];
/** git log's format for readLog: fields split by \x1f, commits by \x1e. */
export declare const LOG_FORMAT = "%H%x1f%aI%x1f%s%x1f%b%x1e";
export interface Commit {
    sha: string;
    date: string;
    subject: string;
    /** Without the attribution lines and what follows them: for the blog article. */
    body: string;
    /** The whole message after its subject: its Reports: lines can sit among the trailers. */
    message: string;
}
/** The commits in `git log --format=LOG_FORMAT`'s output. */
export declare function readLog(log: string): Commit[];
export type ShippedCommit = Pick<Commit, 'sha' | 'subject' | 'message'>;
/** The commits earlier releases closed an issue for, from the records in its comments. */
export declare function recordedIn(comments: string[]): Set<string>;
/**
 * Closes, as completed, each open issue the commits name, with a line saying when it went live and in which commit.
 * A commit closes an issue once: the comment records every commit it closes the issue for, and a commit recorded
 * before is left out, so an issue a person reopened (its fix is not right) stays open through a later release that
 * re-reads the same commits, until a new commit names it. A commit is recorded only once its issue is closed, so a
 * close GitHub refused is tried again by the next release reading it; and a commit naming an issue already closed
 * (a follow-up to its fix) is added to the record of the comment that closed it, by an edit that tells nobody, so it
 * cannot close the issue after a reopen either. The commits come newest first, as git log gives them: one issue named
 * by several is closed once, saying the newest. Production already runs them, so a failure here is said and never
 * stops the release.
 */
export declare function closeShipped(commits: ShippedCommit[], { token, repo, sha }: {
    token?: string;
    repo?: string;
    sha: string;
}): Promise<void>;
