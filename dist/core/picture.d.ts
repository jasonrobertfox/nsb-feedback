import { type Mark } from './marks.ts';
/**
 * The picture of the screen a report carries, as it is sent: each pick outlined and numbered where it was on the
 * window, the reporter's marks over them, all in bengara, the ink a hand marks a drawing with (NSB style guide v2 §12).
 */
export declare const BENGARA = "#994f42";
/** A box in 0..1 of the picture. */
export type Box = {
    x: number;
    y: number;
    w: number;
    h: number;
};
/** A pick's number dot, as large on any picture as it reads on the page. */
export declare const dotRadius: (width: number) => number;
/** Burn the picks' numbered outlines and the marks into the picture that is sent, as a JPEG data URL. */
export declare function burnIn(src: string, marks: Mark[], outlines: (Box | null)[]): Promise<string>;
