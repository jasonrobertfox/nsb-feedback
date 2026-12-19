import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useRef, useState } from 'react';
import { BENGARA } from "../core/picture.js";
import { markFrom, markInWindow, markLines, worthKeeping } from "../core/marks.js";
import { pickName, readPick, windowNow } from "../core/pick.js";
import { barWords, countWords, PAGE_TOOLS } from "./tools.js";
const inUi = (t) => t instanceof Element && !!t.closest('[data-feedback-ui]');
/** The part of the page under a point, never the picker's own. */
function partAt(x, y) {
    return document.elementsFromPoint(x, y).find((el) => !el.closest('[data-feedback-ui]') && el !== document.documentElement) ?? null;
}
/** Whether this screen has no hover (a phone, a tablet): it taps, and its bar sits at the foot. */
function tapsOnly() {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(hover: none)').matches;
}
/** The same part picked again: the same element, and where the app answers for the point, the same thing it named. */
const samePart = (a, el, pick) => a.el === el && JSON.stringify(a.pick.detail ?? null) === JSON.stringify(pick.detail ?? null);
/**
 * Done, with a part picked or a mark drawn, opens the report; Skip opens it with none, as before picking was there;
 * Cancel (or Esc) leaves without one. Picking again from the report (`again`), Done goes back to it, picked or not, and
 * so does Esc. Undo takes back the last mark.
 */
