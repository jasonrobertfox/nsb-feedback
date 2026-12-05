import type { FeedbackReport, FeedbackSent } from './report.ts';

/**
 * A report sent from the browser to the app's own server to be filed as a GitHub issue (Jason, 2026-12-05: "The feed
 * back engine should always be logging bugs as GitHub issues for whatever repository it is attached to"). The server's
 * end is `handleFeedback` (nsb-feedback/server). With no `send` of the app's own, the provider sends every report this
 * way.
 */

/** Where the provider posts a report unless told otherwise. */
export const DEFAULT_ENDPOINT = '/api/feedback';

export interface PostOptions {
  /** The server's address for reports; `/api/feedback` unless given. */
  endpoint?: string;
  /** Headers the app adds (a dev server's write token). */
  headers?: () => Record<string, string>;
  /** A stand-in for the browser's fetch (tests). */
  fetch?: typeof fetch;
}

/**
 * Post the report; what became of it: the issue (and where the server keeps it besides), or, kept by the server but not
 * filed, why not and where. Anything else throws an Error whose message says why in words, for the app to keep the
 * report another way (the provider's `onUnsent`) or the sheet to show.
 */
export async function postReport(report: FeedbackReport, o: PostOptions = {}): Promise<FeedbackSent> {
  const endpoint = o.endpoint ?? DEFAULT_ENDPOINT;
  const doFetch = o.fetch ?? fetch;
  let res: Response;
  try {
    res = await doFetch(endpoint, { method: 'POST', headers: { ...o.headers?.(), 'content-type': 'application/json' }, body: JSON.stringify(report) });
  } catch (e) {
    throw new Error(`The app’s server could not be reached (${e instanceof Error ? e.message : String(e)}).`, { cause: e });
  }
  const isJson = /^application\/json\b/i.test(res.headers.get('content-type') ?? '');
  const body = isJson ? ((await res.json().catch(() => null)) as { ok?: boolean; issue?: { number?: unknown; url?: unknown }; message?: unknown; kept?: unknown } | null) : null;
  if (!body) {
    // Netlify's own rate limit answers before the function does, with no JSON.
    if (res.status === 429) throw new Error('Too many reports in a minute from here: wait a minute and send again.');
    throw new Error(`The app’s server does not take reports at ${endpoint} (it answered ${res.status} with a page).`);
  }
  const kept = typeof body.kept === 'string' && body.kept.trim() ? { kept: body.kept.trim() } : {};
  const message = typeof body.message === 'string' ? body.message : `The app’s server answered ${res.status}.`;
  if (body.ok && body.issue && typeof body.issue.number === 'number') {
    return { issue: { number: body.issue.number, url: typeof body.issue.url === 'string' ? body.issue.url : null }, ...kept };
  }
  if (kept.kept) return { notFiled: message, ...kept };
  throw new Error(message);
}

export interface DeliverOptions extends PostOptions {
  /** The app's own place for reports; given, the report goes there and nothing is filed by the provider. */
  send?: (report: FeedbackReport) => Promise<void>;
  /**
   * A report that could not be filed and that the server did not keep: the app keeps it (a queue to download) and
   * answers where, in words for the sheet. Without it the sheet shows why and the report waits there to be sent again.
   */
  onUnsent?: (report: FeedbackReport, why: string) => string | void | Promise<string | void>;
}

/**
 * What the provider does with a report: the app's own `send` if it has one (nothing more to say: undefined); else filed
 * through the endpoint, and if that fails and the server kept it nowhere, handed to `onUnsent`. Throws only when the
 * report is kept nowhere, its message saying why, for the sheet.
 */
export async function deliverReport(report: FeedbackReport, o: DeliverOptions): Promise<FeedbackSent | undefined> {
  if (o.send) {
    await o.send(report);
    return undefined;
  }
  try {
    return await postReport(report, o);
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    if (!o.onUnsent) throw new Error(`Not filed on GitHub: ${why}`, { cause: e });
    const kept = await o.onUnsent(report, why);
    return { notFiled: why, ...(kept ? { kept } : {}) };
  }
}
