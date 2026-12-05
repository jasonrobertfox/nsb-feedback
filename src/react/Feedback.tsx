import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { captureScreen } from '../core/capture.ts';
import { markFrom, markLines, worthKeeping, type Mark, type MarkTool, type Pt } from '../core/marks.ts';
import { outlineIn, pickName, windowNow, type PickAt, type WindowNow } from '../core/pick.ts';
import { BENGARA, burnIn, dotRadius, type Box } from '../core/picture.ts';
import type { FeedbackAbout, FeedbackAttachment, FeedbackReport, FeedbackSent, IssueType } from '../core/report.ts';
import { deliverReport } from '../core/send.ts';
import { FeedbackContext } from './context.ts';
import { FeedbackPicker, type Picked } from './Picker.tsx';
import { DEFAULT_WORDS, type FeedbackWords } from './words.ts';

/**
 * One capture tool on every screen of an app (the portal's spec §10, made app-neutral 2026-12-04: Jason, "ensure the
 * architecture for this feadback engine can be mostly selfcontained and application independant so that all of my
 * software projects can use it"). Pressing the button first lets the reporter pick the parts of the page the report
 * is about, on the page itself, or Skip; then the sheet: what was picked, each with a comment of its own, a picture of
 * the window with each pick outlined and numbered, Circle, Box, Arrow and Pen for anything more, and their words. A
 * report is filed as a GitHub issue through the app's endpoint (`handleFeedback` on its server; Jason, 2026-12-05:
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
  /** Opened already on a bug or a feature request, else asked. */
  issueType: IssueType | null;
  /** Picking the parts of the page it is about: the sheet waits, hidden, until Done or Skip. */
  picking: boolean;
  /** Picking again from the sheet (Pick another): Done goes back to it, picked or not, and nothing leaves the report. */
  again: boolean;
  picks: Picked[];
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
    (o: { issueType?: IssueType; about?: FeedbackAbout | null } = {}) => {
      showHow(false);
      setState({ about: o.about === undefined ? about : o.about, issueType: o.issueType ?? null, picking: true, again: false, picks: [], screenshot: undefined, shotWindow: null });
    },
    [about],
  );
  const setPicks = useCallback((picks: Picked[]) => setState((s) => (s ? { ...s, picks } : s)), []);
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
        <FeedbackPicker picks={state.picks} again={state.again} pickAt={pickAt} onChange={setPicks} onDone={donePicking} onCancel={state.again ? donePicking : close} />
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

