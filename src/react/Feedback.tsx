import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { captureScreen } from '../core/capture.ts';
import { markInWindow, markLines, type Mark } from '../core/marks.ts';
import { outlineIn, windowNow, type PickAt, type WindowNow } from '../core/pick.ts';
import { BENGARA, burnIn, dotRadius, type Box } from '../core/picture.ts';
import type { FeedbackAbout, FeedbackAttachment, FeedbackReport, FeedbackSent } from '../core/report.ts';
import { deliverReport } from '../core/send.ts';
import { FeedbackContext } from './context.ts';
import { FeedbackPicker, type Picked } from './Picker.tsx';
import { DEFAULT_WORDS, type FeedbackWords } from './words.ts';
import { canSend, reportFrom, WritingColumn } from './Writing.tsx';

/**
 * One capture tool on every screen of an app (the portal's spec §10, made app-neutral 2026-12-04: Jason, "ensure the
 * architecture for this feadback engine can be mostly selfcontained and application independant so that all of my
 * software projects can use it"). Pressing the button first lets the reporter pick the parts of the page the report
 * is about, on the page itself, or Skip; then the sheet, which asks one thing, the issue or idea (Jason, 2026-12-18:
 * "Just go right to what's the issue, or what's your idea"), then lists what was picked, each with a comment of its own
 * if the reporter writes one, beside a picture of the window with each pick outlined and numbered and the marks drawn on
 * the page (the first bar's Circle, Box, Arrow and Pen) burnt in where they were. A report is filed as a GitHub issue through the app's endpoint (`handleFeedback` on its server; Jason, 2026-12-05:
 * "make it part of the feedback package so every app gets it"), or goes wherever the app's own `send` puts it. The layer
 * sits above everything else in the app, so a page that broke can still be reported.
 */
export interface FeedbackProviderProps {
  children?: ReactNode;
  /**
   * Where a report goes, if the app keeps reports its own way: its API, a folder, a download, a queue. A refusal throws,
   * its message shown on the sheet. Without it, every report is posted to `endpoint` to be filed as a GitHub issue.
   */
  send?: (report: FeedbackReport) => Promise<void>;
  /** Where reports are posted to be filed: `/api/feedback` unless given. */
  endpoint?: string;
  /** Headers the app adds to that post (a dev server's write token). */
  headers?: () => Record<string, string>;
  /**
   * A report that could not be filed and that the server kept nowhere, with why: the app keeps it (a queue to download)
   * and answers where, in words the sheet shows after why. Without it the sheet shows why and the report waits there.
   */
  onUnsent?: (report: FeedbackReport, why: string) => string | void | Promise<string | void>;
  /** Told once a report has gone, and what became of it (undefined after the app's own send). */
  onSent?: (report: FeedbackReport, sent: FeedbackSent | undefined) => void;
  /** Whether the button shows (the portal: only to someone signed in). */
  show?: boolean;
  words?: Partial<FeedbackWords>;
  /** What the app says about the screen as the report is sent: plain JSON. */
  where?: () => Record<string, unknown>;
  /** What the app sends beside the picture (its state, the console's last lines). */
  attachments?: () => FeedbackAttachment[] | Promise<FeedbackAttachment[]>;
  /** What the app says of a point picked where the page cannot (a part of a 3D scene on a canvas). */
  pickAt?: PickAt;
  /** A note above the words (the portal: you are seeing it as a client). */
  note?: ReactNode;
  /** The build the app runs, sent with the report. */
  build?: string;
  /** A refusal in the app's own words; its message otherwise. */
  errorWords?: (e: unknown) => string;
}

interface OpenState {
  about: FeedbackAbout | null;
  /** Picking the parts of the page it is about: the sheet waits, hidden, until Done or Skip. */
  picking: boolean;
  /** Picking again from the sheet (Pick or draw more): Done goes back to it, picked or not, and nothing leaves the report. */
  again: boolean;
  picks: Picked[];
  /** The marks drawn on the page while picking, in the page's own pixels. */
  marks: Mark[];
  /** undefined while the picture is still being taken; null if it could not be. */
  screenshot: string | null | undefined;
  /** The window as the picture was taken: where each pick is outlined on it. */
  shotWindow: WindowNow | null;
}

