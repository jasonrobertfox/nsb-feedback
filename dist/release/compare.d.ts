import { type ShippedCommit } from './shipped.ts';
/**
 * What a release carries, read from GitHub's compare rather than a checkout's history, so a deploy job (GitHub Actions'
 * push event gives `before` and `sha`) can close the issues its commits name with no history fetched.
 */
/** Whether a value is a full commit id: a new branch's push event gives forty noughts for `before`. */
export declare function isCommit(v: unknown): v is string;
export interface CompareOptions {
    token: string;
    /** owner/name */
    repo: string;
    /** What was live: the push's `before`. */
    before: string;
    /** What is live now: the push's `sha`. */
    sha: string;
    fetch?: typeof fetch;
}
/** The commits after `before` up to `sha`, newest first, each with its subject and the rest of its message. */
export declare function commitsBetween(o: CompareOptions): Promise<ShippedCommit[]>;
/**
 * A release's issues closed: every issue the commits between `before` and `sha` name on a `Reports:` line, closed as
 * completed once each (closeShipped). Nothing when `before` is no commit (a new branch) or no token is given.
 */
export declare function closeRelease(o: Omit<CompareOptions, 'token'> & {
    token?: string;
}): Promise<void>;
