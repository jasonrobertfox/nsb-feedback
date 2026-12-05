/** nsb-feedback/react: the button, the picker and the sheet. Load nsb-feedback/style.css once with them. */
export { FeedbackProvider, type FeedbackProviderProps } from './Feedback.tsx';
export { FeedbackPicker, type Picked } from './Picker.tsx';
export { FeedbackContext, useFeedback, useFeedbackAbout, type FeedbackState } from './context.ts';
export { DEFAULT_WORDS, sentWords, type FeedbackWords } from './words.ts';
export * from '../core/report.ts';
