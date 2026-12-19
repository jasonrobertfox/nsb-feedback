/**
 * The marks drawn on a report's picture of the screen (design study 05, 5A;
 * Jason, 2026-10-05: "reporting a bug or requesting a feature regardless should
 * be a nearly full screen popup so that you can circle/square the issue with
 * much more detail"): a circle, a box, an arrow, a pen line. Each is kept in
 * 0..1 of the picture, and drawn as the lines a hand would draw, the same on
 * the screen and burnt into the picture that is sent.
 */
export type MarkTool = 'circle' | 'box' | 'arrow' | 'pen';
export type Mark = {
    kind: 'circle';
    x: number;
    y: number;
    rx: number;
    ry: number;
} | {
    kind: 'box';
    x: number;
    y: number;
    w: number;
    h: number;
} | {
    kind: 'arrow';
    x1: number;
    y1: number;
    x2: number;
    y2: number;
} | {
    kind: 'pen';
    points: [number, number][];
};
export type Pt = {
    x: number;
    y: number;
};
/** The mark a drag from `a` to `b` makes with a tool; a pen line is grown point by point instead. */
export declare function markFrom(tool: Exclude<MarkTool, 'pen'>, a: Pt, b: Pt): Mark;
/** Big enough to keep: a stray click draws nothing. */
export declare function worthKeeping(m: Mark): boolean;
/** The lines a mark is drawn with, in a picture `sx` wide and `sy` tall. */
export declare function markLines(m: Mark, sx: number, sy: number): [number, number][][];
/** The window a picture was taken of: its size and where the page was scrolled (core pick's WindowNow). */
type WindowAt = {
    w: number;
    h: number;
    scrollX: number;
    scrollY: number;
};
/**
 * A mark drawn on the page itself (in the first bar's tools, Jason, 2026-12-18), kept in the page's own pixels so it
 * stays on what it was drawn over as the page scrolls, placed in 0..1 of a window at its scroll: the picture taken at
 * Done, or the window as it is now to draw it there.
 */
export declare function markInWindow(m: Mark, at: WindowAt): Mark;
export {};