const TOOLS: { tool: MarkTool; words: string }[] = [
  { tool: 'circle', words: 'Circle' },
  { tool: 'box', words: 'Box' },
  { tool: 'arrow', words: 'Arrow' },
  { tool: 'pen', words: 'Pen' },
];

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
  const [issueType, setIssueType] = useState<IssueType | null>(initial.issueType);
  const [body, setBody] = useState('');
  const [includeShot, setIncludeShot] = useState(true);
  const [tool, setTool] = useState<MarkTool>('circle');
  const [marks, setMarks] = useState<Mark[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ report: FeedbackReport; filed: FeedbackSent | undefined } | null>(null);

  const heading = !issueType ? 'What is it?' : issueType === 'feature' ? words.feature : words.bug;

  useEffect(() => {
    if (hidden) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, hidden]);

  // Each pick where it is on the picture, numbered as picked: null once it was out of the window when it was taken.
  const outlines = initial.shotWindow ? initial.picks.map((p) => outlineIn(p.pick, initial.shotWindow!)) : [];
  const outlined = includeShot && outlines.some(Boolean);

  const send = async () => {
    if (!issueType || !body.trim()) return;
    setSending(true);
    setError(null);
    try {
      const screenshot = includeShot && initial.screenshot ? await burnIn(initial.screenshot, marks, outlines) : null;
      const report: FeedbackReport = {
        issueType,
        body: body.trim(),
        about: initial.about,
        screen: `${window.location.pathname}${window.location.hash}`,
        context: { userAgent: navigator.userAgent.slice(0, 300), viewport: `${window.innerWidth}x${window.innerHeight}`, build: props.build ?? 'dev' },
        where: props.where?.() ?? {},
        // A comment left blank goes as none.
        picks: initial.picks.map(({ pick: { comment, ...p } }) => (comment?.trim() ? { ...p, comment: comment.trim() } : p)),
        screenshot,
        annotated: includeShot && (marks.length > 0 || outlined),
        attachments: (await props.attachments?.()) ?? [],
      };
      const filed = await deliverReport(report, { send: props.send, endpoint: props.endpoint, headers: props.headers, onUnsent: props.onUnsent });
      setSent({ report, filed });
      props.onSent?.(report, filed);
    } catch (e) {
      setError(props.errorWords ? props.errorWords(e) : e instanceof Error ? e.message : String(e));
    } finally {
      setSending(false);
    }
  };

  // Writing it, with a picture of the screen (taken, or being taken): nearly the whole window, the picture large and
  // the tools along its top, the words in a column beside it (under it on a phone) (the portal's design study 05, 5A).
  const large = Boolean(issueType) && !sent && initial.screenshot !== null;
  const note = props.note && !sent ? <div className="nsbf-note">{props.note}</div> : null;

  const writing = (
    <div>
      <PickedList picks={initial.picks} onTakeOut={onTakeOut} onComment={onComment} onPickAgain={onPickAgain} />
      {initial.about ? (
        <p className="nsbf-about">
          About <span className="nsbf-about-label">{initial.about.label}</span>
        </p>
      ) : null}
      <textarea
        autoFocus
        rows={large ? 8 : 4}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder={issueType === 'feature' ? 'What should it do, and why? The first line becomes the title.' : 'What happened, and what did you expect?'}
        className="nsbf-words"
      />
      {initial.screenshot ? (
        <label className="nsbf-label nsbf-include">
          <input type="checkbox" checked={includeShot} onChange={(e) => setIncludeShot(e.target.checked)} />
          Include the picture of the screen
        </label>
      ) : null}
      {error ? (
        <p role="alert" className="nsbf-error">
          {error}
        </p>
      ) : null}
      <div className="nsbf-actions">
        <button type="button" className="nsbf-btn nsbf-btn-primary" onClick={send} disabled={sending || !body.trim()}>
          {sending ? 'Working…' : 'Send'}
        </button>
        <button type="button" className="nsbf-btn nsbf-btn-quiet" onClick={() => setIssueType(null)}>
          Back
        </button>
      </div>
    </div>
  );

  if (large) {
    return (
      <div data-feedback-ui hidden={hidden} className="nsbf nsbf-veil nsbf-veil-large" onClick={onClose}>
        <div role="dialog" aria-modal="true" aria-label="Feedback" className="nsbf-large" onClick={(e) => e.stopPropagation()}>
          <div className="nsbf-large-picture">
            <div className="nsbf-tools" role="toolbar" aria-label="Mark the picture">
              {TOOLS.map((t) => (
                <button key={t.tool} type="button" aria-pressed={tool === t.tool} disabled={!includeShot || !initial.screenshot} onClick={() => setTool(t.tool)} className="nsbf-tool">
                  {t.words}
                </button>
              ))}
              <button type="button" disabled={!marks.length} onClick={() => setMarks((ms) => ms.slice(0, -1))} className="nsbf-tool">
                Undo
              </button>
            </div>
            <div className="nsbf-picture-area">
              {initial.screenshot === undefined ? (
                <p className="nsbf-label nsbf-taking">Taking a picture of the screen</p>
              ) : includeShot && initial.screenshot ? (
                <Annotator src={initial.screenshot} marks={marks} outlines={outlines} tool={tool} onAdd={(m) => setMarks((ms) => [...ms, m])} />
              ) : (
                <p className="nsbf-meta">The picture stays out of it.</p>
              )}
            </div>
          </div>
          <div className="nsbf-large-column">
            <div className="nsbf-head">
              <span className="nsbf-label">{heading}</span>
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
          <span className="nsbf-label">{sent ? (sent.filed?.notFiled ? 'Not filed' : 'Sent') : heading}</span>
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
        ) : !issueType ? (
          <div className="nsbf-choices">
            <button type="button" onClick={() => setIssueType('bug')} className="nsbf-choice">
              <span className="nsbf-choice-words">{words.bug}</span>
              <span className="nsbf-choice-hint">{words.bugHint}</span>
            </button>
            <button type="button" onClick={() => setIssueType('feature')} className="nsbf-choice">
              <span className="nsbf-choice-words">{words.feature}</span>
              <span className="nsbf-choice-hint">{words.featureHint}</span>
            </button>
          </div>
        ) : (
          writing
        )}
      </div>
    </div>
  );
}

