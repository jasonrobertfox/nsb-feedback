import { afterEach, describe, expect, it, vi } from 'vitest';
import { closeShipped, readLog, reportsIn } from '../src/release/shipped.ts';

describe('the issues a commit says it fixes', () => {
  it('reads the numbers on its Reports: lines', () => {
    expect(reportsIn('The next gate greyed until reached\n\nWhy and how.\n\nReports: #81, #82\nCo-Authored-By: x')).toEqual([81, 82]);
    expect(reportsIn('a\n\nreports: #7')).toEqual([7]);
    expect(reportsIn('a\n\nReports: #9\nReports: #3 #9')).toEqual([3, 9]);
  });

  it('reads nothing elsewhere: a number in the words, or GitHub’s own closing words, closes nothing', () => {
    expect(reportsIn('Fixes #81 (P-20, #82), see #83')).toEqual([]);
    expect(reportsIn('')).toEqual([]);
  });
});

describe('the commits a release carries, as git log gives them', () => {
  it('keeps the whole message for its Reports: lines, and the body without the attribution for the article', () => {
    const log = 'a1\x1f2026-10-14T10:00:00-04:00\x1fThe fix\x1fWhy.\n\nCo-Authored-By: Claude <x@y>\nReports: #91\n\x1e\nb2\x1f2026-10-13T10:00:00-04:00\x1fWords\x1f\x1e';
    const [fix, words] = readLog(log);
    expect(fix).toEqual({ sha: 'a1', date: '2026-10-14T10:00:00-04:00', subject: 'The fix', body: 'Why.', message: 'Why.\n\nCo-Authored-By: Claude <x@y>\nReports: #91' });
    expect(reportsIn(fix!.message)).toEqual([91]);
    expect(words).toEqual({ sha: 'b2', date: '2026-10-13T10:00:00-04:00', subject: 'Words', body: '', message: '' });
  });
});

