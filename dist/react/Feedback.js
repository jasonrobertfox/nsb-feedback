import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { captureScreen } from "../core/capture.js";
import { markFrom, markLines, worthKeeping } from "../core/marks.js";
import { outlineIn, windowNow } from "../core/pick.js";
import { BENGARA, burnIn, dotRadius } from "../core/picture.js";
import { deliverReport } from "../core/send.js";
import { FeedbackContext } from "./context.js";
import { FeedbackPicker } from "./Picker.js";
import { DEFAULT_WORDS } from "./words.js";
import { canSend, reportFrom, WritingColumn } from "./Writing.js";
export function FeedbackProvider(props) {
    const { children, show = true, pickAt } = props;
    const words = useMemo(() => ({ ...DEFAULT_WORDS, ...props.words }), [props.words]);
    const [about, setAbout] = useState(null);
    const [state, setState] = useState(null);
    const [how, showHow] = useState(false);
    // Picking first, on the page as it is; then the sheet opens and the picture of the screen is taken behind it (the
    // picker and the sheet mark themselves data-feedback-ui, so neither appears in the picture).
    const open = useCallback((o = {}) => {
        showHow(false);
        setState({ about: o.about === undefined ? about : o.about, picking: true, again: false, picks: [], screenshot: undefined, shotWindow: null });
    }, [about]);
    const setPicks = useCallback((picks) => setState((s) => (s ? { ...s, picks } : s)), []);
    const close = useCallback(() => setState(null), []);
    // Done or Skip: the sheet, and the picture of the window as it is now, the picks outlined where they are on it.
    const donePicking = useCallback(() => {
        setState((s) => (s ? { ...s, picking: false, screenshot: undefined } : s));
        const shotWindow = windowNow();
        void captureScreen().then((screenshot) => setState((s) => (s && !s.picking ? { ...s, screenshot, shotWindow } : s)));
    }, []);
    const pickAgain = useCallback(() => setState((s) => (s ? { ...s, picking: true, again: true } : s)), []);
    const value = useMemo(() => ({ about, setAbout, open, how, showHow }), [about, open, how]);
    return (_jsxs(FeedbackContext.Provider, { value: value, children: [children, show && !state?.picking ? _jsx(FeedbackTrigger, { words: words, onClick: () => open(), pointed: how }) : null, state?.picking ? (_jsx(FeedbackPicker, { picks: state.picks, again: state.again, pickAt: pickAt, onChange: setPicks, onDone: donePicking, onCancel: state.again ? donePicking : close })) : null, state ? (_jsx(FeedbackSheet, { props: props, words: words, initial: state, hidden: state.picking, onClose: close, onPickAgain: pickAgain, onTakeOut: (i) => setPicks(state.picks.filter((_, j) => j !== i)), onComment: (i, comment) => setPicks(state.picks.map((p, j) => (j === i ? { ...p, pick: { ...p.pick, comment } } : p))) })) : null] }));
}
/**
 * The button at the bottom right of every screen. While the app shows how to report it is pointed at: it stays above
 * that dialog's backdrop, ringed in bengara, with a word and a drawn arrow to it; pressing it opens the picker as ever.
 */
