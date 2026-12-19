import { pickName } from '../core/pick.ts';
import type { FeedbackAbout, FeedbackAttachment, FeedbackReport } from '../core/report.ts';
import type { Picked } from './Picker.tsx';
import type { FeedbackWords } from './words.ts';

/**
 * The sheet's one question and what goes with it (Jason, 2026-12-18: "Just go right to what's the issue, or what's
 * your idea, or like, what are you thinking? And then you can add commentary if you want"): the issue or idea first,
 * the only field Send waits on; then the parts picked, numbered as on the picture, each with a comment of its own if
 * the reporter writes one; then the picture's switch and Send. Pure, so its rules are tested without a browser.
 */

/** Send waits for the issue or idea alone: a comment on a picked part never stands in for it. */
export const canSend = (body: string, sending: boolean): boolean => !sending && body.trim().length > 0;

/** The report the sheet sends: its words trimmed, a pick's comment kept only when written. A report has no kind. */
export function reportFrom(o: {
  body: string;
  about: FeedbackAbout | null;
  picks: Picked[];
  screen: string;
  context: FeedbackReport['context'];
  where: Record<string, unknown>;
  screenshot: string | null;
  annotated: boolean;
  attachments: FeedbackAttachment[];
}): FeedbackReport {
  return {
    body: o.body.trim(),
    about: o.about,
    screen: o.screen,
    context: o.context,
    where: o.where,
    picks: o.picks.map(({ pick: { comment, ...p } }) => (comment?.trim() ? { ...p, comment: comment.trim() } : p)),
    screenshot: o.screenshot,
    annotated: o.annotated,
    attachments: o.attachments,
  };
}

export interface WritingColumnProps {
  words: FeedbackWords;
  picks: Picked[];
  about: FeedbackAbout | null;
  body: string;
  onBody: (body: string) => void;
  onComment: (i: number, comment: string) => void;
  onTakeOut: (i: number) => void;
  onPickAgain: () => void;
  /** Whether anything was drawn on the page. */
  marked?: boolean;
  /** Whether a picture of the screen was taken (or is being taken), so it can be left out. */
  hasPicture: boolean;
  includeShot: boolean;
  onIncludeShot: (include: boolean) => void;
  sending: boolean;
  error: string | null;
  onSend: () => void;
  /** Beside the picture, with room for more lines. */
  large: boolean;
}

export function WritingColumn(p: WritingColumnProps) {
  return (
    <div>
      {p.about ? (
        <p className="nsbf-about">
          About <span className="nsbf-about-label">{p.about.label}</span>
        </p>
      ) : null}
      <textarea
        autoFocus
        rows={p.large ? 6 : 4}
        value={p.body}
        onChange={(e) => p.onBody(e.target.value)}
        aria-label={p.words.heading}
        placeholder={p.words.placeholder}
        className="nsbf-words"
      />
      <PickedList picks={p.picks} marked={p.marked ?? false} onTakeOut={p.onTakeOut} onComment={p.onComment} onPickAgain={p.onPickAgain} />
      {p.hasPicture ? (
        <label className="nsbf-label nsbf-include">
          <input type="checkbox" checked={p.includeShot} onChange={(e) => p.onIncludeShot(e.target.checked)} />
          Include the picture of the screen
        </label>
      ) : null}
      {p.error ? (
        <p role="alert" className="nsbf-error">
          {p.error}
        </p>
      ) : null}
      <div className="nsbf-actions">
        <button type="button" className="nsbf-btn nsbf-btn-primary" onClick={p.onSend} disabled={!canSend(p.body, p.sending)}>
          {p.sending ? 'Working…' : 'Send'}
        </button>
      </div>
    </div>
  );
}

/**
 * What was picked, numbered as on the picture, each with a comment of its own if the reporter writes one (Jason,
 * 2026-12-04: "i should be able to add commentary to the eliments i picked"), each taken out by itself; Pick or draw more
 * goes back to the page, the one place to point (Jason, 2026-12-19, A: the picture as drawn).
 */
function PickedList({
  picks,
  marked,
  onTakeOut,
  onComment,
  onPickAgain,
}: {
  picks: Picked[];
  marked: boolean;
  onTakeOut: (i: number) => void;
  onComment: (i: number, comment: string) => void;
  onPickAgain: () => void;
}) {
  return (
    <div className="nsbf-picked">
      {picks.length ? (
        <>
          <p className="nsbf-label nsbf-picked-head">Picked</p>
          <ul className="nsbf-picked-list">
            {picks.map((p, i) => (
              <li key={i} className="nsbf-picked-row">
                <span className="nsbf-num nsbf-dot">{i + 1}</span>
                <span className="nsbf-picked-name">
                  {pickName(p.pick)}
                  <span className="nsbf-picked-where">{[p.pick.under, p.pick.drawnBy[0]].filter(Boolean).join(' · ') || p.pick.what}</span>
                </span>
                <button type="button" className="nsbf-link nsbf-picked-out" onClick={() => onTakeOut(i)}>
                  Take out
                </button>
                <textarea
                  rows={1}
                  aria-label={`Your comment on ${i + 1}`}
                  value={p.pick.comment ?? ''}
                  onChange={(e) => onComment(i, e.target.value)}
                  maxLength={2000}
                  placeholder="A comment on this one, if you like"
                  className="nsbf-picked-comment"
                />
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <button type="button" className="nsbf-link nsbf-pick-again" onClick={onPickAgain}>
        {picks.length || marked ? 'Pick or draw more' : 'Pick or draw on the page'}
      </button>
    </div>
  );
}