/**
 * The picture of the screen, as large as the window allows, drawn on with the tool chosen: a drag makes a circle, a
 * box or an arrow; the pen follows the pointer. Marks are kept in 0..1 of the picture and drawn in its own proportions,
 * so they land where they were drawn at any size. The picks' numbered outlines lie under them.
 */
function Annotator({ src, marks, outlines, tool, onAdd }: { src: string; marks: Mark[]; outlines: (Box | null)[]; tool: MarkTool; onAdd: (m: Mark) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const start = useRef<Pt | null>(null);
  const [draft, setDraft] = useState<Mark | null>(null);
  const [size, setSize] = useState({ w: 100, h: 100 });
  const point = (e: React.PointerEvent): Pt => {
    const r = box.current!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  };
  const all = draft ? [...marks, draft] : marks;
  return (
    <div
      ref={box}
      className="nsbf-annotator"
      onPointerDown={(e) => {
        (e.target as Element).setPointerCapture?.(e.pointerId);
        const p = point(e);
        start.current = p;
        setDraft(tool === 'pen' ? { kind: 'pen', points: [[p.x, p.y]] } : null);
      }}
      onPointerMove={(e) => {
        if (!start.current) return;
        const p = point(e);
        if (tool === 'pen') {
          setDraft((d) => {
            if (d?.kind !== 'pen') return d;
            const [lx, ly] = d.points[d.points.length - 1]!;
            return Math.hypot(p.x - lx, p.y - ly) > 0.002 ? { kind: 'pen', points: [...d.points, [p.x, p.y]] } : d;
          });
        } else {
          setDraft(markFrom(tool, start.current, p));
        }
      }}
      onPointerUp={(e) => {
        if (!start.current) return;
        const m = tool === 'pen' ? draft : markFrom(tool, start.current, point(e));
        start.current = null;
        setDraft(null);
        if (m && worthKeeping(m)) onAdd(m);
      }}
    >
      <img src={src} alt="The screen as you saw it" draggable={false} onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth || 100, h: e.currentTarget.naturalHeight || 100 })} />
      <svg viewBox={`0 0 ${size.w} ${size.h}`} preserveAspectRatio="none" aria-hidden="true">
        {outlines.map((o, i) => (o ? <PickOutline key={`pick${i}`} o={o} n={i + 1} w={size.w} h={size.h} /> : null))}
        {all.map((m, i) => (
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

/**
 * What was picked, numbered as on the picture, each with a comment of its own (Jason, 2026-12-04: "i should be able to
 * add commentary to the eliments i picked"), each taken out by itself; Pick another goes back to the page.
 */
function PickedList({
  picks,
  onTakeOut,
  onComment,
  onPickAgain,
}: {
  picks: Picked[];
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
                  placeholder="What about this one?"
                  className="nsbf-picked-comment"
                />
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <button type="button" className="nsbf-link nsbf-pick-again" onClick={onPickAgain}>
        {picks.length ? 'Pick another' : 'Pick on the page'}
      </button>
    </div>
  );
}
