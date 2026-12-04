import { type PickAt } from '../core/pick.ts';
import type { FeedbackPick } from '../core/report.ts';
/**
 * Picking the parts of the page a report is about (the portal's design study 55): the page stays as it is under a bar
 * (at the top; at the foot on a phone, under the thumb), moving over it outlines each part with its name, and a click
 * or a tap picks it, numbered; clicking a picked part again lets it go. While picking, a click picks and never presses
 * what is under it. Everything drawn here is marked data-feedback-ui, so it is never in the picture of the screen.
 */
export interface Picked {
    pick: FeedbackPick;
    /** The element itself, while it is on the page: where its outline is drawn, and how a second click finds it. */
    el: Element | null;
}
/**
 * Done, with a part picked, opens the report; Skip opens it with none, as before picking was there; Cancel (or Esc)
 * leaves without one. Picking again from the report (`again`), Done goes back to it, picked or not, and so does Esc.
 */
export declare function FeedbackPicker({ picks, again, pickAt, onChange, onDone, onCancel, }: {
    picks: Picked[];
    again: boolean;
    pickAt?: PickAt;
    onChange: (picks: Picked[]) => void;
    onDone: () => void;
    onCancel: () => void;
}): import("react").JSX.Element;
