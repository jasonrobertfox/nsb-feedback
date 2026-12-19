# Changes

## 0.3.0 (2026-12-19)

The sheet asks one thing, the issue or idea (Jason, 2026-12-18: "i only ever use bug and its too confusing to have bug
or feature ... and then you can optionally add comments to the things you selected").

- No Bug or Feature step and no Back: after picking, or Skip, the sheet opens on **What's the issue or idea?**, that
  field first and the only one Send waits on; under it the parts picked, numbered, each with a comment of its own if
  the reporter writes one ("A comment on this one, if you like").
- A report has no kind: `IssueType` and `report.issueType` are gone, and every issue is labelled `feedback` and `bug`
  (`ISSUE_LABELS`). A kind an older client still sends is let go; its report is filed the same way.
- Words: `heading` and `placeholder` are new; `bug`, `feature`, `bugHint` and `featureHint` are gone, so an app still
  passing them gets a type error to remove them. `sentWords` names no kind ("Filed on GitHub as issue #3.").
- `open({ about })`: `issueType` is gone from it.
- `WritingColumn` and `canSend` are exported, for an app's help to show the sheet's column itself.
- The tools are in the first bar, Select first (Jason, 2026-12-18: "i want the drawing tools as part of the initial
  menu, selection being the first thing, make it very easy and prominent and generalizable to all the applications that
  use it"): **Select**, **Circle**, **Box**, **Arrow**, **Pen**, then **Undo**, each a picture and a word, a row of
  their own at the foot on a phone. A mark is drawn on the page itself, kept in the page's pixels as it scrolls, and
  burnt into the picture taken at Done; the bar's words change with the tool, and counts "1 picked · 1 drawn".
- The sheet shows the picture as picked and drawn, with no tools of its own (Jason, 2026-12-19, A): pointing is done on
  the page, and **Pick or draw more** goes back to it.
- On a phone the picture keeps its share of the sheet on top (at least 9rem, 38%) and the words scroll under it, where
  a long column used to squeeze the picture out.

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
