import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useEffect, useMemo, useState } from 'react';
import { captureScreen } from "../core/capture.js";
import { markInWindow, markLines } from "../core/marks.js";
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
        setState({ about: o.about === undefined ? about : o.about, picking: true, again: false, picks: [], marks: [], screenshot: undefined, shotWindow: null });
    }, [about]);
    const setPicks = useCallback((picks) => setState((s) => (s ? { ...s, picks } : s)), []);
    const setMarks = useCallback((marks) => setState((s) => (s ? { ...s, marks } : s)), []);
    const close = useCallback(() => setState(null), []);
    // Done or Skip: the sheet, and the picture of the window as it is now, the picks outlined where they are on it.
    const donePicking = useCallback(() => {
        setState((s) => (s ? { ...s, picking: false, screenshot: undefined } : s));
        const shotWindow = windowNow();
        void captureScreen().then((screenshot) => setState((s) => (s && !s.picking ? { ...s, screenshot, shotWindow } : s)));
    }, []);
    const pickAgain = useCallback(() => setState((s) => (s ? { ...s, picking: true, again: true } : s)), []);
    const value = useMemo(() => ({ about, setAbout, open, how, showHow }), [about, open, how]);
    return (_jsxs(FeedbackContext.Provider, { value: value, children: [children, show && !state?.picking ? _jsx(FeedbackTrigger, { words: words, onClick: () => open(), pointed: how }) : null, state?.picking ? (_jsx(FeedbackPicker, { picks: state.picks, marks: state.marks, again: state.again, pickAt: pickAt, onChange: setPicks, onMarks: setMarks, onDone: donePicking, onCancel: state.again ? donePicking : close })) : null, state ? (_jsx(FeedbackSheet, { props: props, words: words, initial: state, hidden: state.picking, onClose: close, onPickAgain: pickAgain, onTakeOut: (i) => setPicks(state.picks.filter((_, j) => j !== i)), onComment: (i, comment) => setPicks(state.picks.map((p, j) => (j === i ? { ...p, pick: { ...p.pick, comment } } : p))) })) : null] }));
}
/**
 * The button at the bottom right of every screen. While the app shows how to report it is pointed at: it stays above
 * that dialog's backdrop, ringed in bengara, with a word and a drawn arrow to it; pressing it opens the picker as ever.
 */
