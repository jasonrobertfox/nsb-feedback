/** nsb-feedback/react: the button, the picker and the sheet. Load nsb-feedback/style.css once with them. */
export { FeedbackProvider, type FeedbackProviderProps } from './Feedback.tsx';
export { FeedbackPicker, type Picked } from './Picker.tsx';
export { FeedbackContext, useFeedback, useFeedbackAbout, type FeedbackState } from './context.ts';
export { DEFAULT_WORDS, sentWords, type FeedbackWords } from './words.ts';
// The sheet's column on its own, for an app's help to show the real thing small (the portal's How to report).
export { canSend, WritingColumn, type WritingColumnProps } from './Writing.tsx';
export * from '../core/report.ts';
