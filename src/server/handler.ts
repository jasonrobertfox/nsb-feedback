import { checkPicks, FeedbackInputError } from '../core/check.ts';
import type { FeedbackAbout, FeedbackAttachment, FeedbackReport, IssueType } from '../core/report.ts';
import { GitHubError, gitHub } from './github.ts';
import { issueBody, issueTitle } from './issue.ts';
import { standInGitHub } from './standIn.ts';

/**
 * Every report a GitHub issue on the repository the app is attached to (Jason, 2026-12-05: "The feed back engine should
 * always be logging bugs as GitHub issues for whatever repository it is attached to"; "make it part of the feedback
 * package so every app gets it"). One door on web-standard Request and Response, so a Netlify Function, a Node server
 * (nodeFeedback) and a Vite dev server's middleware file the same issue: the request checked (POST, JSON, from the app's
 * own pages, no larger than a report can be), the report checked, the picture and the app's attachments kept on a side
 * branch, then the issue linking them, labelled feedback and bug or feature.
 *
 * The token is the server's (GITHUB_TOKEN where the app runs), never the page's: nothing here logs it or sends it
 * anywhere but GitHub.
 */

/**
 * The most one request may carry, in bytes. The picture is the bulk (captureScreen takes the window at up to 1.5 pixels
 * to the point as a JPEG); a Netlify Function takes at most 6 MB in one request (docs.netlify.com, Functions, "Buffered
 * request/response payload"), so this sits under that.
 */
export const MAX_REQUEST_BYTES = 5 * 1024 * 1024;

/** The most reports filed in an hour across everyone, counted on GitHub itself: the one count every instance shares. */
export const HOURLY_CAP = 60;

/** The side branch the pictures and the reports' files are kept on. */
export const SIDE_BRANCH = 'feedback-assets';

/** The most attachments a report carries, and how long each may be. */
export const MAX_ATTACHMENTS = 12;
const MAX_ATTACHMENT_CHARS = 2_000_000;

/** The labels a filed report carries, made on the repository the first time they are missing. */
export const LABELS: Record<string, { color: string; description: string }> = {
  feedback: { color: '5b6059', description: 'Filed from the app’s feedback button' },
  bug: { color: 'd73a4a', description: 'Something is not working right' },
  feature: { color: '0e8a16', description: 'Something the app should do' },
};

/** What filing came to: the issue, or why not and the status a server answers with. */
export type FileResult = { ok: true; issue: { number: number; url: string | null } } | { ok: false; status: number; message: string };