function FeedbackTrigger({ words, onClick, pointed }) {
    return (_jsxs(_Fragment, { children: [pointed ? (_jsxs("div", { "data-feedback-ui": true, className: "nsbf nsbf-pointer", "aria-hidden": "true", children: [_jsx("span", { className: "nsbf-pointer-words", children: words.pointer }), _jsxs("svg", { viewBox: "0 0 40 30", width: 40, height: 30, className: "nsbf-pointer-arrow", children: [_jsx("path", { d: "M4 3c6 2 14 8 22 20" }), _jsx("path", { d: "M19 20l7 3 1-7" })] })] })) : null, _jsx("button", { type: "button", "data-feedback-ui": true, onClick: onClick, className: `nsbf nsbf-label nsbf-trigger${pointed ? ' nsbf-trigger-pointed' : ''}`, children: words.trigger })] }));
}
function FeedbackSheet({ props, words, initial, hidden, onClose, onPickAgain, onTakeOut, onComment, }) {
    const [body, setBody] = useState('');
    const [includeShot, setIncludeShot] = useState(true);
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
    // The marks drawn on the page, where they were on it at the picture's scroll.
    const marks = initial.shotWindow ? initial.marks.map((m) => markInWindow(m, initial.shotWindow)) : [];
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
    // Writing it, with a picture of the screen (taken, or being taken): nearly the whole window, the picture large as it
    // was picked and drawn on, the words in a column beside it (under it on a phone) (the portal's design study 05, 5A).
    // Pointing is done on the page; the sheet is for words (Jason, 2026-12-19, A: "no, as drawn").
    const large = !sent && initial.screenshot !== null;
    const note = props.note && !sent ? _jsx("div", { className: "nsbf-note", children: props.note }) : null;
    const writing = (_jsx(WritingColumn, { words: words, picks: initial.picks, about: initial.about, body: body, onBody: setBody, onComment: onComment, onTakeOut: onTakeOut, onPickAgain: onPickAgain, marked: initial.marks.length > 0, hasPicture: Boolean(initial.screenshot), includeShot: includeShot, onIncludeShot: setIncludeShot, sending: sending, error: error, onSend: send, large: large }));
    if (large) {
        return (_jsx("div", { "data-feedback-ui": true, hidden: hidden, className: "nsbf nsbf-veil nsbf-veil-large", onClick: onClose, children: _jsxs("div", { role: "dialog", "aria-modal": "true", "aria-label": "Feedback", className: "nsbf-large", onClick: (e) => e.stopPropagation(), children: [_jsx("div", { className: "nsbf-large-picture", children: _jsx("div", { className: "nsbf-picture-area", children: initial.screenshot === undefined ? (_jsx("p", { className: "nsbf-label nsbf-taking", children: "Taking a picture of the screen" })) : includeShot && initial.screenshot ? (_jsx(Picture, { src: initial.screenshot, marks: marks, outlines: outlines })) : (_jsx("p", { className: "nsbf-meta", children: "The picture stays out of it." })) }) }), _jsxs("div", { className: "nsbf-large-column", children: [_jsxs("div", { className: "nsbf-head", children: [_jsx("span", { className: "nsbf-label", children: words.heading }), _jsx("button", { type: "button", className: "nsbf-btn nsbf-btn-quiet", onClick: onClose, children: "Close" })] }), note, writing] })] }) }));
    }
    return (_jsx("div", { "data-feedback-ui": true, hidden: hidden, className: "nsbf nsbf-veil nsbf-veil-small", onClick: onClose, children: _jsxs("div", { role: "dialog", "aria-modal": "true", "aria-label": "Feedback", className: "nsbf-small", onClick: (e) => e.stopPropagation(), children: [_jsxs("div", { className: "nsbf-head", children: [_jsx("span", { className: "nsbf-label", children: sent ? (sent.filed?.notFiled ? 'Not filed' : 'Sent') : words.heading }), _jsx("button", { type: "button", className: "nsbf-btn nsbf-btn-quiet", onClick: onClose, children: "Close" })] }), note, sent ? (_jsxs("div", { children: [_jsx("p", { className: "nsbf-sent", children: words.sent(sent.report, sent.filed) }), _jsx("div", { className: "nsbf-sent-done", children: _jsx("button", { type: "button", className: "nsbf-btn nsbf-btn-primary", onClick: onClose, children: "Done" }) })] })) : (writing)] }) }));
}
/**
 * The picture of the screen as it will be sent, as large as the window allows: the picks' numbered outlines, the marks
 * drawn on the page over them, each in 0..1 of the picture and drawn in its own proportions.
 */
function Picture({ src, marks, outlines }) {
    const [size, setSize] = useState({ w: 100, h: 100 });
    return (_jsxs("div", { className: "nsbf-shot", children: [_jsx("img", { src: src, alt: "The screen as you saw it, with what you picked and drew", draggable: false, onLoad: (e) => setSize({ w: e.currentTarget.naturalWidth || 100, h: e.currentTarget.naturalHeight || 100 }) }), _jsxs("svg", { viewBox: `0 0 ${size.w} ${size.h}`, preserveAspectRatio: "none", "aria-hidden": "true", children: [outlines.map((o, i) => (o ? _jsx(PickOutline, { o: o, n: i + 1, w: size.w, h: size.h }, `pick${i}`) : null)), marks.map((m, i) => (_jsx("path", { d: markLines(m, size.w, size.h)
                            .map((line) => line.map(([x, y], j) => `${j ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' '))
                            .join(' '), fill: "none", stroke: BENGARA, strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round", vectorEffect: "non-scaling-stroke" }, i)))] })] }));
}
/** A pick's numbered outline on the picture, in its own pixels (the same as burnIn burns in). */
function PickOutline({ o, n, w, h }) {
    const r = dotRadius(w);
    return (_jsxs("g", { children: [_jsx("rect", { x: o.x * w, y: o.y * h, width: o.w * w, height: o.h * h, fill: "rgba(153,79,66,.08)", stroke: BENGARA, strokeWidth: 2, vectorEffect: "non-scaling-stroke" }), _jsx("circle", { cx: o.x * w, cy: o.y * h, r: r, fill: BENGARA }), _jsx("text", { x: o.x * w, y: o.y * h, fill: "#fff", fontSize: r * 1.15, fontFamily: "'DM Mono', monospace", textAnchor: "middle", dominantBaseline: "central", children: n })] }));
}
