# Putting nsb-feedback into an app

## Install it, pinned

```
npm install nsb-feedback@https://github.com/jasonrobertfox/nsb-feedback/archive/refs/tags/v0.2.0.tar.gz
```

The tagged release's archive, not a `github:` address: npm writes a git address into the lockfile as SSH, which CI and
Netlify cannot clone without a key, while the archive installs over plain HTTPS with its checksum in the lockfile. The
repository is public, so no token is needed anywhere `npm ci` runs (CI, Netlify, cloud sessions). The app stays on that
tag until it names another; nothing changes for it before then.

## The button, the picker and the sheet (React)

```tsx
import { FeedbackProvider } from 'nsb-feedback/react';
import 'nsb-feedback/style.css';

<FeedbackProvider build={import.meta.env.VITE_COMMIT_SHA}>
  <App />
</FeedbackProvider>
```

With no `send` of its own, the provider posts every report to `/api/feedback` on the app's own origin, where the
server's door (below) files it as a GitHub issue on the app's repository (Jason, 2026-12-05: "The feed back engine
should always be logging bugs as GitHub issues for whatever repository it is attached to"). The sheet then names the
issue: "Bug filed on GitHub as issue #12 (https://github.com/owner/name/issues/12)." A report that could not be filed
says why in plain words ("Not filed on GitHub: GitHub refused it (503): …"), and goes to `onUnsent` if the app has one.

What the provider takes, all optional:

| Prop | What it is for |
|---|---|
| `send(report)` | The app's own place for reports, in place of filing them: its API, a download, a queue. Throw to refuse: the message shows on the sheet. Given, nothing below about filing applies. |
| `endpoint` | Where reports are posted to be filed; `/api/feedback` unless given. |
| `headers()` | Headers added to the post (a dev server's write token). |
| `onUnsent(report, why)` | A report that could not be filed and that the server kept nowhere: the app keeps it (a queue to download) and returns where, in words, for the sheet. Without it the sheet shows why and keeps the report to send again. |
| `onSent(report, sent)` | Told once a report has gone: `sent` is `{ issue }`, or `{ notFiled, kept }`. A count of reports waiting refreshes here. |
| `show` | Whether the button shows (the portal: only to someone signed in). |
| `words` | Any of the button's and the sheet's words (`trigger`, `pointer`, `bug`, `feature`, `bugHint`, `featureHint`, `sent(report, sent)`). Plain words, never "said"/"to say". |
| `where()` | Plain JSON about the screen as the report is sent: the route, the open design, the lesson and step. Goes in `report.where`, and in the issue as JSON. |
| `attachments()` | Text or JSON sent beside the picture, each `{ name, type: 'json' \| 'text', content, inBody? }` (`project.json`, the console's last lines). May be async. Filed, each is a file on the side branch linked from the issue; `inBody: true` shows short text in the issue too. Names are file names (letters, digits, `.`, `-`, `_`), at most 12. |
| `pickAt(el, point)` | What the app says of a point picked where the page cannot: a WebGL canvas has no element under the pointer but itself, so a three.js scene answers with the member or joint there: `{ words, what, box, detail }` over what the canvas element gives. Return null to leave the element's own. |
| `note` | Something above the words (the portal: you are seeing it as a client). |
| `build` | The build the app runs, sent in `report.context`. |
| `errorWords(e)` | A refusal in the app's own words. |

`useFeedback()` gives `open({ issueType, about })` (a "Report a bug" link elsewhere opens the picker already on a bug),
`about`/`setAbout`, and `how`/`showHow` (while the app shows how to report, the button is pointed at).
`useFeedbackAbout({ type, id, label })` pins what a screen is about; it goes in `report.about`.

Everything the package draws is marked `data-feedback-ui`, so it is never in the picture of the screen.

## The look

`style.css` draws it in the NSB style guide v2. An app sets any of these on `:root` to make it its own:
`--nsbf-paper --nsbf-sheet --nsbf-inset --nsbf-ink --nsbf-ink-2 --nsbf-ink-3 --nsbf-rule --nsbf-rule-strong
--nsbf-alert --nsbf-sumi --nsbf-dark-3 --nsbf-sans --nsbf-mono --nsbf-display --nsbf-z` (the button's layer; the picker
and the sheet sit 10 above it). No Tailwind is needed. The fonts (Inter, DM Mono, Newsreader) are the app's to load.

## Component names in a pick

A pick names the React components that drew it. A production build keeps those names only if it is told to; with Vite 8:

```ts
build: { rolldownOptions: { output: { keepNames: true } } }
```

On the portal that costs about 20 KB more to load, compressed (5% of its main download). Without it a live build's
picks still carry their words, place, box and look.

## Checking a report on a server

```ts
import { checkPicks, FeedbackInputError } from 'nsb-feedback/server';

const picks = checkPicks(body.picks); // throws FeedbackInputError, its message fit to show, on anything not a part of a page
```

## Filing reports as GitHub issues: the server's door

### The token, once per app

1. On GitHub: Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token.
2. Repository access: Only select repositories, and pick the app's own repository.
3. Permissions → Repository permissions: **Issues: Read and write** and **Contents: Read and write** (Contents keeps
   each report's picture and files on the `feedback-assets` branch). Metadata: Read-only comes with them.
4. Copy the token. Put it where the app's server runs as `GITHUB_TOKEN`: on Netlify, Site configuration → Environment
   variables → Add a variable, scoped to Functions; on the machine that runs the dev server, a line `GITHUB_TOKEN=…` in
   the app's `.env` (kept out of git). Never in the page's code: only the server reads it.

The repository the issues go to is the app's own, read from its `package.json`:

```json
"repository": { "type": "git", "url": "git+https://github.com/owner/name.git" }
```

`FEEDBACK_REPO=owner/name` in the environment overrides it.

### On Netlify: a function of a few lines

`netlify/functions/feedback.ts`:

```ts
import { feedbackOptionsFromEnv, handleFeedback } from 'nsb-feedback/server';
import pkg from '../../package.json' with { type: 'json' };

const options = feedbackOptionsFromEnv(process.env, pkg);

export default (req: Request) => handleFeedback(req, options);

export const config = { path: '/api/feedback', rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
```

and in `netlify.toml`:

```toml
[functions]
  directory = "netlify/functions"
  node_bundler = "esbuild"
```

A deploy from the command line names it too: `netlify deploy --prod --dir=dist --functions=netlify/functions`.

### On a Node server or a Vite dev server

```ts
import { feedbackOptionsFromEnv, nodeFeedback } from 'nsb-feedback/server';

// vite.config.ts, in a plugin's configureServer(server):
const env = { ...process.env, ...loadEnv(server.config.mode, server.config.root, '') }; // .env's GITHUB_TOKEN
server.middlewares.use('/api/feedback', nodeFeedback(feedbackOptionsFromEnv(env, pkg)));
```

`nodeFeedback` is also an `http.createServer` handler and Express middleware.

### What the door does

`handleFeedback(request, options)` answers in JSON, never with a stack:

| Asked | Answer |
|---|---|
| Anything but POST | 405, `allow: POST` |
| Not `content-type: application/json` | 415 |
| From a page of another site, or with no `Origin` | 403. The request's own origin is allowed, and `origins` (Netlify's `URL`, `DEPLOY_PRIME_URL` and `DEPLOY_URL`, and `FEEDBACK_ORIGINS`, comma separated) |
| Larger than `maxBytes` (5 MB) by its length or as read | 413, with its size in words; the body is never read past the limit |
| A report that does not check (no words, not a bug or a feature request, a pick that is not a part of a page, a picture that is not a JPEG, an attachment with a name that is not a file name) | 400, what was wrong in words |
| `hourlyCap` (60) reports already filed in the last hour, counted on GitHub | 429 |
| No token or no repository | 503, which of them is missing |
| GitHub refuses or does not answer | 502, GitHub's own words |
| Filed | 200 `{ ok: true, issue: { number, url } }` |

Filed, the issue is titled by the report's first line and labelled `feedback` and `bug` or `feature` (the labels are
made on the repository the first time). Its body: the reporter's words fenced as data; a table of the build, screen,
window, browser and what it is about, then the app's own `facts(report)`; the picks as a table; `where` as JSON; any
`inBody` attachment; the picture; and a link to each attachment, kept beside the picture on the `feedback-assets` branch
(`feedback/<year>/<month>/<id>.jpg` and `feedback/<year>/<month>/<id>/<name>`).

What the guard stops and what it does not: the origin check and JSON-only stop another site's page from filing through
a visitor's browser; it does not stop a script that sets its own `Origin` header. The hourly cap, counted on GitHub,
bounds what any number of senders can file in an hour; on Netlify, the function's `rateLimit` bounds one address to a
few a minute (Netlify answers 429 itself, before the function runs). Neither is a sign-in: a site anyone can open can be
sent reports by anyone.

Two more options for a dev server: `allow(request)` is asked before the body is read, returning words to refuse with (a
403) or null; `kept(report, filed)` is told of every report checked, filed or not, and what it returns is added to the
answer: `{ kept: 'Its folder on the dev server: …' }` shows on the sheet beside the issue, and a report the server kept
is never handed to `onUnsent` as well.

### Trying it without GitHub

`FEEDBACK_GITHUB=fake` in the environment puts a stand-in in GitHub's place (`standInGitHub`): reports file as issues
numbered from 1, kept in memory, and nothing reaches GitHub. `FEEDBACK_GITHUB=fake-fail` makes every call fail, to see
what the sheet says then. A deployed Netlify Function ignores both.

### The parts underneath

The door is built on these, for an app that files its own way:

```ts
import { gitHub, issueBody, issueTitle } from 'nsb-feedback/server';

const gh = gitHub({ token: process.env.GITHUB_TOKEN!, repo: 'owner/name' });
const picture = report.screenshot ? await gh.putPicture({ branch: 'feedback-assets', id, createdAt: new Date(), jpeg }) : null;
const issue = await gh.createIssue({
  title: issueTitle(report.body),
  body: issueBody({ body: report.body, facts: [['Type', report.issueType], ['Screen', report.screen]], picks: report.picks, where: report.where, attachments: report.attachments, screenshotUrl: picture, annotated: report.annotated }),
  labels: ['feedback', report.issueType],
});
```

The token stays on the server. A static site with no function keeps its reports another way (`send`, `onUnsent`).

## Closing issues when a release ships

A commit names the issues it fixes on a line of its own, `Reports: #91, #92`, never GitHub's closing words (they close
an issue on the merge, before it is live). Once the release is live:

```ts
import { closeShipped, LOG_FORMAT, readLog } from 'nsb-feedback/release';

const commits = readLog(execSync(`git log --format=${LOG_FORMAT} ${from}..${to}`).toString());
await closeShipped(commits, { token, repo, sha: to });
```

Each issue is closed once, as completed, with a comment saying when it went live; one reopened stays open until a later
commit names it.

From a GitHub Actions job that deploys on a push, with no history checked out, `closeRelease` reads the commits from
GitHub's compare (the push's `before` to its `sha`); a new branch's `before` is no commit, and closes nothing:

```ts
// scripts/closeShipped.ts
import { closeRelease } from 'nsb-feedback/release';

await closeRelease({ token: process.env.GITHUB_TOKEN, repo: process.env.REPO!, before: process.env.BEFORE!, sha: process.env.SHA! });
```

```yaml
    permissions:
      contents: read
      issues: write
    steps:
      # … after the deploy step
      - name: Close the issues this release fixes
        continue-on-error: true
        env:
          GITHUB_TOKEN: ${{ github.token }}
          REPO: ${{ github.repository }}
          BEFORE: ${{ github.event.before }}
          SHA: ${{ github.sha }}
        run: node --experimental-strip-types scripts/closeShipped.ts
```

The workflow's own token is enough here (`issues: write`); the app's `GITHUB_TOKEN` for filing is a different one, kept
where the app runs.
