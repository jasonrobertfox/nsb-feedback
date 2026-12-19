export const PAGE_TOOLS = [
    { tool: 'select', words: 'Select' },
    { tool: 'circle', words: 'Circle' },
    { tool: 'box', words: 'Box' },
    { tool: 'arrow', words: 'Arrow' },
    { tool: 'pen', words: 'Pen' },
];
/** What the bar says with a tool on: the words, and a second line where there is room. */
export function barWords(tool, taps) {
    if (tool === 'select')
        return { words: `${taps ? 'Tap' : 'Click'} the parts of the page this is about.`, hint: 'Or pick a tool and draw on the page.' };
    if (tool === 'circle')
        return { words: 'Drag on the page to circle what it is about.' };
    if (tool === 'box')
        return { words: 'Drag on the page to box what it is about.' };
    if (tool === 'arrow')
        return { words: 'Drag on the page to point at what it is about.' };
    return { words: 'Draw on the page.' };
}
/** "1 picked · 1 drawn", or nothing before either. */
export function countWords(picked, drawn) {
    const parts = [picked ? `${picked} picked` : null, drawn ? `${drawn} drawn` : null].filter(Boolean);
    return parts.length ? parts.join(' · ') : null;
}
