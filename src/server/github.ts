/**
 * The few calls a report needs of GitHub's REST API, for one repository: make an issue, change it, read it, comment on
 * it, and keep a report's picture on a side branch so the issue can show it without the app's storage being public.
 * The app holds the token and passes its own fetch (a test replaces it); every call is bounded in time, so a queue
 * that waits on GitHub never stalls behind it.
 */

const API = 'https://api.github.com';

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
export class GitHubError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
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

export function gitHub(o: GitHubOptions) {
  const doFetch = o.fetch ?? fetch;
  /** One call, its path under the API's root. */
  const call = async (path: string, init: RequestInit = {}): Promise<Response> => {
    if (init.method && init.method !== 'GET') o.beforeWrite?.();
    return doFetch(`${API}${path}`, {
      signal: AbortSignal.timeout(o.timeoutMs ?? 30_000),
      ...init,
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${o.token}`,
        'x-github-api-version': '2022-11-28',
        'content-type': 'application/json',
        'user-agent': 'nsb-feedback',
        ...init.headers,
      },
    });
  };
  const repo = (path: string, init?: RequestInit) => call(`/repos/${o.repo}${path}`, init);
  const refused = async (res: Response, what: string) => {
    const said = ((await res.json().catch(() => null)) as { message?: string } | null)?.message;
    return new GitHubError(said ?? `${what}: HTTP ${res.status}`, res.status);
  };

  /** A branch, made from the default branch's head if it is not there. */
  const ensureBranch = async (branch: string): Promise<void> => {
    if ((await repo(`/git/ref/heads/${branch}`)).ok) return;
    const info = await repo('');
    if (!info.ok) throw new GitHubError(`GitHub repo ${o.repo}: HTTP ${info.status}`, info.status);
    const { default_branch } = (await info.json()) as { default_branch: string };
    const head = await repo(`/git/ref/heads/${default_branch}`);
    const { object } = (await head.json()) as { object: { sha: string } };
    const made = await repo('/git/refs', { method: 'POST', body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: object.sha }) });
    if (!made.ok && made.status !== 422) throw new GitHubError(`Could not create ${branch}: HTTP ${made.status}`, made.status);
  };

  return {
    call,
    ensureBranch,

    async createIssue(issue: { title: string; body: string; labels?: string[] }): Promise<GitHubIssue> {
      const res = await repo('/issues', { method: 'POST', body: JSON.stringify(issue) });
      const made = (await res.json().catch(() => ({}))) as { number?: number; html_url?: string; message?: string };
      if (!res.ok || !made.number) throw new GitHubError(made.message ?? `HTTP ${res.status}`, res.status);
      return { number: made.number, url: made.html_url ?? null };
    },

    /** Its labels, state, title or body changed: only what is given. */
    async updateIssue(n: number, change: { labels?: string[]; state?: 'open' | 'closed'; state_reason?: 'completed' | 'not_planned' | 'reopened'; title?: string; body?: string }): Promise<void> {
      const res = await repo(`/issues/${n}`, { method: 'PATCH', body: JSON.stringify(change) });
      if (!res.ok) throw await refused(res, 'GitHub');
    },

    /** Its state as GitHub has it; null when GitHub would not say. */
    async getIssue(n: number): Promise<GitHubIssueState | null> {
      const res = await repo(`/issues/${n}`);
      return res.ok ? ((await res.json()) as GitHubIssueState) : null;
    },

    async comment(n: number, body: string): Promise<void> {
      const res = await repo(`/issues/${n}/comments`, { method: 'POST', body: JSON.stringify({ body }) });
      if (!res.ok) throw await refused(res, 'GitHub comment');
    },

    /**
     * A report's picture kept on a side branch (feedback/<year>/<month>/<id>.jpg), made if missing, and its address
     * for the issue to show; one already there is left as it was.
     */
    async putPicture(p: { branch: string; id: string; createdAt: Date; jpeg: Uint8Array }): Promise<string> {
      await ensureBranch(p.branch);
      const d = p.createdAt;
      const path = `feedback/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${p.id}.jpg`;
      const res = await repo(`/contents/${path}`, {
        method: 'PUT',
        body: JSON.stringify({ message: `Feedback screenshot ${p.id}`, content: Buffer.from(p.jpeg).toString('base64'), branch: p.branch }),
      });
      if (!res.ok && res.status !== 422) throw new GitHubError(`Screenshot upload failed: HTTP ${res.status}`, res.status);
      return `https://github.com/${o.repo}/blob/${p.branch}/${path}?raw=true`;
    },

    /**
     * Any file kept on a branch (a report's attachments beside its picture), the branch made if missing; one already
     * there is left as it was. Its address on GitHub, to link.
     */
    async putFile(p: { branch: string; path: string; content: string | Uint8Array; message: string }): Promise<string> {
      await ensureBranch(p.branch);
      const content = Buffer.from(typeof p.content === 'string' ? Buffer.from(p.content, 'utf-8') : p.content).toString('base64');
      const res = await repo(`/contents/${p.path}`, { method: 'PUT', body: JSON.stringify({ message: p.message, content, branch: p.branch }) });
      if (!res.ok && res.status !== 422) throw new GitHubError(`Could not keep ${p.path.split('/').pop()}: HTTP ${res.status}`, res.status);
      return `https://github.com/${o.repo}/blob/${p.branch}/${p.path}`;
    },

    /** A label made on the repository if it is not there (a 422 is one made a moment ago). */
    async ensureLabel(l: { name: string; color: string; description?: string }): Promise<void> {
      if ((await repo(`/labels/${encodeURIComponent(l.name)}`)).ok) return;
      const res = await repo('/labels', { method: 'POST', body: JSON.stringify(l) });
      if (!res.ok && res.status !== 422) throw await refused(res, `The label ${l.name}`);
    },
  };
}