function FeedbackTrigger({ words, onClick, pointed }) {
    return (_jsxs(_Fragment, { children: [pointed ? (_jsxs("div", { "data-feedback-ui": true, className: "nsbf nsbf-pointer", "aria-hidden": "true", children: [_jsx("span", { className: "nsbf-pointer-words", children: words.pointer }), _jsxs("svg", { viewBox: "0 0 40 30", width: 40, height: 30, className: "nsbf-pointer-arrow", children: [_jsx("path", { d: "M4 3c6 2 14 8 22 20" }), _jsx("path", { d: "M19 20l7 3 1-7" })] })] })) : null, _jsx("button", { type: "button", "data-feedback-ui": true, onClick: onClick, className: `nsbf nsbf-label nsbf-trigger${pointed ? ' nsbf-trigger-pointed' : ''}`, children: words.trigger })] }));
}
const TOOLS = [
    { tool: 'circle', words: 'Circle' },
    { tool: 'box', words: 'Box' },
    { tool: 'arrow', words: 'Arrow' },
    { tool: 'pen', words: 'Pen' },
];
function FeedbackSheet({ props, words, initial, hidden, onClose, onPickAgain, onTakeOut, onComment, }) {
    const [body, setBody] = useState('');
    const [includeShot, setIncludeShot] = useState(true);
    const [tool, setTool] = useState('circle');
    const [marks, setMarks] = useState([]);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState(null);
    const [sent, setSent] = useState(null);
    useEffect(() => {
        if (hidden)
            return;
        const onKey = (e) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose, hidden]);
    // Each pick where it is on the picture, numbered as picked: null once it was out of the window when it was taken.
    const outlines = initial.shotWindow ? initial.picks.map((p) => outlineIn(p.pick, initial.shotWindow)) : [];
    const outlined = includeShot && outlines.some(Boolean);
    const send = async () => {
        if (!canSend(body, sending))
            return;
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
        }
        catch (e) {
            setError(props.errorWords ? props.errorWords(e) : e instanceof Error ? e.message : String(e));
        }
        finally {
            setSending(false);
        }
    };
    // Writing it, with a picture of the screen (taken, or being taken): nearly the whole window, the picture large and
    // the tools along its top, the words in a column beside it (under it on a phone) (the portal's design study 05, 5A).
    const large = !sent && initial.screenshot !== null;
    const note = props.note && !sent ? _jsx("div", { className: "nsbf-note", children: props.note }) : null;
    const writing = (_jsx(WritingColumn, { words: words, picks: initial.picks, about: initial.about, body: body, onBody: setBody, onComment: onComment, onTakeOut: onTakeOut, onPickAgain: onPickAgain, hasPicture: Boolean(initial.screenshot), includeShot: includeShot, onIncludeShot: setIncludeShot, sending: sending, error: error, onSend: send, large: large }));
    if (large) {
        return (_jsx("div", { "data-feedback-ui": true, hidden: hidden, className: "nsbf nsbf-veil nsbf-veil-large", onClick: onClose, children: _jsxs("div", { role: "dialog", "aria-modal": "true", "aria-label": "Feedback", className: "nsbf-large", onClick: (e) => e.stopPropagation(), children: [_jsxs("div", { className: "nsbf-large-picture", children: [_jsxs("div", { className: "nsbf-tools", role: "toolbar", "aria-label": "Mark the picture", children: [TOOLS.map((t) => (_jsx("button", { type: "button", "aria-pressed": tool === t.tool, disabled: !includeShot || !initial.screenshot, onClick: () => setTool(t.tool), className: "nsbf-tool", children: t.words }, t.tool))), _jsx("button", { type: "button", disabled: !marks.length, onClick: () => setMarks((ms) => ms.slice(0, -1)), className: "nsbf-tool", children: "Undo" })] }), _jsx("div", { className: "nsbf-picture-area", children: initial.screenshot === undefined ? (_jsx("p", { className: "nsbf-label nsbf-taking", children: "Taking a picture of the screen" })) : includeShot && initial.screenshot ? (_jsx(Annotator, { src: initial.screenshot, marks: marks, outlines: outlines, tool: tool, onAdd: (m) => setMarks((ms) => [...ms, m]) })) : (_jsx("p", { className: "nsbf-meta", children: "The picture stays out of it." })) })] }), _jsxs("div", { className: "nsbf-large-column", children: [_jsxs("div", { className: "nsbf-head", children: [_jsx("span", { className: "nsbf-label", children: words.heading }), _jsx("button", { type: "button", className: "nsbf-btn nsbf-btn-quiet", onClick: onClose, children: "Close" })] }), note, writing] })] }) }));
    }
    return (_jsx("div", { "data-feedback-ui": true, hidden: hidden, className: "nsbf nsbf-veil nsbf-veil-small", onClick: onClose, children: _jsxs("div", { role: "dialog", "aria-modal": "true", "aria-label": "Feedback", className: "nsbf-small", onClick: (e) => e.stopPropagation(), children: [_jsxs("div", { className: "nsbf-head", children: [_jsx("span", { className: "nsbf-label", children: sent ? (sent.filed?.notFiled ? 'Not filed' : 'Sent') : words.heading }), _jsx("button", { type: "button", className: "nsbf-btn nsbf-btn-quiet", onClick: onClose, children: "Close" })] }), note, sent ? (_jsxs("div", { children: [_jsx("p", { className: "nsbf-sent", children: words.sent(sent.report, sent.filed) }), _jsx("div", { className: "nsbf-sent-done", children: _jsx("button", { type: "button", className: "nsbf-btn nsbf-btn-primary", onClick: onClose, children: "Done" }) })] })) : (writing)] }) }));
}
/**
 * The picture of the screen, as large as the window allows, drawn on with the tool chosen: a drag makes a circle, a
 * box or an arrow; the pen follows the pointer. Marks are kept in 0..1 of the picture and drawn in its own proportions,
 * so they land where they were drawn at any size. The picks' numbered outlines lie under them.
 */