export interface FeedbackServerOptions {
  /** A GitHub token that may write the repository's issues and contents (GITHUB_TOKEN where the app runs). */
  token?: string;
  /** owner/name: the app's own repository (package.json's `repository`, or FEEDBACK_REPO: feedbackOptionsFromEnv). */
  repo?: string | null;
  /** Pages allowed to send reports besides the request's own origin: the site's other addresses, a dev server's. */
  origins?: string[];
  /** A stand-in for GitHub (standInGitHub; tests). */
  fetch?: typeof fetch;
  /** The most one request may carry; MAX_REQUEST_BYTES unless given. */
  maxBytes?: number;
  /** The most reports filed in an hour; HOURLY_CAP unless given. */
  hourlyCap?: number;
  /** The side branch for pictures and files; SIDE_BRANCH unless given. */
  branch?: string;
  /** Facts the app adds to the issue's table, after the report's own. */
  facts?: (report: FeedbackReport) => [label: string, value: unknown][];
  /** Asked before the body is read: words to refuse with (a 403), or null to go on. A dev server's write token, say. */
  allow?: (request: Request) => string | null | Promise<string | null>;
  /**
   * Told of every report that was checked, filed or not, before the answer goes: what it returns is added to the
   * answer. A dev server keeping its own folder answers `{ kept: 'Its folder: …' }`, which the sheet shows.
   */
  kept?: (report: FeedbackReport, filed: FileResult) => Record<string, unknown> | void | Promise<Record<string, unknown> | void>;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const MB = (n: number) => `${(n / (1024 * 1024)).toFixed(1)} MB`;

/** Words for what a report is. */
export const typeWords = (t: IssueType) => (t === 'feature' ? 'Feature request' : 'Bug');

function words(v: unknown, max: number, what: string): string {
  if (v === undefined || v === null) return '';
  if (typeof v !== 'string') throw new FeedbackInputError(`The report's ${what} must be words.`);
  if (v.length > max) throw new FeedbackInputError(`The report's ${what} is longer than ${max} characters.`);
  return v;
}

const JPEG = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/;
/** An attachment's name: a file name and nothing that walks out of its folder. */
const FILE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;

function checkAbout(v: unknown): FeedbackAbout | null {
  if (v === undefined || v === null) return null;
  if (!isObject(v)) throw new FeedbackInputError('What the report is about must be plain JSON.');
  return { type: words(v.type, 200, 'subject'), id: words(v.id, 200, 'subject'), label: words(v.label, 200, 'subject') };
}

function checkAttachments(v: unknown): FeedbackAttachment[] {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) throw new FeedbackInputError('The attachments must be a list.');
  if (v.length > MAX_ATTACHMENTS) throw new FeedbackInputError(`A report carries at most ${MAX_ATTACHMENTS} attachments.`);
  const names = new Set<string>();
  return v.map((a) => {
    if (!isObject(a)) throw new FeedbackInputError('An attachment must be a name and its contents.');
    if (typeof a.name !== 'string' || !FILE_NAME.test(a.name) || names.has(a.name)) {
      throw new FeedbackInputError("An attachment's name must be a file name of its own (letters, digits, dots, dashes and underscores).");
    }
    names.add(a.name);
    if (a.type !== 'json' && a.type !== 'text') throw new FeedbackInputError('An attachment is JSON or text.');
    const content = words(a.content, MAX_ATTACHMENT_CHARS, 'attachment');
    return { name: a.name, type: a.type, content, ...(a.inBody === true ? { inBody: true } : {}) };
  });
}

/**
 * A report as it arrives, checked before anything is kept of it: its words there, a bug or a feature request, the picks
 * as checkPicks reads them, a picture that is a JPEG, attachments with file names. A FeedbackInputError says what was
 * wrong, in words.
 */
export function checkReport(raw: unknown): FeedbackReport {
  if (!isObject(raw)) throw new FeedbackInputError('The request carries no report.');
  const body = words(raw.body, 20_000, 'words').trim();
  if (!body) throw new FeedbackInputError('The report has no words: what went wrong, or what the app should do.');
  const t = raw.issueType ?? 'bug';
  if (t !== 'bug' && t !== 'feature') throw new FeedbackInputError('A report is a bug or a feature request.');
  const context = isObject(raw.context) ? raw.context : {};
  if (raw.where !== undefined && raw.where !== null && !isObject(raw.where)) throw new FeedbackInputError('Where the report was made must be plain JSON.');
  const s = raw.screenshot;
  if (s !== undefined && s !== null && (typeof s !== 'string' || !JPEG.test(s))) throw new FeedbackInputError('The picture must be a JPEG.');
  return {
    issueType: t,
    body,
    about: checkAbout(raw.about),
    screen: words(raw.screen, 2000, 'screen'),
    context: { userAgent: words(context.userAgent, 500, 'browser'), viewport: words(context.viewport, 40, 'window size'), build: words(context.build, 200, 'build') },
    where: isObject(raw.where) ? raw.where : {},
    picks: checkPicks(raw.picks),
    screenshot: typeof s === 'string' ? s : null,
    annotated: raw.annotated === true,
    attachments: checkAttachments(raw.attachments),
  };
}

