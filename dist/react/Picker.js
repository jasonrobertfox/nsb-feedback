import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { pickName, readPick } from "../core/pick.js";
const inUi = (t) => t instanceof Element && !!t.closest('[data-feedback-ui]');
/** The part of the page under a point, never the picker's own. */
function partAt(x, y) {
    return document.elementsFromPoint(x, y).find((el) => !el.closest('[data-feedback-ui]') && el !== document.documentElement) ?? null;
}
/** Whether this screen has no hover (a phone, a tablet): it taps, and its bar sits at the foot. */
function tapsOnly() {
    return typeof window.matchMedia === 'function' && window.matchMedia('(hover: none)').matches;
}
/** The same part picked again: the same element, and where the app answers for the point, the same thing it named. */
const samePart = (a, el, pick) => a.el === el && JSON.stringify(a.pick.detail ?? null) === JSON.stringify(pick.detail ?? null);
/**
 * Done, with a part picked, opens the report; Skip opens it with none, as before picking was there; Cancel (or Esc)
 * leaves without one. Picking again from the report (`again`), Done goes back to it, picked or not, and so does Esc.
 */
export function FeedbackPicker({ picks, again, pickAt, onChange, onDone, onCancel, }) {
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
    const hovered = hover && !picks.some((p) => samePart(p, hover.el, hover.pick)) ? hover : null;
    // A phone has no hover: the last part tapped is the one named.
    const last = picks.at(-1);
    return (_jsxs("div", { "data-feedback-ui": true, className: "nsbf nsbf-picking", children: [picks.map((p, i) => p.el?.isConnected ? _jsx(Outline, { el: p.el, pick: p.pick, n: i + 1, named: taps && p === last }, i) : null), hovered ? _jsx(Outline, { el: hovered.el, pick: hovered.pick, named: true }) : null, _jsxs("div", { role: "toolbar", "aria-label": "Pick the part of the page", className: "nsbf-pickbar", children: [_jsxs("p", { className: "nsbf-pickbar-words", children: [taps ? 'Tap' : 'Click', " the part of the page this is about.", ' ', _jsxs("span", { className: "nsbf-pickbar-hint", children: ["Pick as many as you like; ", taps ? 'tap' : 'click', " one again to let it go."] })] }), _jsxs("div", { className: "nsbf-pickbar-actions", children: [picks.length ? (_jsxs("span", { className: "nsbf-label nsbf-pickbar-count", children: [_jsx("span", { className: "nsbf-num", children: picks.length }), " picked"] })) : null, _jsxs("button", { type: "button", disabled: !again && !picks.length, onClick: onDone, className: "nsbf-btn nsbf-btn-primary", children: ["Done", picks.length ? _jsxs("span", { className: "nsbf-pickbar-done-count", children: [" \u00B7 ", picks.length] }) : null] }), again ? null : (_jsxs(_Fragment, { children: [_jsx("button", { type: "button", onClick: onDone, className: "nsbf-btn nsbf-btn-quiet", children: "Skip" }), _jsx("button", { type: "button", onClick: onCancel, className: "nsbf-btn nsbf-btn-quiet", children: "Cancel" })] }))] })] })] }));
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
