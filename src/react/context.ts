import { createContext, useContext, useEffect } from 'react';
import type { FeedbackAbout, IssueType } from '../core/report.ts';

export interface FeedbackState {
  /** What the screen is about, as it pinned it: sent with a report opened from it. */
  about: FeedbackAbout | null;
  setAbout: (about: FeedbackAbout | null) => void;
  /** Start a report: picking first, then the sheet, already a bug or a feature if given, about a record if given (the screen's otherwise). */
  open: (o?: { issueType?: IssueType; about?: FeedbackAbout | null }) => void;
  /** Whether the app is showing how to report: the button is pointed at meanwhile. */
  how: boolean;
  showHow: (open: boolean) => void;
}

export const FeedbackContext = createContext<FeedbackState | null>(null);

export function useFeedback(): FeedbackState {
  const c = useContext(FeedbackContext);
  if (!c) throw new Error('FeedbackProvider missing');
  return c;
}

/** Declare what this screen is about (a record on it), for as long as it is shown. */
export function useFeedbackAbout(about: FeedbackAbout | null): void {
  const { setAbout } = useFeedback();
  const type = about?.type ?? null;
  const id = about?.id ?? null;
  const label = about?.label ?? null;
  useEffect(() => {
    setAbout(type !== null && id !== null && label !== null ? { type, id, label } : null);
    return () => setAbout(null);
  }, [type, id, label, setAbout]);
}
