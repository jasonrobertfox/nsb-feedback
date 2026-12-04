# Putting nsb-feedback into an app

## Install it, pinned

```
npm install nsb-feedback@https://github.com/jasonrobertfox/nsb-feedback/archive/refs/tags/v0.1.0.tar.gz
```

The tagged release's archive, not a `github:` address: npm writes a git address into the lockfile as SSH, which CI and
Netlify cannot clone without a key, while the archive installs over plain HTTPS with its checksum in the lockfile. The
repository is public, so no token is needed anywhere `npm ci` runs (CI, Netlify, cloud sessions). The app stays on that
tag until it names another; nothing changes for it before then.

## The button, the picker and the sheet (React)

```tsx
import { FeedbackProvider, type FeedbackReport } from 'nsb-feedback/react';
import 'nsb-feedback/style.css';

async function send(report: FeedbackReport) {
  // Wherever this app keeps reports. Throw to refuse: the message shows on the sheet.
  await fetch('/api/feedback', { method: 'POST', body: JSON.stringify(report), headers: { 'content-type': 'application/json' } });
}

<FeedbackProvider send={send} build={import.meta.env.VITE_COMMIT_SHA}>
  <App />
</FeedbackProvider>
```

What the provider takes, all but `send` optional:

| Prop | What it is for |
|---|---|
| `send(report)` | Where a report goes. No assumption of an API, a session or an id from a server: a folder on the dev server, a download, a queue kept in the browser and saved later all fit. |
| `show` | Whether the button shows (the portal: only to someone signed in). |
| `words` | Any of the button's and the sheet's words (`trigger`, `pointer`, `bug`, `feature`, `bugHint`, `featureHint`, `sent(report)`). Plain words, never "said"/"to say". |
| `where()` | Plain JSON about the screen as the report is sent: the route, the open design, the lesson and step. Goes in `report.where`. |
| `attachments()` | Text or JSON sent beside the picture, each `{ name, type: 'json' \| 'text', content }` (`project.json`, the console's last lines). May be async. |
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

## Filing it as a GitHub issue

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

The token stays on the server. A static site with no server keeps its reports another way (a download, a dev-server
folder) or files them through a function of its own that holds the token.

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