export function FeedbackProvider(props: FeedbackProviderProps) {
  const { children, show = true, pickAt } = props;
  const words = useMemo(() => ({ ...DEFAULT_WORDS, ...props.words }), [props.words]);
  const [about, setAbout] = useState<FeedbackAbout | null>(null);
  const [state, setState] = useState<OpenState | null>(null);
  const [how, showHow] = useState(false);

  // Picking first, on the page as it is; then the sheet opens and the picture of the screen is taken behind it (the
  // picker and the sheet mark themselves data-feedback-ui, so neither appears in the picture).
  const open = useCallback(
    (o: { about?: FeedbackAbout | null } = {}) => {
      showHow(false);
      setState({ about: o.about === undefined ? about : o.about, picking: true, again: false, picks: [], marks: [], screenshot: undefined, shotWindow: null });
    },
    [about],
  );
  const setPicks = useCallback((picks: Picked[]) => setState((s) => (s ? { ...s, picks } : s)), []);
  const setMarks = useCallback((marks: Mark[]) => setState((s) => (s ? { ...s, marks } : s)), []);
  const close = useCallback(() => setState(null), []);
  // Done or Skip: the sheet, and the picture of the window as it is now, the picks outlined where they are on it.
  const donePicking = useCallback(() => {
    setState((s) => (s ? { ...s, picking: false, screenshot: undefined } : s));
    const shotWindow = windowNow();
    void captureScreen().then((screenshot) => setState((s) => (s && !s.picking ? { ...s, screenshot, shotWindow } : s)));
  }, []);
  const pickAgain = useCallback(() => setState((s) => (s ? { ...s, picking: true, again: true } : s)), []);

  const value = useMemo(() => ({ about, setAbout, open, how, showHow }), [about, open, how]);

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      {show && !state?.picking ? <FeedbackTrigger words={words} onClick={() => open()} pointed={how} /> : null}
      {/* Back from the report to pick again, leaving only goes back to it: what was written there waits. */}
      {state?.picking ? (
        <FeedbackPicker
          picks={state.picks}
          marks={state.marks}
          again={state.again}
          pickAt={pickAt}
          onChange={setPicks}
          onMarks={setMarks}
          onDone={donePicking} onCancel={state.again ? donePicking : close} />
      ) : null}
      {/* Kept while picking again, hidden, so what was written and drawn waits for it. */}
      {state ? (
        <FeedbackSheet
          props={props}
          words={words}
          initial={state}
          hidden={state.picking}
          onClose={close}
          onPickAgain={pickAgain}
          onTakeOut={(i) => setPicks(state.picks.filter((_, j) => j !== i))}
          onComment={(i, comment) => setPicks(state.picks.map((p, j) => (j === i ? { ...p, pick: { ...p.pick, comment } } : p)))}
        />
      ) : null}
    </FeedbackContext.Provider>
  );
}

/**
 * The button at the bottom right of every screen. While the app shows how to report it is pointed at: it stays above
 * that dialog's backdrop, ringed in bengara, with a word and a drawn arrow to it; pressing it opens the picker as ever.
 */
function FeedbackTrigger({ words, onClick, pointed }: { words: FeedbackWords; onClick: () => void; pointed: boolean }) {
  return (
    <>
      {pointed ? (
        <div data-feedback-ui className="nsbf nsbf-pointer" aria-hidden="true">
          <span className="nsbf-pointer-words">{words.pointer}</span>
          <svg viewBox="0 0 40 30" width={40} height={30} className="nsbf-pointer-arrow">
            <path d="M4 3c6 2 14 8 22 20" />
            <path d="M19 20l7 3 1-7" />
          </svg>
        </div>
      ) : null}
      <button type="button" data-feedback-ui onClick={onClick} className={`nsbf nsbf-label nsbf-trigger${pointed ? ' nsbf-trigger-pointed' : ''}`}>
        {words.trigger}
      </button>
    </>
  );
}

