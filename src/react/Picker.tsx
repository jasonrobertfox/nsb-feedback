import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BENGARA } from '../core/picture.ts';
import { markFrom, markInWindow, markLines, worthKeeping, type Mark, type Pt } from '../core/marks.ts';
import { pickName, readPick, windowNow, type PickAt } from '../core/pick.ts';
import type { FeedbackPick } from '../core/report.ts';
import { barWords, countWords, PAGE_TOOLS, type PageTool } from './tools.ts';

/**
 * Picking the parts of the page a report is about (the portal's design study 55): the page stays as it is under a bar
 * (at the top; at the foot on a phone, under the thumb), moving over it outlines each part with its name, and a click
 * or a tap picks it, numbered; clicking a picked part again lets it go. While picking, a click picks and never presses
 * what is under it. The bar's tools come first, Select pressed (Jason, 2026-12-18: "i want the drawing tools as part of
 * the initial menu, selection being the first thing"): Circle, Box, Arrow and Pen draw on the page itself, each mark kept
 * in the page's pixels so it stays on what it was drawn over as the page scrolls, and burnt into the picture taken at
 * Done. Everything drawn here is marked data-feedback-ui, so it is never in the picture of the screen.
 */

export interface Picked {
  pick: FeedbackPick;
  /** The element itself, while it is on the page: where its outline is drawn, and how a second click finds it. */
  el: Element | null;
}

const inUi = (t: EventTarget | null) => t instanceof Element && !!t.closest('[data-feedback-ui]');

/** The part of the page under a point, never the picker's own. */
function partAt(x: number, y: number): Element | null {
  return document.elementsFromPoint(x, y).find((el) => !el.closest('[data-feedback-ui]') && el !== document.documentElement) ?? null;
}

/** Whether this screen has no hover (a phone, a tablet): it taps, and its bar sits at the foot. */
function tapsOnly(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(hover: none)').matches;
}

/** The same part picked again: the same element, and where the app answers for the point, the same thing it named. */
const samePart = (a: Picked, el: Element, pick: FeedbackPick) => a.el === el && JSON.stringify(a.pick.detail ?? null) === JSON.stringify(pick.detail ?? null);

/**
 * Done, with a part picked or a mark drawn, opens the report; Skip opens it with none, as before picking was there;
 * Cancel (or Esc) leaves without one. Picking again from the report (`again`), Done goes back to it, picked or not, and
 * so does Esc. Undo takes back the last mark.
 */