/** The repository from package.json's `repository` field: "owner/name", "github:owner/name", or a github.com address. */
export function repoFrom(repository: unknown): string | null {
  const url = typeof repository === 'string' ? repository : isObject(repository) && typeof repository.url === 'string' ? repository.url : null;
  if (!url) return null;
  const m = /^(?:github:)?([\w.-]+)\/([\w.-]+?)(?:\.git)?$/.exec(url) ?? /github\.com[/:]([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(url);
  return m ? `${m[1]}/${m[2]}` : null;
}

/**
 * The options from the environment where the app runs: GITHUB_TOKEN; the repository, FEEDBACK_REPO over the app's
 * package.json `repository`; the site's own addresses a Netlify Function is given (URL, DEPLOY_PRIME_URL, DEPLOY_URL) and
 * any in FEEDBACK_ORIGINS (comma separated). FEEDBACK_GITHUB=fake (files) or fake-fail (refuses) puts the stand-in in
 * GitHub's place for trying an app; a deployed function (AWS_LAMBDA_FUNCTION_NAME set) ignores it, so a stray switch can
 * never make the live site claim an issue it did not file.
 */
export function feedbackOptionsFromEnv(env: Record<string, string | undefined>, app: { repository?: unknown } = {}): FeedbackServerOptions {
  const origins = [env.URL, env.DEPLOY_PRIME_URL, env.DEPLOY_URL, ...(env.FEEDBACK_ORIGINS ?? '').split(',')]
    .map((o) => o?.trim())
    .filter((o): o is string => Boolean(o))
    .flatMap((o) => {
      try {
        return [new URL(o).origin];
      } catch {
        return [];
      }
    })
    .filter((o) => o !== 'null');
  const o: FeedbackServerOptions = { token: env.GITHUB_TOKEN || undefined, repo: env.FEEDBACK_REPO?.trim() || repoFrom(app.repository), origins: [...new Set(origins)] };
  const mode = env.FEEDBACK_GITHUB;
  if ((mode === 'fake' || mode === 'fake-fail') && !env.AWS_LAMBDA_FUNCTION_NAME) o.fetch = standInGitHub(mode === 'fake-fail').fetch;
  return o;
}

// ---------------------------------------------------------------------------
// The issue

/** A file kept on the side branch, by its name and address, for the issue to link. */
export interface KeptFile {
  name: string;
  url: string;
}

/**
 * The issue a report becomes: its title, body and labels. Pure: the addresses of what was kept on the side branch are
 * given. The facts are the report's own (its kind, build, screen, window, browser, what it is about), then the app's;
 * an attachment marked inBody is shown in the body as well as kept as a file.
 */
export function issueFor(
  r: FeedbackReport,
  kept: { screenshotUrl?: string | null; files?: KeptFile[]; facts?: [string, unknown][]; branch?: string } = {},
): { title: string; body: string; labels: string[] } {
  const facts: [string, unknown][] = [
    ['Type', typeWords(r.issueType)],
    ['Build', r.context.build],
    ['Screen', r.screen],
    ['Viewport', r.context.viewport],
    ['User agent', r.context.userAgent],
  ];
  if (r.about?.label || r.about?.id) facts.push(['About', `${r.about.label || r.about.id} (${[r.about.type, r.about.id].filter(Boolean).join(', ')})`]);
  facts.push(...(kept.facts ?? []));
  const files = kept.files ?? [];
  const link = files.length ? `Files with this report, on the ${kept.branch ?? SIDE_BRANCH} branch: ${files.map((f) => `[${f.name}](${f.url})`).join(' · ')}` : null;
  return {
    title: issueTitle(r.body),
    body: issueBody({
      body: r.body,
      facts,
      picks: r.picks,
      where: r.where,
      attachments: r.attachments.filter((a) => a.inBody),
      screenshotUrl: kept.screenshotUrl ?? null,
      annotated: r.annotated,
      link,
    }),
    labels: ['feedback', r.issueType],
  };
}

// ---------------------------------------------------------------------------
// Filing it

/** A report's id on the side branch: when it was filed and a few random letters, so two in a second are two. */
export function reportId(now: Date, random = Math.random): string {
  const iso = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  return `${iso}-${Math.floor(random() * 0xffffff)
    .toString(16)
    .padStart(6, '0')}`;
}

/** Labels already there, per options object (one per function instance), each asked of GitHub once in its life. */
const labelsMade = new WeakMap<FeedbackServerOptions, Set<string>>();

/** How many reports were filed in the last hour, counted on GitHub; 0 when GitHub would not say (the issue's own call then says why). */
async function filedLastHour(gh: ReturnType<typeof gitHub>, repo: string, now: Date): Promise<number> {
  const since = new Date(now.getTime() - 3600_000);
  const res = await gh.call(`/repos/${repo}/issues?labels=feedback&state=all&per_page=100&since=${encodeURIComponent(since.toISOString())}`);
  if (!res.ok) return 0;
  const list = (await res.json().catch(() => [])) as { created_at?: string }[];
  return Array.isArray(list) ? list.filter((i) => i.created_at && new Date(i.created_at) >= since).length : 0;
}

const notSetUp = (o: FeedbackServerOptions): FileResult | null => {
  if (!o.repo) return { ok: false, status: 503, message: 'Filing on GitHub is not set up: no repository is named (package.json’s repository, or FEEDBACK_REPO).' };
  if (!o.token && !o.fetch) return { ok: false, status: 503, message: 'Filing on GitHub is not set up: there is no GITHUB_TOKEN where the app runs.' };
  return null;
};

/** A report already checked, filed. Never throws: a refusal comes back in words. */
async function fileChecked(r: FeedbackReport, o: FeedbackServerOptions, now: Date): Promise<FileResult> {
  const missing = notSetUp(o);
  if (missing) return missing;
  const repo = o.repo!;
  const branch = o.branch ?? SIDE_BRANCH;
  const gh = gitHub({ token: o.token ?? 'stand-in', repo, fetch: o.fetch, timeoutMs: 20_000 });
  try {
    const recent = await filedLastHour(gh, repo, now);
    const cap = o.hourlyCap ?? HOURLY_CAP;
    if (recent >= cap) return { ok: false, status: 429, message: `${recent} reports were filed in the last hour, the most taken in an hour. Try again later.` };

    const made = labelsMade.get(o) ?? new Set<string>();
    labelsMade.set(o, made);
    for (const name of ['feedback', r.issueType]) {
      if (made.has(`${repo}#${name}`)) continue;
      await gh.ensureLabel({ name, ...(LABELS[name] ?? { color: 'ededed', description: '' }) });
      made.add(`${repo}#${name}`);
    }

    const id = reportId(now);
    const dir = `feedback/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${id}`;
    const jpeg = r.screenshot ? /^data:image\/jpeg;base64,(.+)$/.exec(r.screenshot)?.[1] : undefined;
    const screenshotUrl = jpeg ? await gh.putPicture({ branch, id, createdAt: now, jpeg: Buffer.from(jpeg, 'base64') }) : null;
    const files: KeptFile[] = [];
    for (const a of r.attachments) {
      files.push({ name: a.name, url: await gh.putFile({ branch, path: `${dir}/${a.name}`, content: a.content, message: `Feedback ${id}: ${a.name}` }) });
    }
    const issue = await gh.createIssue(issueFor(r, { screenshotUrl, files, facts: o.facts?.(r) ?? [], branch }));
    return { ok: true, issue };
  } catch (e) {
    if (e instanceof GitHubError) return { ok: false, status: 502, message: `GitHub refused it (${e.status}): ${e.message}` };
    const why = e instanceof Error ? (e.name === 'TimeoutError' ? 'it took too long' : e.message) : String(e);
    return { ok: false, status: 502, message: `GitHub did not answer: ${why}.` };
  }
}

/**
 * A report, checked, filed as an issue: the picture and every attachment on the side branch
 * (feedback/<year>/<month>/<id>.jpg and feedback/<year>/<month>/<id>/<name>), then the issue linking them, labelled
 * feedback and bug or feature. Never throws: a refusal comes back in words, with the status to answer.
 */
export async function fileFeedback(raw: unknown, o: FeedbackServerOptions, at: { now?: Date } = {}): Promise<FileResult> {
  let r: FeedbackReport;
  try {
    r = checkReport(raw);
  } catch (e) {
    return { ok: false, status: 400, message: e instanceof Error ? e.message : String(e) };
  }
  return fileChecked(r, o, at.now ?? new Date());
}

// ---------------------------------------------------------------------------
// The door

const answer = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });

