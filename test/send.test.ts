import { describe, expect, it } from 'vitest';
import type { FeedbackReport } from '../src/core/report.ts';
import { deliverReport, postReport } from '../src/core/send.ts';
import { DEFAULT_WORDS } from '../src/react/words.ts';

/**
 * With no `send` of the app's own, the provider posts every report to the app's endpoint to be filed as a GitHub issue,
 * and the sheet names the issue; a report not filed says why, kept by the server or by the app's onUnsent.
 */

const report = (over: Partial<FeedbackReport> = {}): FeedbackReport => ({
  body: 'Test: a thing',
  about: null,
  screen: '/',
  context: { userAgent: 'Test', viewport: '1440x900', build: 'dev' },
  where: {},
  picks: [],
  screenshot: null,
  annotated: false,
  attachments: [],
  ...over,
});

function answering(status: number, body: unknown, type = 'application/json') {
  const asked: { url: string; init: RequestInit }[] = [];
  const f = (async (url: string, init: RequestInit) => {
    asked.push({ url, init });
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': type } });
  }) as unknown as typeof fetch;
  return { f, asked };
}

const ISSUE = { number: 12, url: 'https://github.com/owner/test-app/issues/12' };

describe('a report posted to be filed', () => {
  it('posts the report as JSON to the endpoint with the app’s headers, and reads the issue', async () => {
    const { f, asked } = answering(200, { ok: true, issue: ISSUE });
    expect(await postReport(report(), { fetch: f, headers: () => ({ 'x-token': 'abc' }) })).toEqual({ issue: ISSUE });
    expect(asked[0]!.url).toBe('/api/feedback');
    expect(asked[0]!.init.method).toBe('POST');
    expect((asked[0]!.init.headers as Record<string, string>)['content-type']).toBe('application/json');
    expect((asked[0]!.init.headers as Record<string, string>)['x-token']).toBe('abc');
    expect(JSON.parse(String(asked[0]!.init.body)).body).toBe('Test: a thing');
    expect((await postReport(report(), { fetch: answering(200, { ok: true, issue: ISSUE }).f, endpoint: '/x' })).issue).toEqual(ISSUE);
  });

  it('a server that kept it but did not file it: why, and where it is kept', async () => {
    const { f } = answering(502, { ok: false, message: 'GitHub refused it (503): down', kept: 'Saved to its own folder.' });
    expect(await postReport(report(), { fetch: f })).toEqual({ notFiled: 'GitHub refused it (503): down', kept: 'Saved to its own folder.' });
    expect(await postReport(report(), { fetch: answering(200, { ok: true, issue: ISSUE, kept: 'Its folder: f.' }).f })).toEqual({ issue: ISSUE, kept: 'Its folder: f.' });
  });

  it('throws its why in words otherwise: a refusal, Netlify’s own limit, a page in place of the endpoint, no answer', async () => {
    await expect(postReport(report(), { fetch: answering(413, { ok: false, message: 'The report is 6.0 MB.' }).f })).rejects.toThrow('The report is 6.0 MB.');
    await expect(postReport(report(), { fetch: answering(429, 'Too many', 'text/plain').f })).rejects.toThrow('Too many reports in a minute from here: wait a minute and send again.');
    await expect(postReport(report(), { fetch: answering(200, '<!doctype html>', 'text/html').f })).rejects.toThrow('The app’s server does not take reports at /api/feedback (it answered 200 with a page).');
    const down = (async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch;
    await expect(postReport(report(), { fetch: down })).rejects.toThrow('The app’s server could not be reached (Failed to fetch).');
  });
});

describe('what the provider does with a report', () => {
  it('an app’s own send: that, and nothing filed', async () => {
    const got: string[] = [];
    expect(await deliverReport(report(), { send: async (r) => void got.push(r.body), fetch: answering(500, {}).f })).toBeUndefined();
    expect(got).toEqual(['Test: a thing']);
  });

  it('none: posted to be filed', async () => {
    expect(await deliverReport(report(), { fetch: answering(200, { ok: true, issue: ISSUE }).f })).toEqual({ issue: ISSUE });
  });

  it('not filed and kept nowhere: handed to onUnsent with why, its words where it kept it', async () => {
    const unsent: string[] = [];
    const sent = await deliverReport(report(), {
      fetch: answering(502, { ok: false, message: 'GitHub refused it (503): down' }).f,
      onUnsent: (r, why) => {
        unsent.push(`${r.body} / ${why}`);
        return 'Bug added to the package to download.';
      },
    });
    expect(sent).toEqual({ notFiled: 'GitHub refused it (503): down', kept: 'Bug added to the package to download.' });
    expect(unsent).toEqual(['Test: a thing / GitHub refused it (503): down']);
  });

  it('kept by the server: onUnsent is not asked, so it is never kept twice', async () => {
    let asked = false;
    const sent = await deliverReport(report(), {
      fetch: answering(502, { ok: false, message: 'down', kept: 'In its folder.' }).f,
      onUnsent: () => {
        asked = true;
      },
    });
    expect(sent).toEqual({ notFiled: 'down', kept: 'In its folder.' });
    expect(asked).toBe(false);
  });

  it('with no onUnsent, the sheet shows why and keeps the report to send again', async () => {
    await expect(deliverReport(report(), { fetch: answering(502, { ok: false, message: 'down' }).f })).rejects.toThrow('Not filed on GitHub: down');
  });
});

describe('the sheet’s words once sent', () => {
  it('names the issue by its number and address, and where the server kept it', () => {
    expect(DEFAULT_WORDS.sent(report(), { issue: ISSUE })).toBe('Filed on GitHub as issue #12 (https://github.com/owner/test-app/issues/12).');
    expect(DEFAULT_WORDS.sent(report(), { issue: { number: 3, url: null }, kept: 'Its folder: f.' })).toBe('Filed on GitHub as issue #3. Its folder: f.');
  });

  it('says it was not filed and why, and where it is kept', () => {
    expect(DEFAULT_WORDS.sent(report(), { notFiled: 'GitHub refused it (503): down', kept: 'Bug added to the package to download.' })).toBe(
      'Not filed on GitHub: GitHub refused it (503): down. Bug added to the package to download.',
    );
  });

  it('an app’s own send: as before', () => {
    expect(DEFAULT_WORDS.sent(report())).toBe('Sent. Thank you.');
  });

  it('asks one thing, for an issue or an idea alike, and names no kind', () => {
    expect(DEFAULT_WORDS.heading).toBe('What’s the issue or idea?');
    expect(DEFAULT_WORDS.placeholder).toBe('What isn’t right, or what should it do? The first line becomes the title.');
    expect(Object.keys(DEFAULT_WORDS).sort()).toEqual(['heading', 'placeholder', 'pointer', 'sent', 'trigger']);
  });

  it('never in the first person, never with an exclamation', () => {
    for (const w of [DEFAULT_WORDS.sent(report(), { issue: ISSUE }), DEFAULT_WORDS.sent(report(), { notFiled: 'no', kept: 'Kept.' })]) {
      expect(w).not.toMatch(/\b(I|me|my|we|us|our)\b/i);
      expect(w).not.toMatch(/!/);
    }
  });
});
