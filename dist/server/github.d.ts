/**
 * The few calls a report needs of GitHub's REST API, for one repository: make an issue, change it, read it, comment on
 * it, and keep a report's picture on a side branch so the issue can show it without the app's storage being public.
 * The app holds the token and passes its own fetch (a test replaces it); every call is bounded in time, so a queue
 * that waits on GitHub never stalls behind it.
 */
export interface GitHubOptions {
    token: string;
    /** owner/name */
    repo: string;
    fetch?: typeof fetch;
    /** How long one call may take; 30 seconds unless said. */
    timeoutMs?: number;
    /** Asked before every call that writes: an app that must refuse writes at times (a dry run) throws here. */
    beforeWrite?: () => void;
}
/** GitHub refused, in its own words where it gave them. */
export declare class GitHubError extends Error {
    readonly status: number;
    constructor(message: string, status: number);
}
export interface GitHubIssue {
    number: number;
    url: string | null;
}
export interface GitHubIssueState {
    state?: string;
    state_reason?: string | null;
}
export type GitHub = ReturnType<typeof gitHub>;
export declare function gitHub(o: GitHubOptions): {
    call: (path: string, init?: RequestInit) => Promise<Response>;
    ensureBranch: (branch: string) => Promise<void>;
    createIssue(issue: {
        title: string;
        body: string;
        labels?: string[];
    }): Promise<GitHubIssue>;
    /** Its labels, state, title or body changed: only what is given. */
    updateIssue(n: number, change: {
        labels?: string[];
        state?: "open" | "closed";
        state_reason?: "completed" | "not_planned" | "reopened";
        title?: string;
        body?: string;
    }): Promise<void>;
    /** Its state as GitHub has it; null when GitHub would not say. */
    getIssue(n: number): Promise<GitHubIssueState | null>;
    comment(n: number, body: string): Promise<void>;
    /**
     * A report's picture kept on a side branch (feedback/<year>/<month>/<id>.jpg), made if missing, and its address
     * for the issue to show; one already there is left as it was.
     */
    putPicture(p: {
        branch: string;
        id: string;
        createdAt: Date;
        jpeg: Uint8Array;
    }): Promise<string>;
    /**
     * Any file kept on a branch (a report's attachments beside its picture), the branch made if missing; one already
     * there is left as it was. Its address on GitHub, to link.
     */
    putFile(p: {
        branch: string;
        path: string;
        content: string | Uint8Array;
        message: string;
    }): Promise<string>;
    /** A label made on the repository if it is not there (a 422 is one made a moment ago). */
    ensureLabel(l: {
        name: string;
        color: string;
        description?: string;
    }): Promise<void>;
};
