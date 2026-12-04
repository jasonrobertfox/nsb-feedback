import type { FeedbackPick } from './report.ts';
/** Its words as one short line. */
export declare function pickWords(text: string): string;
/**
 * The components that drew it, the nearest first, as React names them: the nameless left out, and a minified name
 * (two letters or fewer) too. An app's production build keeps its components' names only if it says so (Vite 8:
 * `build.rolldownOptions.output.keepNames`; README), so names this short are a library's.
 */
export declare function drawnByFrom(names: (string | undefined)[]): string[];
/** Where it is, from the main area down (else from the body), by tag and its first plain class: the last six levels. */
export declare function pathFrom(chain: {
    tag: string;
    classes: string[];
}[]): string;
/** How it looks: its type size, its face, and its colour (an SVG text's fill, else its colour; none when clear). */
export declare function lookFrom(s: {
    fontSize: string;
    fontFamily: string;
    color: string;
    fill: string;
    svg: boolean;
}): string;
/** What a pick is called in the list and beside its outline: its words, else what it is. */
export declare function pickName(p: Pick<FeedbackPick, 'words' | 'what'>): string;
export interface WindowNow {
    w: number;
    h: number;
    scrollX: number;
    scrollY: number;
}
/**
 * Where a pick sits on the picture of the screen taken later, in 0..1 of the window: picked at one scroll, the picture
 * taken at another (the page may be scrolled while picking), cut to the window; null once it is out of it.
 */
export declare function outlineIn(p: Pick<FeedbackPick, 'box' | 'window'>, now: WindowNow): {
    x: number;
    y: number;
    w: number;
    h: number;
} | null;
export declare const windowNow: () => WindowNow;
/**
 * An element's words as they read, each part's apart: "Master process tree" and its "Version 1" beside it read as two
 * words, never "treeVersion", as joining its text would make them.
 */
export declare function wordsOf(el: Node): string;
/**
 * What the app says about the point picked, where the page cannot (a WebGL canvas has no element under the pointer but
 * itself): its words, what it is, its box on screen and any plain JSON about it, over what the element gives; null to
 * leave the element's own.
 */
export type PickAt = (el: Element, point: {
    x: number;
    y: number;
}) => Partial<Pick<FeedbackPick, 'words' | 'what' | 'box' | 'detail'>> | null;
/** A part of the page as it is now, read off its element, and what the app says of the point, if it does. */
export declare function readPick(el: Element, point?: {
    x: number;
    y: number;
}, pickAt?: PickAt): FeedbackPick;
/** A pick with what the app said of its point over the element's own: its box rounded as the element's is. */
export declare function withSaid(own: FeedbackPick, said: ReturnType<PickAt>): FeedbackPick;
