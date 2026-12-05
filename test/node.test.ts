import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import type { FeedbackReport } from '../src/core/report.ts';
import { nodeFeedback } from '../src/server/node.ts';
import { standInGitHub } from '../src/server/standIn.ts';

/** The same door on a Node server or a Vite dev server's middleware (connect's req, res, next). */

const report: FeedbackReport = {
  issueType: 'feature',
  body: 'Test: show the slope in degrees',
  about: null,
  screen: '/',
  context: { userAgent: 'Test', viewport: '390x844', build: 'dev' },
  where: {},
  picks: [],
  screenshot: null,
  annotated: false,
  attachments: [],
};

let server: Server | null = null;
afterEach(() => new Promise<void>((done) => (server ? server.close(() => done()) : done())));

async function serve(handler: ReturnType<typeof nodeFeedback>): Promise<string> {
  server = createServer((req, res) => {
    if (req.url === '/api/feedback') void handler(req, res);
    else {
      res.statusCode = 404;
      res.end();
    }
  });
  await new Promise<void>((done) => server!.listen(0, '127.0.0.1', done));
  return `http://127.0.0.1:${(server!.address() as AddressInfo).port}`;
}

describe('the door on a Node server', () => {
  it('files a report sent from its own origin and answers with the issue', async () => {
    const gh = standInGitHub();
    const base = await serve(nodeFeedback({ token: 't', repo: 'owner/test-app', fetch: gh.fetch }));
    const res = await fetch(`${base}/api/feedback`, { method: 'POST', headers: { 'content-type': 'application/json', origin: base }, body: JSON.stringify(report) });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, issue: { number: 1, url: 'https://github.com/owner/test-app/issues/1' } });
    expect(gh.issues[0]!.labels).toEqual(['feedback', 'feature']);
  });

  it('refuses another origin and a body past the limit, reading no more than it must', async () => {
    const gh = standInGitHub();
    const base = await serve(nodeFeedback({ token: 't', repo: 'owner/test-app', fetch: gh.fetch, maxBytes: 1000 }));
    const other = await fetch(`${base}/api/feedback`, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://elsewhere.example' }, body: JSON.stringify(report) });
    expect(other.status).toBe(403);
    const big = await fetch(`${base}/api/feedback`, { method: 'POST', headers: { 'content-type': 'application/json', origin: base }, body: JSON.stringify({ ...report, body: 'x'.repeat(5000) }) });
    expect(big.status).toBe(413);
    expect(((await big.json()) as { message: string }).message).toMatch(/one may be at most/);
    expect(gh.issues).toHaveLength(0);
  });
});