function FeedbackSheet({
  props,
  words,
  initial,
  hidden,
  onClose,
  onPickAgain,
  onTakeOut,
  onComment,
}: {
  props: FeedbackProviderProps;
  words: FeedbackWords;
  initial: OpenState;
  hidden: boolean;
  onClose: () => void;
  onPickAgain: () => void;
  onTakeOut: (i: number) => void;
  onComment: (i: number, comment: string) => void;
}) {
  const [body, setBody] = useState('');
  const [includeShot, setIncludeShot] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ report: FeedbackReport; filed: FeedbackSent | undefined } | null>(null);

  useEffect(() => {
    if (hidden) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, hidden]);

  // Each pick where it is on the picture, numbered as picked: null once it was out of the window when it was taken.
  const outlines = initial.shotWindow ? initial.picks.map((p) => outlineIn(p.pick, initial.shotWindow!)) : [];
  const outlined = includeShot && outlines.some(Boolean);
  // The marks drawn on the page, where they were on it at the picture's scroll.
  const marks = initial.shotWindow ? initial.marks.map((m) => markInWindow(m, initial.shotWindow!)) : [];

  const send = async () => {
    if (!canSend(body, sending)) return;
    setSending(true);
    setError(null);
    try {
      const screenshot = includeShot && initial.screenshot ? await burnIn(initial.screenshot, marks, outlines) : null;
      const report = reportFrom({
        body,
        about: initial.about,
        picks: initial.picks,
        screen: `${window.location.pathname}${window.location.hash}`,
        context: { userAgent: navigator.userAgent.slice(0, 300), viewport: `${window.innerWidth}x${window.innerHeight}`, build: props.build ?? 'dev' },
        where: props.where?.() ?? {},
        screenshot,
        annotated: includeShot && (marks.length > 0 || outlined),
        attachments: (await props.attachments?.()) ?? [],
      });
      const filed = await deliverReport(report, { send: props.send, endpoint: props.endpoint, headers: props.headers, onUnsent: props.onUnsent });
      setSent({ report, filed });
      props.onSent?.(report, filed);
    } catch (e) {
      setError(props.errorWords ? props.errorWords(e) : e instanceof Error ? e.message : String(e));
    } finally {
      setSending(false);
    }
  };

  // Writing it, with a picture of the screen (taken, or being taken): nearly the whole window, the picture large as it
  // was picked and drawn on, the words in a column beside it (under it on a phone) (the portal's design study 05, 5A).
  // Pointing is done on the page; the sheet is for words (Jason, 2026-12-19, A: "no, as drawn").
  const large = !sent && initial.screenshot !== null;
  const note = props.note && !sent ? <div className="nsbf-note">{props.note}</div> : null;

  const writing = (
    <WritingColumn
      words={words}
      picks={initial.picks}
      about={initial.about}
      body={body}
      onBody={setBody}
      onComment={onComment}
      onTakeOut={onTakeOut}
      onPickAgain={onPickAgain}
      marked={initial.marks.length > 0}
      hasPicture={Boolean(initial.screenshot)}
      includeShot={includeShot}
      onIncludeShot={setIncludeShot}
      sending={sending}
      error={error}
      onSend={send}
      large={large}
    />
  );

  if (large) {
    return (
      <div data-feedback-ui hidden={hidden} className="nsbf nsbf-veil nsbf-veil-large" onClick={onClose}>
        <div role="dialog" aria-modal="true" aria-label="Feedback" className="nsbf-large" onClick={(e) => e.stopPropagation()}>
          <div className="nsbf-large-picture">
            <div className="nsbf-picture-area">
              {initial.screenshot === undefined ? (
                <p className="nsbf-label nsbf-taking">Taking a picture of the screen</p>
              ) : includeShot && initial.screenshot ? (
                <Picture src={initial.screenshot} marks={marks} outlines={outlines} />
              ) : (
                <p className="nsbf-meta">The picture stays out of it.</p>
              )}
            </div>
          </div>
          <div className="nsbf-large-column">
            <div className="nsbf-head">
              <span className="nsbf-label">{words.heading}</span>
              <button type="button" className="nsbf-btn nsbf-btn-quiet" onClick={onClose}>
                Close
              </button>
            </div>
            {note}
            {writing}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div data-feedback-ui hidden={hidden} className="nsbf nsbf-veil nsbf-veil-small" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Feedback" className="nsbf-small" onClick={(e) => e.stopPropagation()}>
        <div className="nsbf-head">
          <span className="nsbf-label">{sent ? (sent.filed?.notFiled ? 'Not filed' : 'Sent') : words.heading}</span>
          <button type="button" className="nsbf-btn nsbf-btn-quiet" onClick={onClose}>
            Close
          </button>
        </div>
        {note}
        {sent ? (
          <div>
            <p className="nsbf-sent">{words.sent(sent.report, sent.filed)}</p>
            <div className="nsbf-sent-done">
              <button type="button" className="nsbf-btn nsbf-btn-primary" onClick={onClose}>
                Done
              </button>
            </div>
          </div>
        ) : (
          writing
        )}
      </div>
    </div>
  );
}

/**
 * The picture of the screen as it will be sent, as large as the window allows: the picks' numbered outlines, the marks
 * drawn on the page over them, each in 0..1 of the picture and drawn in its own proportions.
 */
function Picture({ src, marks, outlines }: { src: string; marks: Mark[]; outlines: (Box | null)[] }) {
  const [size, setSize] = useState({ w: 100, h: 100 });
  return (
    <div className="nsbf-shot">
      <img src={src} alt="The screen as you saw it, with what you picked and drew" draggable={false} onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth || 100, h: e.currentTarget.naturalHeight || 100 })} />
      <svg viewBox={`0 0 ${size.w} ${size.h}`} preserveAspectRatio="none" aria-hidden="true">
        {outlines.map((o, i) => (o ? <PickOutline key={`pick${i}`} o={o} n={i + 1} w={size.w} h={size.h} /> : null))}
        {marks.map((m, i) => (
          <path
            key={i}
            d={markLines(m, size.w, size.h)
              .map((line) => line.map(([x, y], j) => `${j ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' '))
              .join(' ')}
            fill="none"
            stroke={BENGARA}
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
    </div>
  );
}

/** A pick's numbered outline on the picture, in its own pixels (the same as burnIn burns in). */
function PickOutline({ o, n, w, h }: { o: Box; n: number; w: number; h: number }) {
  const r = dotRadius(w);
  return (
    <g>
      <rect x={o.x * w} y={o.y * h} width={o.w * w} height={o.h * h} fill="rgba(153,79,66,.08)" stroke={BENGARA} strokeWidth={2} vectorEffect="non-scaling-stroke" />
      <circle cx={o.x * w} cy={o.y * h} r={r} fill={BENGARA} />
      <text x={o.x * w} y={o.y * h} fill="#fff" fontSize={r * 1.15} fontFamily="'DM Mono', monospace" textAnchor="middle" dominantBaseline="central">
        {n}
      </text>
    </g>
  );
}