const tooLarge = (bytes: number, max: number) => `The report is ${MB(bytes)}, and one may be at most ${MB(max)}. Leaving the picture out makes it smaller.`;

/**
 * Whether a request may file a report, read from its method and headers alone: POST, as JSON (which another site's page
 * cannot send here without a preflight this door never answers), from the app's own pages or those named, and no larger
 * than a report can be by its length. A refusal in words; null when it may.
 */
export function refusal(req: Request, o: Pick<FeedbackServerOptions, 'origins' | 'maxBytes'>): { status: number; message: string; headers?: Record<string, string> } | null {
  if (req.method !== 'POST') return { status: 405, message: 'A report is sent with POST.', headers: { allow: 'POST' } };
  if (!/^application\/json\b/i.test(req.headers.get('content-type') ?? '')) return { status: 415, message: 'A report is sent as JSON.' };
  const origin = req.headers.get('origin');
  if (!origin || (origin !== new URL(req.url).origin && !(o.origins ?? []).includes(origin))) return { status: 403, message: 'Reports are taken only from the app’s own pages.' };
  const max = o.maxBytes ?? MAX_REQUEST_BYTES;
  const length = Number(req.headers.get('content-length') ?? 0);
  if (length > max) return { status: 413, message: tooLarge(length, max) };
  return null;
}

