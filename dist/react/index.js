/** nsb-feedback/react: the button, the picker and the sheet. Load nsb-feedback/style.css once with them. */
export { FeedbackProvider } from "./Feedback.js";
export { FeedbackPicker } from "./Picker.js";
export { FeedbackContext, useFeedback, useFeedbackAbout } from "./context.js";
export { DEFAULT_WORDS, sentWords } from "./words.js";
// The sheet's column on its own, for an app's help to show the real thing small (the portal's How to report).
export { canSend, WritingColumn } from "./Writing.js";
export * from "../core/report.js";