export function FeedbackPicker({
  picks,
  marks,
  again,
  pickAt,
  onChange,
  onMarks,
  onDone,
  onCancel,
}: {
  picks: Picked[];
  /** The marks drawn on the page, in the page's own pixels. */
  marks: Mark[];
  again: boolean;
  pickAt?: PickAt;
  onChange: (picks: Picked[]) => void;
  onMarks: (marks: Mark[]) => void;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [tool, setTool] = useState<PageTool>('select');
  const [hover, setHover] = useState<{ el: Element; pick: FeedbackPick } | null>(null);
  // Outlines follow their parts as the page scrolls or the window changes size.
  const [, redraw] = useState(0);
  const taps = tapsOnly();

  useEffect(() => {
    const block = (e: Event) => {
      if (inUi(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
    };
    const click = (e: MouseEvent) => {
      if (inUi(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      const el = partAt(e.clientX, e.clientY);
      if (!el) return;
      const pick = readPick(el, { x: e.clientX, y: e.clientY }, pickAt);
      const at = picks.findIndex((p) => samePart(p, el, pick));
      onChange(at >= 0 ? picks.filter((_, i) => i !== at) : [...picks, { pick, el }]);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const el = inUi(e.target) ? null : partAt(e.clientX, e.clientY);
      setHover(el ? { el, pick: readPick(el, { x: e.clientX, y: e.clientY }, pickAt) } : null);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      onCancel();
    };
    const again = () => redraw((n) => n + 1);
    const pressing = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'dblclick', 'auxclick', 'contextmenu', 'submit'] as const;
    for (const t of pressing) document.addEventListener(t, block, true);
    document.addEventListener('click', click, true);
    document.addEventListener('pointermove', move, true);
    document.addEventListener('keydown', key, true);
    window.addEventListener('scroll', again, true);
    window.addEventListener('resize', again);
    return () => {
      for (const t of pressing) document.removeEventListener(t, block, true);
      document.removeEventListener('click', click, true);
      document.removeEventListener('pointermove', move, true);
      document.removeEventListener('keydown', key, true);
      window.removeEventListener('scroll', again, true);
      window.removeEventListener('resize', again);
    };
  }, [picks, pickAt, onChange, onCancel]);

  const hovered = tool === 'select' && hover && !picks.some((p) => samePart(p, hover.el, hover.pick)) ? hover : null;
  // A phone has no hover: the last part tapped is the one named.
  const last = picks.at(-1);
  const said = barWords(tool, taps);
  const count = countWords(picks.length, marks.length);
  const any = picks.length + marks.length;

  return (
    <div data-feedback-ui className="nsbf nsbf-picking">
      {picks.map((p, i) =>
        p.el?.isConnected ? <Outline key={i} el={p.el} pick={p.pick} n={i + 1} named={taps && p === last && tool === 'select'} /> : null,
      )}
      {hovered ? <Outline el={hovered.el} pick={hovered.pick} named /> : null}
      {tool === 'select' ? null : <DrawLayer tool={tool} onAdd={(m) => onMarks([...marks, m])} />}
      {marks.length ? <PageMarks marks={marks} /> : null}
      <div role="toolbar" aria-label="Point at what it is about" className="nsbf-pickbar">
        <div className="nsbf-pickbar-tools">
          <div role="group" aria-label="Tools" className="nsbf-pickbar-group">
            {PAGE_TOOLS.map((t) => (
              <button key={t.tool} type="button" aria-pressed={tool === t.tool} onClick={() => setTool(t.tool)} className="nsbf-tool">
                {TOOL_ICONS[t.tool]}
                {t.words}
              </button>
            ))}
          </div>
          <button type="button" disabled={!marks.length} onClick={() => onMarks(marks.slice(0, -1))} className="nsbf-tool nsbf-tool-undo">
            {UNDO_ICON}
            Undo
          </button>
        </div>
        <p className="nsbf-pickbar-words">
          {said.words}
          {said.hint ? <span className="nsbf-pickbar-hint"> {said.hint}</span> : null}
        </p>
        <div className="nsbf-pickbar-actions">
          {count ? <span className="nsbf-label nsbf-pickbar-count">{count}</span> : null}
          <button type="button" disabled={!again && !any} onClick={onDone} className="nsbf-btn nsbf-btn-primary">
            Done{any ? <span className="nsbf-pickbar-done-count"> · {any}</span> : null}
          </button>
          {again ? null : (
            <>
              <button type="button" onClick={onDone} className="nsbf-btn nsbf-btn-quiet">
                Skip
              </button>
              <button type="button" onClick={onCancel} className="nsbf-btn nsbf-btn-quiet">
                Cancel
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

const icon = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="nsbf-tool-icon">
    {d}
  </svg>
);

const TOOL_ICONS: Record<PageTool, ReactNode> = {
  select: icon(<path d="M5 3l14 7-6 2-2 6z" />),
  circle: icon(<ellipse cx="12" cy="12" rx="9" ry="7" />),
  box: icon(<rect x="4" y="6" width="16" height="12" rx="1" />),
  arrow: icon(<path d="M5 19L19 5M10 5h9v9" />),
  pen: icon(<path d="M4 17c3-6 6 2 9-3s4-6 7-7" />),
};

const UNDO_ICON = icon(<path d="M9 5L4 10l5 5M4 10h10a6 6 0 010 12h-3" />);

/** Where a pointer is on the page, in the page's own pixels. */
const onPage = (e: { clientX: number; clientY: number }): Pt => ({ x: e.clientX + window.scrollX, y: e.clientY + window.scrollY });

/** The path a mark is drawn with in the window as it is now. */
function markPath(m: Mark): string {
  const now = windowNow();
  return markLines(markInWindow(m, now), now.w, now.h)
    .map((line) => line.map(([x, y], j) => `${j ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' '))
    .join(' ');
}

/** The marks on the page, where they were drawn on it, as the page scrolls. */
function PageMarks({ marks, draft }: { marks: Mark[]; draft?: Mark | null }) {
  const all = draft ? [...marks, draft] : marks;
  return (
    <svg className="nsbf-page-marks" aria-hidden="true">
      {all.map((m, i) => (
        <path key={i} d={markPath(m)} fill="none" stroke={BENGARA} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
}

/**
 * Over the page while a mark's tool is on: a drag draws a circle, a box or an arrow, the pen follows the pointer. A
 * stray click draws nothing.
 */
function DrawLayer({ tool, onAdd }: { tool: Exclude<PageTool, 'select'>; onAdd: (m: Mark) => void }) {
  const start = useRef<Pt | null>(null);
  const [draft, setDraft] = useState<Mark | null>(null);
  return (
    <div
      className="nsbf-draw-layer"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        const p = onPage(e);
        start.current = p;
        setDraft(tool === 'pen' ? { kind: 'pen', points: [[p.x, p.y]] } : null);
      }}
      onPointerMove={(e) => {
        if (!start.current) return;
        const p = onPage(e);
        if (tool === 'pen') {
          setDraft((d) => {
            if (d?.kind !== 'pen') return d;
            const [lx, ly] = d.points[d.points.length - 1]!;
            return Math.hypot(p.x - lx, p.y - ly) > 2 ? { kind: 'pen', points: [...d.points, [p.x, p.y]] } : d;
          });
        } else {
          setDraft(markFrom(tool, start.current, p));
        }
      }}
      onPointerUp={(e) => {
        if (!start.current) return;
        const m = tool === 'pen' ? draft : markFrom(tool, start.current, onPage(e));
        start.current = null;
        setDraft(null);
        if (m && worthKeeping(markInWindow(m, windowNow()))) onAdd(m);
      }}
      onPointerCancel={() => {
        start.current = null;
        setDraft(null);
      }}
    >
      {draft ? <PageMarks marks={[]} draft={draft} /> : null}
    </div>
  );
}

/**
 * A part's outline where it is now: dashed while hovered, solid and numbered once picked, its name under it when named.
 * Where the app answered for the point (a part of a 3D scene), the box it gave is where it was at the click.
 */
function Outline({ el, pick, n, named }: { el: Element; pick: FeedbackPick; n?: number; named: boolean }) {
  const r = pick.detail ? null : el.getBoundingClientRect();
  const box = r
    ? { left: r.left, top: r.top, width: r.width, height: r.height }
    : { left: pick.box.x + pick.window.scrollX - window.scrollX, top: pick.box.y + pick.window.scrollY - window.scrollY, width: pick.box.w, height: pick.box.h };
  const picked = n !== undefined;
  return (
    <div className={picked ? 'nsbf-outline nsbf-outline-picked' : 'nsbf-outline'} style={box}>
      {picked ? <span className="nsbf-num nsbf-dot nsbf-outline-dot">{n}</span> : null}
      {named ? (
        <span className="nsbf-outline-name">
          {pickName(pick)}
          <span className="nsbf-num nsbf-outline-what">{[pick.what, pick.drawnBy[0]].filter(Boolean).join(' · ')}</span>
        </span>
      ) : null}
    </div>
  );
}