/** The body as text, read no further than `max` bytes: past it, how far it had got. */
async function readUpTo(req: Request, max: number): Promise<{ text: string; bytes: number } | { over: number }> {
  if (!req.body) return { text: '', bytes: 0 };
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > max) {
      await reader.cancel().catch(() => undefined);
      return { over: bytes };
    }
    chunks.push(value);
  }
  return { text: new TextDecoder().decode(Buffer.concat(chunks)), bytes };
}

/**
 * The door: `POST /api/feedback` on any server that speaks web Request and Response (a Netlify Function's default
 * export, Deno, Bun, a Node server through nodeFeedback). The request checked, the app asked (`allow`), the body read
 * no further than the limit, the report checked, the issue filed, the app told (`kept`). Every answer is JSON,
 * `{ ok: true, issue }` or `{ ok: false, message }` with whatever `kept` adds, never a stack.
 */
export async function handleFeedback(req: Request, o: FeedbackServerOptions, at: { now?: Date } = {}): Promise<Response> {
  try {
    const no = refusal(req, o);
    if (no) return answer(no.status, { ok: false, message: no.message }, no.headers);
    const denied = o.allow ? await o.allow(req) : null;
    if (denied) return answer(403, { ok: false, message: denied });
    const max = o.maxBytes ?? MAX_REQUEST_BYTES;
    const read = await readUpTo(req, max);
    if ('over' in read) return answer(413, { ok: false, message: tooLarge(read.over, max) });
    let raw: unknown;
    try {
      raw = JSON.parse(read.text);
    } catch {
      return answer(400, { ok: false, message: 'The report could not be read as JSON.' });
    }
    let r: FeedbackReport;
    try {
      r = checkReport(raw);
    } catch (e) {
      return answer(400, { ok: false, message: e instanceof FeedbackInputError ? e.message : 'The report could not be read.' });
    }
    const filed = await fileChecked(r, o, at.now ?? new Date());
    let extra: Record<string, unknown> = {};
    try {
      extra = (await o.kept?.(r, filed)) ?? {};
    } catch {
      // The app's own keeping failed: the issue stands, and the answer says only what is so.
    }
    return filed.ok ? answer(200, { ...extra, ok: true, issue: filed.issue }) : answer(filed.status, { ...extra, ok: false, message: filed.message });
  } catch {
    return answer(500, { ok: false, message: 'The report could not be filed.' });
  }
}
