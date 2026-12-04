import { describe, expect, it } from 'vitest';
import type { FeedbackPick } from '../src/core/report.ts';
import { gitHub, GitHubError } from '../src/server/github.ts';
import { issueBody, issueTitle } from '../src/server/issue.ts';

const pick: FeedbackPick = {
  words: 'Test: ±18% | `x` <b>',
  what: 'svg text',
  drawnBy: ['Across', 'PriceFunnel'],
  path: 'main › figure › svg › g.num › text',
  under: 'Master process tree',
  box: { x: 856, y: 567, w: 31, h: 17 },
  window: { w: 1440, h: 900, scrollX: 0, scrollY: 0 },
  look: '11px DM Mono, #5b6059',
  comment: 'Test: should be 20% | <i>',
};

describe('a report as a GitHub issue', () => {
  it('is titled by its first line, cut to 80', () => {
    expect(issueTitle('  The tile allowance looks wrong\nMore')).toBe('The tile allowance looks wrong');
    expect(issueTitle('x'.repeat(100))).toHaveLength(78);
  });

  it('fences the reporter’s words, so no backticks in them become markup', () => {
    const body = issueBody({ body: 'Test: ```js\nalert(1)\n```', facts: [] });
    expect(body).toContain('````text\nTest: ```js');
  });

  it('tables the facts the app chooses, each a cell with no markup and no breaking the table', () => {
    const body = issueBody({ body: 'Test', facts: [['Type', 'bug'], ['Screen', '/p/1 | <x>'], ['Project', null]] });
    expect(body).toContain('| Type | bug |');
    expect(body).toContain('| Screen | /p/1 \\| x |');
    expect(body).toContain('| Project | — |');
  });

  it('tables what they picked, with their comment, as the page knew it', () => {
    const body = issueBody({ body: 'Test', facts: [], picks: [pick, { ...pick, comment: undefined, detail: { member: 'T1' }, window: { w: 1440, h: 900, scrollX: 0, scrollY: 300 } }] });
    expect(body).toContain('What they picked');
    expect(body).toContain('| 1 | Test: ±18% \\| x b | Test: should be 20% \\| i | svg text | Across › PriceFunnel | Master process tree |');
    expect(body).toContain('856, 567, 31 × 17 in a 1440 × 900 window, not scrolled');
    expect(body).toContain('| 2 | Test: ±18% \\| x b | — | svg text {"member":"T1"} |');
    expect(body).toContain('scrolled 0, 300');
  });

  it('shows the picture, said to be outlined where there were picks, circled where only marked', () => {
    expect(issueBody({ body: 'Test', facts: [], picks: [pick], screenshotUrl: 'https://x.test/a.jpg' })).toContain('![screenshot (picked parts outlined and numbered)](https://x.test/a.jpg)');
    expect(issueBody({ body: 'Test', facts: [], screenshotUrl: 'https://x.test/a.jpg', annotated: true })).toContain('![screenshot (circled by reporter)]');
    expect(issueBody({ body: 'Test', facts: [], screenshotUrl: 'https://x.test/a.jpg' })).toContain('![screenshot](');
  });

  it('fences what the app said of the screen and what it sent beside, as data', () => {
    const body = issueBody({ body: 'Test', facts: [], where: { route: '#/learn/hip-roof' }, attachments: [{ name: 'joint.json', type: 'json', content: '{"a":1}' }], link: 'In the app: https://x.test/r/1' });
    expect(body).toContain('```json\n{\n  "route": "#/learn/hip-roof"\n}\n```');
    expect(body).toContain('joint.json (sent with the report; data):');
    expect(body.endsWith('In the app: https://x.test/r/1')).toBe(true);
  });
});

describe('GitHub, for one repository', () => {
  const calls: { url: string; method: string; body: unknown }[] = [];
  const fake = (answer: (url: string, method: string) => Response) =>
    (async (url: string | URL, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      calls.push({ url: String(url), method, body: init?.body ? JSON.parse(String(init.body)) : null });
      return answer(String(url), method);
    }) as typeof fetch;

  it('makes an issue and says GitHub’s own words when it refuses', async () => {
    const gh = gitHub({ token: 't', repo: 'o/r', fetch: fake((u) => (u.endsWith('/issues') ? Response.json({ number: 7, html_url: 'https://github.com/o/r/issues/7' }, { status: 201 }) : Response.json({}, { status: 404 }))) });
    expect(await gh.createIssue({ title: 'Test', body: 'b', labels: ['bug'] })).toEqual({ number: 7, url: 'https://github.com/o/r/issues/7' });
    const down = gitHub({ token: 't', repo: 'o/r', fetch: fake(() => Response.json({ message: 'Test: down' }, { status: 502 })) });
    await expect(down.createIssue({ title: 'Test', body: 'b' })).rejects.toThrow(new GitHubError('Test: down', 502));
    await expect(down.updateIssue(7, { state: 'closed' })).rejects.toThrow('Test: down');
    expect(await down.getIssue(7)).toBeNull();
  });

  it('asks before every write, so an app can refuse writes at times, and never before a read', async () => {
    let asked = 0;
    const gh = gitHub({ token: 't', repo: 'o/r', beforeWrite: () => void asked++, fetch: fake(() => Response.json({ state: 'open' })) });
    await gh.getIssue(1);
    expect(asked).toBe(0);
    await gh.updateIssue(1, { labels: ['planned'] });
    expect(asked).toBe(1);
    const refusing = gitHub({ token: 't', repo: 'o/r', beforeWrite: () => { throw new Error('Test: no writes now'); }, fetch: fake(() => Response.json({})) });
    await expect(refusing.comment(1, 'x')).rejects.toThrow('Test: no writes now');
  });

  it('keeps a picture on its branch, making the branch when missing, and gives its address', async () => {
    calls.length = 0;
    const gh = gitHub({
      token: 't',
      repo: 'o/r',
      fetch: fake((u, m) => {
        if (u.endsWith('/git/ref/heads/feedback-assets')) return Response.json({}, { status: 404 });
        if (u.endsWith('/repos/o/r')) return Response.json({ default_branch: 'main' });
        if (u.endsWith('/git/ref/heads/main')) return Response.json({ object: { sha: 'abc' } });
        if (u.endsWith('/git/refs') && m === 'POST') return Response.json({}, { status: 201 });
        return Response.json({}, { status: 201 });
      }),
    });
    const url = await gh.putPicture({ branch: 'feedback-assets', id: 'id1', createdAt: new Date('2026-12-04T15:00:00Z'), jpeg: new Uint8Array([1, 2, 3]) });
    expect(url).toBe('https://github.com/o/r/blob/feedback-assets/feedback/2026/12/id1.jpg?raw=true');
    expect(calls.find((c) => c.url.endsWith('/git/refs'))!.body).toEqual({ ref: 'refs/heads/feedback-assets', sha: 'abc' });
    expect(calls.find((c) => c.url.includes('/contents/'))!.body).toMatchObject({ content: 'AQID', branch: 'feedback-assets' });
  });
});
