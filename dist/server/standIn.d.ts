/**
 * A stand-in for GitHub's REST API, as a fetch to pass as `fetch` (handleFeedback's options, gitHub's): enough of it for
 * a report to be filed (the repository, its branches, files, labels and issues), kept in memory and numbered from 1, or
 * failing every call with a 503. For tests, and for trying an app with `FEEDBACK_GITHUB=fake` or `fake-fail`
 * (feedbackOptionsFromEnv). Nothing reaches GitHub.
 */
/** What the stand-in was asked: each call's method, path and body. */
export interface StandInCall {
    method: string;
    path: string;
    body: Record<string, unknown> | null;
}
export interface StandInIssue {
    number: number;
    title: string;
    body: string;
    labels: string[];
    created_at: string;
}
export declare function standInGitHub(fails?: boolean): {
    fetch: typeof fetch;
    calls: StandInCall[];
    branches: Set<string>;
    files: Map<string, string>;
    labels: Set<string>;
    issues: StandInIssue[];
};