function Annotator({ src, marks, outlines, tool, onAdd }) {
    const box = useRef(null);
    const start = useRef(null);
    const [draft, setDraft] = useState(null);
    const [size, setSize] = useState({ w: 100, h: 100 });
    const point = (e) => {
        const r = box.current.getBoundingClientRect();
        return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
    };
    const all = draft ? [...marks, draft] : marks;
    return (_jsxs("div", { ref: box, className: "nsbf-annotator", onPointerDown: (e) => {
            e.target.setPointerCapture?.(e.pointerId);
            const p = point(e);
            start.current = p;
            setDraft(tool === 'pen' ? { kind: 'pen', points: [[p.x, p.y]] } : null);
        }, onPointerMove: (e) => {
            if (!start.current)
                return;
            const p = point(e);
            if (tool === 'pen') {
                setDraft((d) => {
                    if (d?.kind !== 'pen')
                        return d;
                    const [lx, ly] = d.points[d.points.length - 1];
                    return Math.hypot(p.x - lx, p.y - ly) > 0.002 ? { kind: 'pen', points: [...d.points, [p.x, p.y]] } : d;
                });
            }
            else {
                setDraft(markFrom(tool, start.current, p));
            }
        }, onPointerUp: (e) => {
            if (!start.current)
                return;
            const m = tool === 'pen' ? draft : markFrom(tool, start.current, point(e));
            start.current = null;
            setDraft(null);
            if (m && worthKeeping(m))
                onAdd(m);
        }, children: [_jsx("img", { src: src, alt: "The screen as you saw it", draggable: false, onLoad: (e) => setSize({ w: e.currentTarget.naturalWidth || 100, h: e.currentTarget.naturalHeight || 100 }) }), _jsxs("svg", { viewBox: `0 0 ${size.w} ${size.h}`, preserveAspectRatio: "none", "aria-hidden": "true", children: [outlines.map((o, i) => (o ? _jsx(PickOutline, { o: o, n: i + 1, w: size.w, h: size.h }, `pick${i}`) : null)), all.map((m, i) => (_jsx("path", { d: markLines(m, size.w, size.h)
                            .map((line) => line.map(([x, y], j) => `${j ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' '))
                            .join(' '), fill: "none", stroke: BENGARA, strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round", vectorEffect: "non-scaling-stroke" }, i)))] })] }));
}
/** A pick's numbered outline on the picture, in its own pixels (the same as burnIn burns in). */
function PickOutline({ o, n, w, h }) {
    const r = dotRadius(w);
    return (_jsxs("g", { children: [_jsx("rect", { x: o.x * w, y: o.y * h, width: o.w * w, height: o.h * h, fill: "rgba(153,79,66,.08)", stroke: BENGARA, strokeWidth: 2, vectorEffect: "non-scaling-stroke" }), _jsx("circle", { cx: o.x * w, cy: o.y * h, r: r, fill: BENGARA }), _jsx("text", { x: o.x * w, y: o.y * h, fill: "#fff", fontSize: r * 1.15, fontFamily: "'DM Mono', monospace", textAnchor: "middle", dominantBaseline: "central", children: n })] }));
}