describe('closing what a release ships', () => {
  afterEach(() => vi.unstubAllGlobals());

  const A = 'a'.repeat(40);
  const B = 'b'.repeat(40);
  const RELEASE = 'c'.repeat(40);
  /** A closing comment as closeShipped writes one, recording the commits it closed the issue for. */
  const closing = (...shas: string[]) => `Live in production since a day Eastern, in ddddddd (Before). Not right? Reopen it.\n\n<!-- shipped: ${shas.join(' ')} -->`;

  /**
   * GitHub as a map of issue number to its state and its comments, kept as calls change them; every call recorded.
   * `refuse` lists calls answered 502, once each ('PATCH /issues/81').
   */
  function github(issues: Record<number, { state: string; pull_request?: object; comments?: string[] }>, refuse: string[] = []) {
    const calls: { method: string; path: string; body?: unknown }[] = [];
    const refused = [...refuse];
    vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
      const path = url.replace('https://api.github.com/repos/o/r', '');
      const method = init.method ?? 'GET';
      const body = init.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ method, path, body });
      const u = new URL(path, 'https://x');
      const at = refused.indexOf(`${method} ${u.pathname}`);
      if (at >= 0) {
        refused.splice(at, 1);
        return new Response('{}', { status: 502 });
      }
      const parts = u.pathname.split('/');
      if (parts[2] === 'comments') {
        // A comment's own address: its id is its issue's number times a thousand plus its place.
        const id = Number(parts[3]);
        const issue = issues[Math.floor(id / 1000)];
        if (!issue?.comments?.[id % 1000] || method !== 'PATCH') return new Response('{}', { status: 404 });
        issue.comments[id % 1000] = body.body;
        return new Response('{}', { status: 200 });
      }
      const number = Number(parts[2]);
      const issue = issues[number];
      if (!issue) return new Response('{}', { status: 404 });
      if (parts[3] === 'comments') {
        if (method === 'POST') {
          (issue.comments ??= []).push(body.body);
          return new Response('{}', { status: 201 });
        }
        const per = Number(u.searchParams.get('per_page') ?? 30);
        const page = Number(u.searchParams.get('page') ?? 1);
        const all = (issue.comments ?? []).map((body, i) => ({ id: number * 1000 + i, body }));
        return new Response(JSON.stringify(all.slice((page - 1) * per, page * per)), { status: 200 });
      }
      if (method === 'PATCH') issue.state = body.state;
      return new Response(JSON.stringify(method === 'GET' ? { state: issue.state, pull_request: issue.pull_request } : {}), { status: 200 });
    });
    return calls;
  }
  const writes = (calls: { method: string }[]) => calls.filter((c) => c.method !== 'GET');

  it('closes each open issue named once, as completed, saying when and in the newest commit naming it, recording them all', async () => {
    const calls = github({ 81: { state: 'open' }, 82: { state: 'closed' }, 83: { state: 'open', pull_request: {} } });
    const commits = [
      { sha: B, subject: 'The second', message: 'Reports: #81' },
      { sha: A, subject: 'The first', message: 'Reports: #81, #82, #83' },
    ];
    await closeShipped(commits, { token: 't', repo: 'o/r', sha: RELEASE });
    expect(writes(calls)).toEqual([
      { method: 'PATCH', path: '/issues/81', body: { state: 'closed', state_reason: 'completed' } },
      {
        method: 'POST',
        path: '/issues/81/comments',
        body: { body: expect.stringMatching(new RegExp(`^Live in production since .+ Eastern, in ccccccc \\(The second\\)\\. Not right\\? Reopen it\\.\\n\\n<!-- shipped: ${B} ${A} -->$`)) },
      },
    ]);
  });

  it('leaves a reopened issue open when every commit naming it closed it before: a person reopened it, its fix is not right', async () => {
    const calls = github({ 81: { state: 'open', comments: ['A person: still broken.', closing(A)] } });
    await closeShipped([{ sha: A, subject: 'The fix', message: 'Reports: #81' }], { token: 't', repo: 'o/r', sha: RELEASE });
    expect(writes(calls)).toEqual([]);
    expect(calls.map((c) => c.path)).toContain('/issues/81/comments?per_page=100&page=1');
  });

  it('closes a reopened issue again for a new commit naming it, recording that commit alone', async () => {
    const calls = github({ 81: { state: 'open', comments: [closing(A), 'Still broken.'] } });
    const commits = [
      { sha: B, subject: 'The real fix', message: 'Reports: #81' },
      { sha: A, subject: 'The fix', message: 'Reports: #81' },
    ];
    await closeShipped(commits, { token: 't', repo: 'o/r', sha: RELEASE });
    expect(writes(calls)).toEqual([
      { method: 'PATCH', path: '/issues/81', body: { state: 'closed', state_reason: 'completed' } },
      { method: 'POST', path: '/issues/81/comments', body: { body: expect.stringMatching(new RegExp(`in ccccccc \\(The real fix\\)\\. Not right\\? Reopen it\\.\\n\\n<!-- shipped: ${B} -->$`)) } },
    ]);
  });

  it('records nothing when GitHub refuses the close: the next release reading the commit closes it', async () => {
    const issues = { 81: { state: 'open' } as { state: string; comments?: string[] } };
    const calls = github(issues, ['PATCH /issues/81']);
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const fix = [{ sha: A, subject: 'The fix', message: 'Reports: #81' }];
    await closeShipped(fix, { token: 't', repo: 'o/r', sha: RELEASE });
    expect(issues[81]).toEqual({ state: 'open' });
    expect(log.mock.calls.flat().join('\n')).toMatch(/::warning title=Issue not closed::#81/);
    calls.length = 0;
    await closeShipped(fix, { token: 't', repo: 'o/r', sha: RELEASE });
    expect(issues[81].state).toBe('closed');
    expect(issues[81].comments).toEqual([expect.stringContaining(`<!-- shipped: ${A} -->`)]);
    log.mockRestore();
  });

  it('says so when the issue closed but its comment did not go', async () => {
    const issues = { 81: { state: 'open' } as { state: string; comments?: string[] } };
    github(issues, ['POST /issues/81/comments']);
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    await closeShipped([{ sha: A, subject: 'The fix', message: 'Reports: #81' }], { token: 't', repo: 'o/r', sha: RELEASE });
    expect(issues[81].state).toBe('closed');
    expect(log.mock.calls.flat().join('\n')).toMatch(/::warning title=Issue closed without its comment::#81/);
    log.mockRestore();
  });

  it('adds a commit naming a closed issue to its closing comment’s record, by an edit: reopened, a release reading it again leaves it open', async () => {
    const issues = { 78: { state: 'closed', comments: [closing(A), 'Thanks.'] } };
    const calls = github(issues);
    const followUp = [{ sha: B, subject: 'The follow-up', message: 'Reports: #78' }];
    await closeShipped(followUp, { token: 't', repo: 'o/r', sha: RELEASE });
    expect(writes(calls)).toEqual([{ method: 'PATCH', path: '/issues/comments/78000', body: { body: closing(A, B) } }]);
    issues[78].state = 'open';
    calls.length = 0;
    await closeShipped(followUp, { token: 't', repo: 'o/r', sha: RELEASE });
    expect(writes(calls)).toEqual([]);
    expect(issues[78].state).toBe('open');
  });

  it('leaves a closed issue alone when its commits are recorded, or no closing comment of a release is there to edit', async () => {
    const calls = github({ 81: { state: 'closed', comments: [closing(A)] }, 82: { state: 'closed', comments: ['Not planned.'] } });
    await closeShipped([{ sha: A, subject: 'The fix', message: 'Reports: #81, #82' }], { token: 't', repo: 'o/r', sha: RELEASE });
    expect(writes(calls)).toEqual([]);
  });

  it('reads every page of comments for what closed it before', async () => {
    const chatter = Array.from({ length: 150 }, (_, i) => `Comment ${i}`);
    const calls = github({ 81: { state: 'open', comments: [...chatter.slice(0, 120), closing(A), ...chatter.slice(120)] } });
    await closeShipped([{ sha: A, subject: 'The fix', message: 'Reports: #81' }], { token: 't', repo: 'o/r', sha: RELEASE });
    expect(writes(calls)).toEqual([]);
    expect(calls.map((c) => c.path)).toContain('/issues/81/comments?per_page=100&page=2');
  });

  it('says a failure as a warning and closes nothing when the comments cannot be read', async () => {
    const calls = github({ 81: { state: 'open' } });
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
      calls.push({ method: init.method ?? 'GET', path: url });
      return url.includes('/comments') ? new Response('{}', { status: 502 }) : new Response(JSON.stringify({ state: 'open' }), { status: 200 });
    });
    await closeShipped([{ sha: A, subject: 'The fix', message: 'Reports: #81' }], { token: 't', repo: 'o/r', sha: RELEASE });
    expect(writes(calls)).toEqual([]);
    expect(log.mock.calls.flat().join('\n')).toMatch(/::warning title=Issue not closed::#81/);
    log.mockRestore();
  });

  it('closes nothing without a token, and nothing when no commit names an issue', async () => {
    const calls = github({ 81: { state: 'open' } });
    await closeShipped([{ sha: 'a', subject: 's', message: 'Reports: #81' }], { sha: 'c' });
    await closeShipped([{ sha: 'a', subject: 's', message: 'fixes #81' }], { token: 't', repo: 'o/r', sha: 'c' });
    expect(calls).toEqual([]);
  });
});
