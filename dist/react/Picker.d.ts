import { type Mark } from '../core/marks.ts';
import { type PickAt } from '../core/pick.ts';
import type { FeedbackPick } from '../core/report.ts';
/**
 * Picking the parts of the page a report is about (the portal's design study 55): the page stays as it is under a bar
 * (at the top; at the foot on a phone, under the thumb), moving over it outlines each part with its name, and a click
 * or a tap picks it, numbered; clicking a picked part again lets it go. While picking, a click picks and never presses
 * what is under it. The bar's tools come first, Select pressed (Jason, 2026-12-18: "i want the drawing tools as part of
 * the initial menu, selection being the first thing"): Circle, Box, Arrow and Pen draw on the page itself, each mark kept
 * in the page's pixels so it stays on what it was drawn over as the page scrolls, and burnt into the picture taken at
 * Done. Everything drawn here is marked data-feedback-ui, so it is never in the picture of the screen.
 */
export interface Picked {
    pick: FeedbackPick;
    /** The element itself, while it is on the page: where its outline is drawn, and how a second click finds it. */
    el: Element | null;
}
/**
 * Done, with a part picked or a mark drawn, opens the report; Skip opens it with none, as before picking was there;
 * Cancel (or Esc) leaves without one. Picking again from the report (`again`), Done goes back to it, picked or not, and
 * so does Esc. Undo takes back the last mark.
 */
export declare function FeedbackPicker({ picks, marks, again, pickAt, onChange, onMarks, onDone, onCancel, }: {
    picks: Picked[];
    /** The marks drawn on the page, in the page's own pixels. */
    marks: Mark[];
    again: boolean;
    pickAt?: PickAt;
    onChange: (picks: Picked[]) => void;
    onMarks: (marks: Mark[]) => void;
    onDone: () => void;
    onCancel: () => void;
}): import("react").JSX.Element;
