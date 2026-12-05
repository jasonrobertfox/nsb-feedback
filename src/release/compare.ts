import { closeShipped, type ShippedCommit } from './shipped.ts';

/**
 * What a release carries, read from GitHub's compare rather than a checkout's history, so a deploy job (GitHub Actions'
 * push event gives `before` and `sha`) can close the issues its commits name with no history fetched.
 */

/** Whether a value is a full commit id: a new branch's push event gives forty noughts for `before`. */
export function isCommit(v: unknown): v is string {
  return typeof v === 'string' && /^[0-9a-f]{40}$/i.test(v) && !/^0+$/.test(v);
}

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
export async function commitsBetween(o: CompareOptions): Promise<ShippedCommit[]> {
  const doFetch = o.fetch ?? fetch;
  const all: ShippedCommit[] = [];
  for (let page = 1; ; page++) {
    const res = await doFetch(`https://api.github.com/repos/${o.repo}/compare/${o.before}...${o.sha}?per_page=100&page=${page}`, {
      headers: { authorization: `Bearer ${o.token}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'nsb-feedback' },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`GitHub answered ${res.status} to the compare`);
    const got = (((await res.json()) as { commits?: { sha: string; commit: { message: string } }[] }).commits ?? []).map((c) => {
      const [subject = '', ...rest] = c.commit.message.split('\n');
      return { sha: c.sha, subject, message: rest.join('\n').trim() };
    });
    all.push(...got);
    if (got.length < 100) break;
  }
  // GitHub lists them oldest first.
  return all.reverse();
}

/**
 * A release's issues closed: every issue the commits between `before` and `sha` name on a `Reports:` line, closed as
 * completed once each (closeShipped). Nothing when `before` is no commit (a new branch) or no token is given.
 */
export async function closeRelease(o: Omit<CompareOptions, 'token'> & { token?: string }): Promise<void> {
  if (!o.token || !isCommit(o.before) || !isCommit(o.sha)) return;
  await closeShipped(await commitsBetween({ ...o, token: o.token }), { token: o.token, repo: o.repo, sha: o.sha });
}
