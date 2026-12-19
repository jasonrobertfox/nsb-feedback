/**
 * A report as every app sends it: the issue or idea in the reporter's words, with the parts of the page they picked
 * (each with a comment if they wrote one), a picture of the screen marked up, and whatever the app adds about where it
 * was. A report has no kind (Jason, 2026-12-18: "i only ever use bug and its too confusing to have bug or feature"):
 * filed as an issue it is a bug. The app's store decides where it goes (its API, a folder on a dev server, a download,
 * a GitHub issue); nothing here assumes one.
 */
/** The most picks a report carries. */
export const MAX_PICKS = 20;
