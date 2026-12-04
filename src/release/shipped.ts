/**
 * Shipped means closed (Jason, 2026-10-14: an issue closes "when it's live"). A commit names the issues it fixes on
 * a line of its own, `Reports: #81, #82`, never with GitHub's closing words ("fixes #81"), which close an issue
 * when the commit reaches main, before it is live. Once a release answers with its commit, scripts/deploy.ts closes
 * every issue the commits since production name, as completed, saying when and in which commit; the portal's own
 * pull of closed issues (pullClosedIssues) then marks the report fixed. A commit closes an issue once (Jason,
 * 2026-10-17): reopened, an issue stays open until a later commit names it.
 */

const LINE = /^reports:(.*)$/gim;

/** The issue numbers on a commit message's Reports: lines. */
export function reportsIn(message: string): number[] {
  const found = new Set<number>();
  for (const [, rest] of message.matchAll(LINE)) for (const [, n] of rest!.matchAll(/#(\d+)/g)) found.add(Number(n));
  return [...found].sort((a, b) => a - b);
}

/** git log's format for readLog: fields split by \x1f, commits by \x1e. */
export const LOG_FORMAT = '%H%x1f%aI%x1f%s%x1f%b%x1e';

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
export function readLog(log: string): Commit[] {
  return log
    .split('\x1e')
    .map((c) => c.trim())
    .filter(Boolean)
    .map((c) => {
      const [sha, date, subject, rest] = c.split('\x1f');
      const message = (rest ?? '').trim();
      return { sha: sha!, date: date!, subject: subject!, body: message.replace(/\n*Co-Authored-By:.*$/gims, '').trim(), message };
    });
}

export type ShippedCommit = Pick<Commit, 'sha' | 'subject' | 'message'>;

const EASTERN = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', dateStyle: 'medium', timeStyle: 'short' });

/** The hidden line a closing comment ends with: the full sha of every commit it closed the issue for. */
const RECORD = /<!-- shipped: ([0-9a-f ]+) -->/g;
const record = (shas: string[]) => `<!-- shipped: ${shas.join(' ')} -->`;
const ONE_RECORD = /<!-- shipped: ([0-9a-f ]+) -->/;
/** A closing comment with `shas` added to its record (a comment from before the records gets one). */
const withRecord = (body: string, shas: string[]) => {
  const m = body.match(ONE_RECORD);
  return m ? body.replace(ONE_RECORD, record([...m[1]!.split(' ').filter(Boolean), ...shas])) : `${body}\n\n${record(shas)}`;
};
/** A comment a release closed an issue with. */
const isClosing = (body: string) => ONE_RECORD.test(body) || body.startsWith('Live in production since ');

/** The commits earlier releases closed an issue for, from the records in its comments. */
export function recordedIn(comments: string[]): Set<string> {
  const shas = new Set<string>();
  for (const body of comments) for (const [, list] of body.matchAll(RECORD)) for (const s of list!.split(' ')) if (s) shas.add(s);
  return shas;
}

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
export async function closeShipped(commits: ShippedCommit[], { token, repo, sha }: { token?: string; repo?: string; sha: string }): Promise<void> {
  const named = new Map<number, ShippedCommit[]>();
  for (const c of commits) for (const n of reportsIn(c.message)) named.set(n, [...(named.get(n) ?? []), c]);
  if (!named.size) return;
  const list = [...named.keys()].map((n) => `#${n}`).join(', ');
  if (!token || !repo) {
    console.log(`\nThis release ships ${list}: close them on GitHub (no GITHUB_TOKEN here to do it).`);
    return;
  }
  const gh = (p: string, init: RequestInit = {}) =>
    fetch(`https://api.github.com/repos/${repo}${p}`, {
      ...init,
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'content-type': 'application/json' },
      signal: AbortSignal.timeout(15_000),
    });
  /** Every comment on an issue, page by page. */
  const commentsOn = async (n: number): Promise<{ id: number; body: string }[]> => {
    const all: { id: number; body: string }[] = [];
    for (let page = 1; ; page++) {
      const r = await gh(`/issues/${n}/comments?per_page=100&page=${page}`);
      if (!r.ok) throw new Error(`GitHub answered ${r.status} for its comments`);
      const got = (await r.json()) as { id: number; body?: string | null }[];
      all.push(...got.map((c) => ({ id: c.id, body: c.body ?? '' })));
      if (got.length < 100) return all;
    }
  };
  const when = EASTERN.format(new Date());
  for (const [n, naming] of named) {
    try {
      const issue = (await (await gh(`/issues/${n}`)).json()) as { state?: string; pull_request?: unknown };
      if (issue.pull_request) continue;
      const comments = await commentsOn(n);
      const before = recordedIn(comments.map((c) => c.body));
      const fresh = naming.filter((c) => !before.has(c.sha));
      if (issue.state !== 'open') {
        const closing = [...comments].reverse().find((c) => isClosing(c.body));
        if (!fresh.length || !closing) continue;
        const edited = await gh(`/issues/comments/${closing.id}`, { method: 'PATCH', body: JSON.stringify({ body: withRecord(closing.body, fresh.map((c) => c.sha)) }) });
        if (!edited.ok) console.log(`::warning title=Commits not recorded::#${n} is closed, but GitHub answered ${edited.status} to recording this release's commits on the comment that closed it.`);
        continue;
      }
      if (!fresh.length) {
        console.log(`Left #${n} open: it was reopened after this release's commits closed it.`);
        continue;
      }
      const closed = await gh(`/issues/${n}`, { method: 'PATCH', body: JSON.stringify({ state: 'closed', state_reason: 'completed' }) });
      if (!closed.ok) throw new Error(`GitHub answered ${closed.status}`);
      const words = `Live in production since ${when} Eastern, in ${sha.slice(0, 7)} (${fresh[0]!.subject}). Not right? Reopen it.\n\n${record(fresh.map((c) => c.sha))}`;
      const said = await gh(`/issues/${n}/comments`, { method: 'POST', body: JSON.stringify({ body: words }) }).catch((e: Error) => e);
      if (said instanceof Error || !said.ok) {
        console.log(`::warning title=Issue closed without its comment::#${n} is closed, but the comment saying when it went live was not posted: ${said instanceof Error ? said.message : `GitHub answered ${said.status}`}`);
        continue;
      }
      console.log(`Closed #${n}: ${fresh[0]!.subject}`);
    } catch (e) {
      console.log(`::warning title=Issue not closed::#${n} ships in this release but could not be closed: ${(e as Error).message}`);
    }
  }
}
