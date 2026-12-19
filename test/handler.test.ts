import { describe, expect, it } from 'vitest';
import type { FeedbackPick, FeedbackReport } from '../src/core/report.ts';
import {
  checkReport,
  feedbackOptionsFromEnv,
  fileFeedback,
  handleFeedback,
  HOURLY_CAP,
  issueFor,
  MAX_REQUEST_BYTES,
  repoFrom,
  reportId,
  SIDE_BRANCH,
  type FeedbackServerOptions,
} from '../src/server/handler.ts';
import { standInGitHub } from '../src/server/standIn.ts';

/**
 * Every report a GitHub issue on the app's own repository (Jason, 2026-12-05: "The feed back engine should always be
 * logging bugs as GitHub issues for whatever repository it is attached to"; "make it part of the feedback package so
 * every app gets it"). GitHub is the stand-in throughout: no test files a real issue.
 */

const pick: FeedbackPick = {
  words: 'Slope',
  what: 'input',
  drawnBy: ['NumberInput', 'RoofPanel'],
  path: 'main › section.panel › label › input',
  under: 'Roof',
  box: { x: 40, y: 120, w: 90, h: 28 },
  window: { w: 1440, h: 900, scrollX: 0, scrollY: 0 },
  look: '14px system-ui, #1f2328',
  comment: 'Test: the figure does not change when typed in.',
};

const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==';
const REPO = 'owner/test-app';
const SITE = 'https://test-app.example.org';

function report(over: Partial<FeedbackReport> = {}): FeedbackReport {
  return {
    body: 'Test: the slope does not update\nTyped 30 and the roof stayed flat.',
    about: null,
    screen: '/#/learn/hip-roof',
    context: { userAgent: 'Mozilla/5.0 Test', viewport: '1440x900', build: '0.51.0 (abc1234)' },
    where: { stage: 'members' },
    picks: [pick],
    screenshot: JPEG,
    annotated: true,
    attachments: [
      { name: 'project.json', type: 'json', content: '{"name":"Test frame"}' },
      { name: 'console.txt', type: 'text', content: '[error] TypeError: x is undefined', inBody: true },
    ],
    ...over,
  };
}

const opts = (gh: ReturnType<typeof standInGitHub>, over: Partial<FeedbackServerOptions> = {}): FeedbackServerOptions => ({ token: 't', repo: REPO, fetch: gh.fetch, ...over });
const now = new Date('2026-12-05T10:15:00.000Z');

describe('the issue a report becomes', () => {
  it('is titled by the first line, labelled feedback and bug: a report has no kind', () => {
    const i = issueFor(checkReport(report()));
    expect(i.title).toBe('Test: the slope does not update');
    expect(i.labels).toEqual(['feedback', 'bug']);
    // An older client still sending a kind is filed the same way.
    const old = checkReport({ ...report(), issueType: 'feature' });
    expect(old).not.toHaveProperty('issueType');
    expect(issueFor(old).labels).toEqual(['feedback', 'bug']);
  });

  it('carries the facts, the picks, where, the short text attachments, the picture and links to the files', () => {
    const { body } = issueFor(checkReport(report({ about: { type: 'joint', id: 'kama-tsugi', label: 'Test joint' } })), {
      screenshotUrl: 'https://github.com/o/r/blob/feedback-assets/x.jpg?raw=true',
      files: [{ name: 'project.json', url: 'https://github.com/o/r/blob/feedback-assets/x/project.json' }],
      facts: [['Version', '0.51.0']],
    });
    expect(body).toContain('```text\nTest: the slope does not update\nTyped 30 and the roof stayed flat.\n```');
    expect(body).not.toContain('| Type |');
    for (const row of ['| Build | 0.51.0 (abc1234) |', '| Screen | /#/learn/hip-roof |', '| Viewport | 1440x900 |', '| User agent | Mozilla/5.0 Test |', '| About | Test joint (joint, kama-tsugi) |', '| Version | 0.51.0 |']) {
      expect(body).toContain(row);
    }
    expect(body).toContain('| 1 | Slope | Test: the figure does not change when typed in. | input | NumberInput › RoofPanel | Roof |');
    expect(body).toContain('"stage": "members"');
    expect(body).toContain('console.txt (sent with the report; data):');
    expect(body).toContain('[error] TypeError: x is undefined');
    // A JSON attachment is a file, never pasted into the body.
    expect(body).not.toContain('Test frame');
    expect(body).toContain('![screenshot (picked parts outlined and numbered)](https://github.com/o/r/blob/feedback-assets/x.jpg?raw=true)');
    expect(body).toContain(`Files with this report, on the ${SIDE_BRANCH} branch: [project.json](https://github.com/o/r/blob/feedback-assets/x/project.json)`);
  });
});

