import { afterEach, describe, expect, it, vi } from 'vitest';
import { closeRelease, commitsBetween, isCommit } from '../src/release/compare.ts';
import { reportsIn } from '../src/release/shipped.ts';

/** What a release carries, read from GitHub's compare, so a workflow can close issues with no git history checked out. */
describe('the commits between what was live and what is live now', () => {
  it('newest first, each with its subject and the rest of its message, page by page', async () => {
    const asked: string[] = [];
    const page1 = Array.from({ length: 100 }, (_, i) => ({ sha: String(i).padStart(40, 'a'), commit: { message: `Test ${i}\n\nReports: #${i}` } }));
    const page2 = [{ sha: 'b'.repeat(40), commit: { message: 'Newest\n\nReports: #500' } }];
    const f = (async (url: string) => {
      asked.push(url);
      return new Response(JSON.stringify({ commits: url.endsWith('&page=1') ? page1 : page2 }), { status: 200 });
    }) as unknown as typeof fetch;
    const commits = await commitsBetween({ token: 't', repo: 'owner/test-app', before: 'c'.repeat(40), sha: 'd'.repeat(40), fetch: f });
    expect(asked[0]).toBe(`https://api.github.com/repos/owner/test-app/compare/${'c'.repeat(40)}...${'d'.repeat(40)}?per_page=100&page=1`);
    expect(commits).toHaveLength(101);
    expect(commits[0]).toEqual({ sha: 'b'.repeat(40), subject: 'Newest', message: 'Reports: #500' });
    expect(reportsIn(commits[100]!.message)).toEqual([0]);
  });

  it('throws GitHub’s refusal in words', async () => {
    const f = (async () => new Response('{}', { status: 404 })) as unknown as typeof fetch;
    await expect(commitsBetween({ token: 't', repo: 'o/r', before: 'c'.repeat(40), sha: 'd'.repeat(40), fetch: f })).rejects.toThrow('GitHub answered 404 to the compare');
  });

  it('knows a new branch’s before is no commit', () => {
    expect(isCommit('0'.repeat(40))).toBe(false);
    expect(isCommit(undefined)).toBe(false);
    expect(isCommit('abc1234')).toBe(false);
    expect(isCommit('abc1234'.padEnd(40, '0'))).toBe(true);
  });
});

describe('a release closing what it fixes, from a deploy job', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('closes each issue its commits name, as completed, with its comment', async () => {
    const asked: string[] = [];
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', (async (url: string, init: RequestInit = {}) => {
      asked.push(`${init.method ?? 'GET'} ${url.replace('https://api.github.com/repos/owner/test-app', '')}`);
      if (url.includes('/compare/')) return new Response(JSON.stringify({ commits: [{ sha: 'e'.repeat(40), commit: { message: 'Test fix\n\nReports: #7' } }] }));
      if (url.endsWith('/issues/7')) return new Response(JSON.stringify({ state: 'open' }));
      if (url.includes('/issues/7/comments?')) return new Response('[]');
      return new Response('{}');
    }) as typeof fetch);
    await closeRelease({ token: 't', repo: 'owner/test-app', before: 'c'.repeat(40), sha: 'd'.repeat(40) });
    expect(asked).toContain('PATCH /issues/7');
    expect(asked).toContain('POST /issues/7/comments');
  });

  it('does nothing for a new branch or with no token', async () => {
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    await closeRelease({ token: 't', repo: 'o/r', before: '0'.repeat(40), sha: 'd'.repeat(40) });
    await closeRelease({ repo: 'o/r', before: 'c'.repeat(40), sha: 'd'.repeat(40) });
    expect(f).not.toHaveBeenCalled();
  });
});
