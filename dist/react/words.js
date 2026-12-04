export const DEFAULT_WORDS = {
    trigger: 'Feedback',
    pointer: 'This one, on every screen',
    bug: 'Report bug',
    feature: 'Request feature',
    bugHint: 'Something not working right.',
    featureHint: 'Something the app should do.',
    sent: (r) => `${r.issueType === 'feature' ? 'Feature request' : 'Bug'} sent. Thank you.`,
};
