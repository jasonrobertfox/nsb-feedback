import type { MarkTool } from '../core/marks.ts';
/**
 * The first bar's tools, Select first (Jason, 2026-12-18: "i want the drawing tools as part of the initial menu,
 * selection being the first thing, make it very easy and prominent and generalizable to all the applications that use
 * it"): Select picks the parts of the page; Circle, Box, Arrow and Pen draw on the page itself. Each app gets them as
 * they are; the words are the engine's own.
 */
export type PageTool = 'select' | MarkTool;
export declare const PAGE_TOOLS: {
    tool: PageTool;
    words: string;
}[];
/** What the bar says with a tool on: the words, and a second line where there is room. */
export declare function barWords(tool: PageTool, taps: boolean): {
    words: string;
    hint?: string;
};
/** "1 picked · 1 drawn", or nothing before either. */
export declare function countWords(picked: number, drawn: number): string | null;
