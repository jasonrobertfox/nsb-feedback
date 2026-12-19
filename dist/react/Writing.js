import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { pickName } from "../core/pick.js";
/**
 * The sheet's one question and what goes with it (Jason, 2026-12-18: "Just go right to what's the issue, or what's
 * your idea, or like, what are you thinking? And then you can add commentary if you want"): the issue or idea first,
 * the only field Send waits on; then the parts picked, numbered as on the picture, each with a comment of its own if
 * the reporter writes one; then the picture's switch and Send. Pure, so its rules are tested without a browser.
 */
/** Send waits for the issue or idea alone: a comment on a picked part never stands in for it. */
export const canSend = (body, sending) => !sending && body.trim().length > 0;
/** The report the sheet sends: its words trimmed, a pick's comment kept only when written. A report has no kind. */
export function reportFrom(o) {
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
export function WritingColumn(p) {
    return (_jsxs("div", { children: [p.about ? (_jsxs("p", { className: "nsbf-about", children: ["About ", _jsx("span", { className: "nsbf-about-label", children: p.about.label })] })) : null, _jsx("textarea", { autoFocus: true, rows: p.large ? 6 : 4, value: p.body, onChange: (e) => p.onBody(e.target.value), "aria-label": p.words.heading, placeholder: p.words.placeholder, className: "nsbf-words" }), _jsx(PickedList, { picks: p.picks, marked: p.marked ?? false, onTakeOut: p.onTakeOut, onComment: p.onComment, onPickAgain: p.onPickAgain }), p.hasPicture ? (_jsxs("label", { className: "nsbf-label nsbf-include", children: [_jsx("input", { type: "checkbox", checked: p.includeShot, onChange: (e) => p.onIncludeShot(e.target.checked) }), "Include the picture of the screen"] })) : null, p.error ? (_jsx("p", { role: "alert", className: "nsbf-error", children: p.error })) : null, _jsx("div", { className: "nsbf-actions", children: _jsx("button", { type: "button", className: "nsbf-btn nsbf-btn-primary", onClick: p.onSend, disabled: !canSend(p.body, p.sending), children: p.sending ? 'Working…' : 'Send' }) })] }));
}
/**
 * What was picked, numbered as on the picture, each with a comment of its own if the reporter writes one (Jason,
 * 2026-12-04: "i should be able to add commentary to the eliments i picked"), each taken out by itself; Pick or draw more
 * goes back to the page, the one place to point (Jason, 2026-12-19, A: the picture as drawn).
 */
function PickedList({ picks, marked, onTakeOut, onComment, onPickAgain, }) {
    return (_jsxs("div", { className: "nsbf-picked", children: [picks.length ? (_jsxs(_Fragment, { children: [_jsx("p", { className: "nsbf-label nsbf-picked-head", children: "Picked" }), _jsx("ul", { className: "nsbf-picked-list", children: picks.map((p, i) => (_jsxs("li", { className: "nsbf-picked-row", children: [_jsx("span", { className: "nsbf-num nsbf-dot", children: i + 1 }), _jsxs("span", { className: "nsbf-picked-name", children: [pickName(p.pick), _jsx("span", { className: "nsbf-picked-where", children: [p.pick.under, p.pick.drawnBy[0]].filter(Boolean).join(' · ') || p.pick.what })] }), _jsx("button", { type: "button", className: "nsbf-link nsbf-picked-out", onClick: () => onTakeOut(i), children: "Take out" }), _jsx("textarea", { rows: 1, "aria-label": `Your comment on ${i + 1}`, value: p.pick.comment ?? '', onChange: (e) => onComment(i, e.target.value), maxLength: 2000, placeholder: "A comment on this one, if you like", className: "nsbf-picked-comment" })] }, i))) })] })) : null, _jsx("button", { type: "button", className: "nsbf-link nsbf-pick-again", onClick: onPickAgain, children: picks.length || marked ? 'Pick or draw more' : 'Pick or draw on the page' })] }));
}