describe('a report checked as it arrives', () => {
  it('takes a report, its picks read as checkPicks reads them', () => {
    expect(checkReport(report()).picks).toEqual([pick]);
    expect(checkReport(report({ picks: [] })).picks).toEqual([]);
  });

  it('refuses in words', () => {
    expect(() => checkReport(null)).toThrow('The request carries no report.');
    expect(() => checkReport(report({ body: '  ' }))).toThrow('The report has no words: the issue or idea.');
    expect(() => checkReport(report({ picks: 'all' as never }))).toThrow('Picks must be a list.');
    expect(() => checkReport(report({ screenshot: 'data:text/html;base64,PGgxPg==' }))).toThrow('The picture must be a JPEG.');
    expect(() => checkReport(report({ attachments: [{ name: '../x', type: 'json', content: '{}' }] }))).toThrow(/attachment's name/);
    expect(() => checkReport(report({ attachments: Array.from({ length: 13 }, (_, i) => ({ name: `a${i}.json`, type: 'json' as const, content: '{}' })) }))).toThrow(/at most 12 attachments/);
    expect(() => checkReport(report({ where: [] as never }))).toThrow(/plain JSON/);
  });
});

describe('the options from the environment', () => {
  it('reads the repository from package.json’s repository in any form, FEEDBACK_REPO over it', () => {
    expect(repoFrom({ type: 'git', url: 'git+https://github.com/owner/test-app.git' })).toBe(REPO);
    expect(repoFrom('github:owner/test-app')).toBe(REPO);
    expect(repoFrom('owner/test-app')).toBe(REPO);
    expect(repoFrom('git@github.com:owner/test-app.git')).toBe(REPO);
    expect(repoFrom(undefined)).toBeNull();
    expect(feedbackOptionsFromEnv({ FEEDBACK_REPO: 'owner/other' }, { repository: 'github:owner/test-app' }).repo).toBe('owner/other');
    expect(feedbackOptionsFromEnv({ GITHUB_TOKEN: 'x' }, { repository: 'github:owner/test-app' })).toMatchObject({ repo: REPO, token: 'x' });
  });

  it('takes the site’s own addresses as origins, and never the stand-in on a deployed function', () => {
    const o = feedbackOptionsFromEnv({ URL: SITE, DEPLOY_PRIME_URL: 'https://main--test.netlify.app/', FEEDBACK_ORIGINS: 'http://127.0.0.1:5173, nonsense' }, {});
    expect(o.origins).toEqual([SITE, 'https://main--test.netlify.app', 'http://127.0.0.1:5173']);
    expect(feedbackOptionsFromEnv({ FEEDBACK_GITHUB: 'fake' }, {}).fetch).toBeTypeOf('function');
    expect(feedbackOptionsFromEnv({ FEEDBACK_GITHUB: 'fake', AWS_LAMBDA_FUNCTION_NAME: 'feedback' }, {}).fetch).toBeUndefined();
  });

  it('names a report on the side branch by when it was filed', () => {
    expect(reportId(now, () => 0.5)).toBe('20261205T101500Z-7fffff');
  });
});

describe('filing a report (GitHub a stand-in)', () => {
  it('keeps the picture and every attachment on the side branch, then files the issue linking them', async () => {
    const gh = standInGitHub();
    const filed = await fileFeedback(report(), opts(gh), { now });
    expect(filed).toEqual({ ok: true, issue: { number: 1, url: `https://github.com/${REPO}/issues/1` } });
    const paths = [...gh.files.keys()];
    expect(paths.some((p) => /^feedback\/2026\/12\/20261205T101500Z-[0-9a-f]{6}\.jpg$/.test(p))).toBe(true);
    expect(gh.files.get(paths.find((p) => p.endsWith('/project.json'))!)).toBe('{"name":"Test frame"}');
    expect(paths.some((p) => p.endsWith('/console.txt'))).toBe(true);
    const [issue] = gh.issues;
    expect(issue!.labels).toEqual(['feedback', 'bug']);
    expect(issue!.body).toMatch(/\[project\.json\]\(https:\/\/github\.com\/owner\/test-app\/blob\/feedback-assets\/feedback\/2026\/12\/.+\/project\.json\)/);
    expect(gh.labels.has('feedback')).toBe(true);
    expect(gh.branches.has(SIDE_BRANCH)).toBe(true);
  });

  it('files a report with no picture and no attachments', async () => {
    const gh = standInGitHub();
    expect((await fileFeedback(report({ screenshot: null, annotated: false, attachments: [] }), opts(gh), { now })).ok).toBe(true);
    expect(gh.files.size).toBe(0);
    expect(gh.issues[0]!.body).not.toContain('![screenshot');
  });

  it('adds the app’s own facts', async () => {
    const gh = standInGitHub();
    await fileFeedback(report(), opts(gh, { facts: (r) => [['Pinned', r.about?.label ?? 'nothing']] }), { now });
    expect(gh.issues[0]!.body).toContain('| Pinned | nothing |');
  });

  it('says in words when GitHub fails, when it is not set up, and when the hour’s reports are used up', async () => {
    const failing = await fileFeedback(report(), opts(standInGitHub(true)), { now });
    expect(failing).toMatchObject({ ok: false, status: 502, message: expect.stringMatching(/^GitHub refused it \(503\)/) });
    expect(await fileFeedback(report(), { repo: REPO }, { now })).toMatchObject({ ok: false, status: 503, message: expect.stringMatching(/no GITHUB_TOKEN/) });
    expect(await fileFeedback(report(), { token: 't', repo: null }, { now })).toMatchObject({ ok: false, status: 503, message: expect.stringMatching(/no repository/) });
    const busy = standInGitHub();
    for (let i = 0; i < HOURLY_CAP; i++) busy.issues.push({ number: i + 1, title: 'x', body: '', labels: ['feedback'], created_at: new Date(now.getTime() - 60_000).toISOString() });
    expect(await fileFeedback(report(), opts(busy), { now })).toMatchObject({ ok: false, status: 429, message: expect.stringMatching(/the most taken in an hour/) });
    expect(busy.issues).toHaveLength(HOURLY_CAP);
  });

  it('refuses a bad report before asking GitHub anything', async () => {
    const gh = standInGitHub();
    expect(await fileFeedback(report({ body: '' }), opts(gh), { now })).toMatchObject({ ok: false, status: 400 });
    expect(gh.calls).toEqual([]);
  });
});

describe('the door, handleFeedback(request)', () => {
  const post = (body: string, headers: Record<string, string> = {}, method = 'POST') =>
    new Request(`${SITE}/api/feedback`, { method, headers: { 'content-type': 'application/json', origin: SITE, ...headers }, ...(method === 'GET' ? {} : { body }) });
  const ok = JSON.stringify(report());
  const read = async (res: Response) => ({ status: res.status, body: (await res.json()) as Record<string, unknown> });

  it('files a report from the site’s own page and answers with the issue', async () => {
    const r = await read(await handleFeedback(post(ok), opts(standInGitHub())));
    expect(r).toEqual({ status: 200, body: { ok: true, issue: { number: 1, url: `https://github.com/${REPO}/issues/1` } } });
  });

  it('takes only POST, only JSON, only from the site’s own pages or those named', async () => {
    const gh = standInGitHub();
    const get = await handleFeedback(post('', {}, 'GET'), opts(gh));
    expect(get.status).toBe(405);
    expect(get.headers.get('allow')).toBe('POST');
    expect((await read(await handleFeedback(post(ok, { 'content-type': 'text/plain' }), opts(gh)))).status).toBe(415);
    expect(await read(await handleFeedback(post(ok, { origin: 'https://elsewhere.example.com' }), opts(gh)))).toEqual({ status: 403, body: { ok: false, message: 'Reports are taken only from the app’s own pages.' } });
    const none = new Request(`${SITE}/api/feedback`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: ok });
    expect((await handleFeedback(none, opts(gh))).status).toBe(403);
    expect((await handleFeedback(post(ok, { origin: 'http://127.0.0.1:5173' }), opts(gh, { origins: ['http://127.0.0.1:5173'] }))).status).toBe(200);
    expect(gh.issues).toHaveLength(1);
  });

  it('refuses past the size limit, in words, by its length header or its bytes', async () => {
    const gh = standInGitHub();
    const big = JSON.stringify(report({ attachments: [{ name: 'pad.txt', type: 'text', content: 'x'.repeat(MAX_REQUEST_BYTES) }] }));
    const r = await read(await handleFeedback(post(big), opts(gh)));
    expect(r.status).toBe(413);
    expect(r.body.message).toMatch(/^The report is 5\.0 MB, and one may be at most 5\.0 MB\. Leaving the picture out makes it smaller\.$/);
    expect((await handleFeedback(post(ok, { 'content-length': String(MAX_REQUEST_BYTES + 1) }), opts(gh))).status).toBe(413);
    expect(gh.issues).toHaveLength(0);
  });

  it('answers bad input plainly, never with a stack', async () => {
    const gh = standInGitHub();
    for (const body of ['{', 'null', '[]', JSON.stringify({ body: 'x', picks: [{}] })]) {
      const r = await read(await handleFeedback(post(body), opts(gh)));
      expect(r.status).toBe(400);
      expect(r.body.ok).toBe(false);
      expect(String(r.body.message)).not.toMatch(/\bat \w+ \(|node_modules|\.ts:\d/);
    }
    expect(gh.calls).toEqual([]);
  });

  it('answers a GitHub that fails with 502 and why', async () => {
    const r = await read(await handleFeedback(post(ok), opts(standInGitHub(true))));
    expect(r.status).toBe(502);
    expect(r.body.message).toMatch(/^GitHub refused it/);
  });

  it('asks the app first (a dev server’s token), and tells it of every report checked, filed or not, its words added to the answer', async () => {
    const seen: string[] = [];
    const o = (gh: ReturnType<typeof standInGitHub>) =>
      opts(gh, {
        allow: (req) => (req.headers.get('x-token') === 'yes' ? null : 'Reload the page.'),
        kept: (r, filed) => {
          seen.push(`${r.body.split('\n')[0]}:${filed.ok ? filed.issue.number : 'no'}`);
          return { kept: 'Saved in its own folder.', folder: 'f' };
        },
      });
    expect(await read(await handleFeedback(post(ok), o(standInGitHub())))).toEqual({ status: 403, body: { ok: false, message: 'Reload the page.' } });
    expect(await read(await handleFeedback(post(ok, { 'x-token': 'yes' }), o(standInGitHub())))).toMatchObject({ status: 200, body: { ok: true, issue: { number: 1 }, kept: 'Saved in its own folder.', folder: 'f' } });
    expect(await read(await handleFeedback(post(ok, { 'x-token': 'yes' }), o(standInGitHub(true))))).toMatchObject({ status: 502, body: { ok: false, kept: 'Saved in its own folder.' } });
    expect(seen).toEqual(['Test: the slope does not update:1', 'Test: the slope does not update:no']);
  });
});
