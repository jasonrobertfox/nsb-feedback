import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleFeedback, MAX_REQUEST_BYTES, refusal, type FeedbackServerOptions } from './handler.ts';

/**
 * The same door on a Node server: `http.createServer`, Express, or a Vite dev server's middleware
 * (`server.middlewares.use('/api/feedback', nodeFeedback(options))`). The request is turned into a web Request and
 * answered by handleFeedback; one refused by its headers alone (another site, past the limit by its length) is answered
 * before its body is read, and a body is never read past the limit.
 */

const SKIP = new Set(['connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'host']);

function headersOf(req: IncomingMessage): Headers {
  const h = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (v === undefined || SKIP.has(k)) continue;
    for (const one of Array.isArray(v) ? v : [v]) h.append(k, one);
  }
  return h;
}

/** The body, up to `max` bytes; past it, null (the rest is let go unread). */
function bodyUpTo(req: IncomingMessage, max: number): Promise<Buffer | null> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let bytes = 0;
    let over = false;
    req.on('data', (c: Buffer) => {
      if (over) return;
      bytes += c.length;
      if (bytes > max) {
        over = true;
        resolve(null);
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!over) resolve(Buffer.concat(chunks));
    });
    req.on('error', reject);
  });
}

async function write(res: ServerResponse, answer: Response): Promise<void> {
  res.statusCode = answer.status;
  answer.headers.forEach((v, k) => res.setHeader(k, v));
  res.end(Buffer.from(await answer.arrayBuffer()));
}

/** A Node request handler (and connect middleware) for reports. */
export function nodeFeedback(options: FeedbackServerOptions) {
  const max = options.maxBytes ?? MAX_REQUEST_BYTES;
  return async (req: IncomingMessage & { originalUrl?: string }, res: ServerResponse, _next?: (e?: unknown) => void): Promise<void> => {
    try {
      // The request's own origin as the browser sees it: a dev server on https is https.
      const scheme = (req.socket as { encrypted?: boolean }).encrypted ? 'https' : 'http';
      const url = `${scheme}://${req.headers.host ?? 'localhost'}${req.originalUrl ?? req.url ?? '/'}`;
      const headers = headersOf(req);
      const method = req.method ?? 'GET';
      if (refusal(new Request(url, { method, headers }), options)) {
        // Refused by its method or headers: answered in the door's own words, the body let go unread.
        await write(res, await handleFeedback(new Request(url, { method, headers }), options));
        req.resume();
        return;
      }
      const body = await bodyUpTo(req, max);
      // Past the limit while being read: the door answers in its own words, by the length.
      if (body === null) headers.set('content-length', String(max + 1));
      await write(res, await handleFeedback(new Request(url, { method, headers, ...(body ? { body: new Uint8Array(body) } : {}) }), options));
    } catch {
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ ok: false, message: 'The report could not be filed.' }));
      }
    }
  };
}
