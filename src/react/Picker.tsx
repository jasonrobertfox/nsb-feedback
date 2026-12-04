import { useEffect, useState } from 'react';
import { pickName, readPick, type PickAt } from '../core/pick.ts';
import type { FeedbackPick } from '../core/report.ts';

/**
 * Picking the parts of the page a report is about (the portal's design study 55): the page stays as it is under a bar
 * (at the top; at the foot on a phone, under the thumb), moving over it outlines each part with its name, and a click
 * or a tap picks it, numbered; clicking a picked part again lets it go. While picking, a click picks and never presses
 * what is under it. Everything drawn here is marked data-feedback-ui, so it is never in the picture of the screen.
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
  return typeof window.matchMedia === 'function' && window.matchMedia('(hover: none)').matches;
}

/** The same part picked again: the same element, and where the app answers for the point, the same thing it named. */
const samePart = (a: Picked, el: Element, pick: FeedbackPick) => a.el === el && JSON.stringify(a.pick.detail ?? null) === JSON.stringify(pick.detail ?? null);

/**
 * Done, with a part picked, opens the report; Skip opens it with none, as before picking was there; Cancel (or Esc)
 * leaves without one. Picking again from the report (`again`), Done goes back to it, picked or not, and so does Esc.
 */
export function FeedbackPicker({
  picks,
  again,
  pickAt,
  onChange,
  onDone,
  onCancel,
}: {
  picks: Picked[];
  again: boolean;
  pickAt?: PickAt;
  onChange: (picks: Picked[]) => void;
  onDone: () => void;
  onCancel: () => void;
}) {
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

  const hovered = hover && !picks.some((p) => samePart(p, hover.el, hover.pick)) ? hover : null;
  // A phone has no hover: the last part tapped is the one named.
  const last = picks.at(-1);

  return (
    <div data-feedback-ui className="nsbf nsbf-picking">
      {picks.map((p, i) =>
        p.el?.isConnected ? <Outline key={i} el={p.el} pick={p.pick} n={i + 1} named={taps && p === last} /> : null,
      )}
      {hovered ? <Outline el={hovered.el} pick={hovered.pick} named /> : null}
      <div role="toolbar" aria-label="Pick the part of the page" className="nsbf-pickbar">
        <p className="nsbf-pickbar-words">
          {taps ? 'Tap' : 'Click'} the part of the page this is about.{' '}
          <span className="nsbf-pickbar-hint">Pick as many as you like; {taps ? 'tap' : 'click'} one again to let it go.</span>
        </p>
        <div className="nsbf-pickbar-actions">
          {picks.length ? (
            <span className="nsbf-label nsbf-pickbar-count">
              <span className="nsbf-num">{picks.length}</span> picked
            </span>
          ) : null}
          <button type="button" disabled={!again && !picks.length} onClick={onDone} className="nsbf-btn nsbf-btn-primary">
            Done{picks.length ? <span className="nsbf-pickbar-done-count"> · {picks.length}</span> : null}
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
