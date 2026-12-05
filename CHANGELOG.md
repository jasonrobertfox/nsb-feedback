# Changes

## 0.2.0 (2026-12-05)

Every report a GitHub issue on the app's own repository (Jason, 2026-12-05: "The feed back engine should always be
logging bugs as GitHub issues for whatever repository it is attached to"; "make it part of the feedback package so
every app gets it").

- The server's door, `handleFeedback(request, options)` on web Request and Response (a Netlify Function in a few
  lines), and `nodeFeedback(options)` for a Node server or a Vite dev server. It takes POST, JSON, from the app's own
  pages, up to 5 MB, a report that checks (`checkReport`), at most 60 an hour counted on GitHub; it keeps the picture and
  every attachment on the `feedback-assets` branch, files the issue linking them, labelled `feedback` and `bug` or
  `feature`, and answers with the issue's number and address. Every refusal is JSON in words, never a stack.
- `feedbackOptionsFromEnv`: `GITHUB_TOKEN`, the repository from package.json (`FEEDBACK_REPO` over it), the site's own
  addresses; `FEEDBACK_GITHUB=fake` or `fake-fail` for trying it with `standInGitHub`, never on a deployed function.
- The provider: `send` is optional. Without it every report is posted to `/api/feedback` (`endpoint`), the sheet names
  the issue, and a report not filed says why and goes to `onUnsent(report, why)`. New props `headers` and `onSent`. An
  app's own `send` works as before.
- `words.sent(report, sent)` takes what became of the report; `sentWords` is the default.
- An attachment may be `inBody`: kept as a file and shown in the issue too.
- `gitHub(...)`: `putFile` and `ensureLabel`.
- The release: `commitsBetween` reads a release's commits from GitHub's compare, and `closeRelease` closes what they
  name, for a deploy job with no history checked out.
- `checkPick`: a pick with no list of components says so, apart from one with too many.

## 0.1.0 (2026-12-04)

Taken out of the NSB Build Portal so every app can use it, with nothing in it of the portal's.

- Picking the parts of the page before writing (the portal's design study 55): hover outlines, click picks, numbered;
  a comment on each pick; picks outlined on the picture; `pickAt` for parts of a canvas the page cannot name.
- The sheet: Circle, Box, Arrow and Pen on the picture of the window, the reporter's words, Pick another.
- `send` decides where a report goes; `where` and `attachments` carry the app's own facts.
- The look as plain CSS with custom properties.
- On a server: `checkPicks`, the GitHub issue's title and body (what they picked as a table), and a GitHub client.
- A release closes the issues its commits name on a `Reports:` line, once each.