export function FeedbackPicker({ picks, marks, again, pickAt, onChange, onMarks, onDone, onCancel, }) {
    const [tool, setTool] = useState('select');
    const [hover, setHover] = useState(null);
    // Outlines follow their parts as the page scrolls or the window changes size.
    const [, redraw] = useState(0);
    const taps = tapsOnly();
    useEffect(() => {
        const block = (e) => {
            if (inUi(e.target))
                return;
            e.preventDefault();
            e.stopPropagation();
        };
        const click = (e) => {
            if (inUi(e.target))
                return;
            e.preventDefault();
            e.stopPropagation();
            const el = partAt(e.clientX, e.clientY);
            if (!el)
                return;
            const pick = readPick(el, { x: e.clientX, y: e.clientY }, pickAt);
            const at = picks.findIndex((p) => samePart(p, el, pick));
            onChange(at >= 0 ? picks.filter((_, i) => i !== at) : [...picks, { pick, el }]);
        };
        const move = (e) => {
            if (e.pointerType !== 'mouse')
                return;
            const el = inUi(e.target) ? null : partAt(e.clientX, e.clientY);
            setHover(el ? { el, pick: readPick(el, { x: e.clientX, y: e.clientY }, pickAt) } : null);
        };
        const key = (e) => {
            if (e.key !== 'Escape')
                return;
            e.preventDefault();
            e.stopPropagation();
            onCancel();
        };
        const again = () => redraw((n) => n + 1);
        const pressing = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'dblclick', 'auxclick', 'contextmenu', 'submit'];
        for (const t of pressing)
            document.addEventListener(t, block, true);
        document.addEventListener('click', click, true);
        document.addEventListener('pointermove', move, true);
        document.addEventListener('keydown', key, true);
        window.addEventListener('scroll', again, true);
        window.addEventListener('resize', again);
        return () => {
            for (const t of pressing)
                document.removeEventListener(t, block, true);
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
    return (_jsxs("div", { "data-feedback-ui": true, className: "nsbf nsbf-picking", children: [picks.map((p, i) => p.el?.isConnected ? _jsx(Outline, { el: p.el, pick: p.pick, n: i + 1, named: taps && p === last && tool === 'select' }, i) : null), hovered ? _jsx(Outline, { el: hovered.el, pick: hovered.pick, named: true }) : null, tool === 'select' ? null : _jsx(DrawLayer, { tool: tool, onAdd: (m) => onMarks([...marks, m]) }), marks.length ? _jsx(PageMarks, { marks: marks }) : null, _jsxs("div", { role: "toolbar", "aria-label": "Point at what it is about", className: "nsbf-pickbar", children: [_jsxs("div", { className: "nsbf-pickbar-tools", children: [_jsx("div", { role: "group", "aria-label": "Tools", className: "nsbf-pickbar-group", children: PAGE_TOOLS.map((t) => (_jsxs("button", { type: "button", "aria-pressed": tool === t.tool, onClick: () => setTool(t.tool), className: "nsbf-tool", children: [TOOL_ICONS[t.tool], t.words] }, t.tool))) }), _jsxs("button", { type: "button", disabled: !marks.length, onClick: () => onMarks(marks.slice(0, -1)), className: "nsbf-tool nsbf-tool-undo", children: [UNDO_ICON, "Undo"] })] }), _jsxs("p", { className: "nsbf-pickbar-words", children: [said.words, said.hint ? _jsxs("span", { className: "nsbf-pickbar-hint", children: [" ", said.hint] }) : null] }), _jsxs("div", { className: "nsbf-pickbar-actions", children: [count ? _jsx("span", { className: "nsbf-label nsbf-pickbar-count", children: count }) : null, _jsxs("button", { type: "button", disabled: !again && !any, onClick: onDone, className: "nsbf-btn nsbf-btn-primary", children: ["Done", any ? _jsxs("span", { className: "nsbf-pickbar-done-count", children: [" \u00B7 ", any] }) : null] }), again ? null : (_jsxs(_Fragment, { children: [_jsx("button", { type: "button", onClick: onDone, className: "nsbf-btn nsbf-btn-quiet", children: "Skip" }), _jsx("button", { type: "button", onClick: onCancel, className: "nsbf-btn nsbf-btn-quiet", children: "Cancel" })] }))] })] })] }));
}
const icon = (d) => (_jsx("svg", { viewBox: "0 0 24 24", "aria-hidden": "true", className: "nsbf-tool-icon", children: d }));
const TOOL_ICONS = {
    select: icon(_jsx("path", { d: "M5 3l14 7-6 2-2 6z" })),
    circle: icon(_jsx("ellipse", { cx: "12", cy: "12", rx: "9", ry: "7" })),
    box: icon(_jsx("rect", { x: "4", y: "6", width: "16", height: "12", rx: "1" })),
    arrow: icon(_jsx("path", { d: "M5 19L19 5M10 5h9v9" })),
    pen: icon(_jsx("path", { d: "M4 17c3-6 6 2 9-3s4-6 7-7" })),
};
const UNDO_ICON = icon(_jsx("path", { d: "M9 5L4 10l5 5M4 10h10a6 6 0 010 12h-3" }));
/** Where a pointer is on the page, in the page's own pixels. */
const onPage = (e) => ({ x: e.clientX + window.scrollX, y: e.clientY + window.scrollY });
/** The path a mark is drawn with in the window as it is now. */
function markPath(m) {
    const now = windowNow();
    return markLines(markInWindow(m, now), now.w, now.h)
        .map((line) => line.map(([x, y], j) => `${j ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' '))
        .join(' ');
}
/** The marks on the page, where they were drawn on it, as the page scrolls. */
function PageMarks({ marks, draft }) {
    const all = draft ? [...marks, draft] : marks;
    return (_jsx("svg", { className: "nsbf-page-marks", "aria-hidden": "true", children: all.map((m, i) => (_jsx("path", { d: markPath(m), fill: "none", stroke: BENGARA, strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round" }, i))) }));
}
/**
 * Over the page while a mark's tool is on: a drag draws a circle, a box or an arrow, the pen follows the pointer. A
 * stray click draws nothing.
 */
function DrawLayer({ tool, onAdd }) {
    const start = useRef(null);
    const [draft, setDraft] = useState(null);
    return (_jsx("div", { className: "nsbf-draw-layer", onPointerDown: (e) => {
            e.currentTarget.setPointerCapture?.(e.pointerId);
            const p = onPage(e);
            start.current = p;
            setDraft(tool === 'pen' ? { kind: 'pen', points: [[p.x, p.y]] } : null);
        }, onPointerMove: (e) => {
            if (!start.current)
                return;
            const p = onPage(e);
            if (tool === 'pen') {
                setDraft((d) => {
                    if (d?.kind !== 'pen')
                        return d;
                    const [lx, ly] = d.points[d.points.length - 1];
                    return Math.hypot(p.x - lx, p.y - ly) > 2 ? { kind: 'pen', points: [...d.points, [p.x, p.y]] } : d;
                });
            }
            else {
                setDraft(markFrom(tool, start.current, p));
            }
        }, onPointerUp: (e) => {
            if (!start.current)
                return;
            const m = tool === 'pen' ? draft : markFrom(tool, start.current, onPage(e));
            start.current = null;
            setDraft(null);
            if (m && worthKeeping(markInWindow(m, windowNow())))
                onAdd(m);
        }, onPointerCancel: () => {
            start.current = null;
            setDraft(null);
        }, children: draft ? _jsx(PageMarks, { marks: [], draft: draft }) : null }));
}
/**
 * A part's outline where it is now: dashed while hovered, solid and numbered once picked, its name under it when named.
 * Where the app answered for the point (a part of a 3D scene), the box it gave is where it was at the click.
 */
function Outline({ el, pick, n, named }) {
    const r = pick.detail ? null : el.getBoundingClientRect();
    const box = r
        ? { left: r.left, top: r.top, width: r.width, height: r.height }
        : { left: pick.box.x + pick.window.scrollX - window.scrollX, top: pick.box.y + pick.window.scrollY - window.scrollY, width: pick.box.w, height: pick.box.h };
    const picked = n !== undefined;
    return (_jsxs("div", { className: picked ? 'nsbf-outline nsbf-outline-picked' : 'nsbf-outline', style: box, children: [picked ? _jsx("span", { className: "nsbf-num nsbf-dot nsbf-outline-dot", children: n }) : null, named ? (_jsxs("span", { className: "nsbf-outline-name", children: [pickName(pick), _jsx("span", { className: "nsbf-num nsbf-outline-what", children: [pick.what, pick.drawnBy[0]].filter(Boolean).join(' · ') })] })) : null] }));
}
