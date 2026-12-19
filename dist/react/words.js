const stop = (s) => (/[.?]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);
/** The sheet's words once a report has gone: the issue by its number and address, or why not and where it is kept. */
export function sentWords(_r, s) {
    const kept = s?.kept ? ` ${stop(s.kept)}` : '';
    if (s?.issue)
        return `Filed on GitHub as issue #${s.issue.number}${s.issue.url ? ` (${s.issue.url})` : ''}.${kept}`;
    if (s?.notFiled)
        return `Not filed on GitHub: ${stop(s.notFiled)}${kept}`;
    return 'Sent. Thank you.';
}
export const DEFAULT_WORDS = {
    trigger: 'Feedback',
    pointer: 'This one, on every screen',
    heading: 'What’s the issue or idea?',
    placeholder: 'What isn’t right, or what should it do? The first line becomes the title.',
    sent: sentWords,
};
