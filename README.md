# nsb-feedback

Reports from any screen of a web app, an issue or an idea alike, the way Never Stop Building's apps take them.

Pressing **Feedback** first lets the reporter pick the parts of the page the report is about, on the page itself:
moving over the page outlines each part with its name, a click picks it, numbered, and nothing under a click is
pressed. Then the sheet asks one thing, the issue or idea, the only field it waits on; under it what was picked, each
with a comment of its own if the reporter writes one; beside it a picture of the window with each pick outlined and
numbered, and Circle, Box, Arrow and Pen to mark anything more. Each pick goes
with the report as the page knew it: its words, the components that drew it, where it sits, the heading over it, its
box, how it looks. Whoever fixes it goes straight to the code instead of reading a picture.

Every report becomes a GitHub issue on the app's own repository: the provider posts it to `/api/feedback`, the
package's door on the app's server files it with its picture and files, and the sheet names the issue. An app can still
keep its reports its own way (`send`), and a release can close the issues its commits name.

It started as the NSB Build Portal's own (design studies 05 and 55) and was taken out of it on 2026-12-04 so every app
can use it (Jason: "ensure the architecture for this feadback engine can be mostly selfcontained and application
independant so that all of my software projects can use it").

## The parts

| Import | What it holds | Where it runs |
|---|---|---|
| `nsb-feedback` | The report's shape (`FeedbackReport`, `FeedbackPick`), reading a pick off the page, the marks, the picture of the screen, checking picks | Browser (the server part reuses the types and checks) |
| `nsb-feedback/react` | `FeedbackProvider` (the button, the picker, the sheet), `useFeedback`, `useFeedbackAbout` | React 19 |
| `nsb-feedback/style.css` | The look: NSB style guide v2, every colour and face a custom property | Load once |
| `nsb-feedback/server` | `handleFeedback` (the door: a report filed as a GitHub issue, on web Request and Response), `nodeFeedback` (the same on Node or a Vite dev server), `feedbackOptionsFromEnv`, `standInGitHub`; underneath, `checkReport`, `checkPicks`, `issueTitle`, `issueBody`, `gitHub` | Node 22+, or any server with web Request and Response |
| `nsb-feedback/release` | `reportsIn`, `readLog`, `closeShipped`: a release closes the issues its commits name on a `Reports:` line, once each; `commitsBetween` and `closeRelease` for a deploy job | Node 22+ |

How to put it into an app: [ADOPTING.md](ADOPTING.md). What changed in each version: [CHANGELOG.md](CHANGELOG.md).

## Working on it

```
npm install
npm test            # vitest under Node: the pure modules
npm run typecheck
npm run lint
npm run build       # dist/: what an app installs; commit it with the change, then tag the version
```

Sources are TypeScript with `.ts` imports and erasable syntax only; `dist/` is the built JavaScript and declarations,
committed, so an app installs a tag from GitHub with nothing to build. A change goes in a new version: bump
`package.json`, build, note it in CHANGELOG.md, commit, tag `vX.Y.Z`, push the tag. An app moves only when it changes
the tag it names.
