const kind = (r) => (r.issueType === 'feature' ? 'Feature request' : 'Bug');
const stop = (s) => (/[.?]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);
/** The sheet's words once a report has gone: the issue by its number and address, or why not and where it is kept. */
export function sentWords(r, s) {
    const kept = s?.kept ? ` ${stop(s.kept)}` : '';
    if (s?.issue)
        return `${kind(r)} filed on GitHub as issue #${s.issue.number}${s.issue.url ? ` (${s.issue.url})` : ''}.${kept}`;
    if (s?.notFiled)
        return `Not filed on GitHub: ${stop(s.notFiled)}${kept}`;
    return `${kind(r)} sent. Thank you.`;
}
export const DEFAULT_WORDS = {
    trigger: 'Feedback',
    pointer: 'This one, on every screen',
    bug: 'Report bug',
    feature: 'Request feature',
    bugHint: 'Something not working right.',
    featureHint: 'Something the app should do.',
    sent: sentWords,
};
