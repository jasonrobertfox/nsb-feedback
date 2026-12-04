/** What the copy of one element froze, as its style says. */
export interface Frozen {
    tag: string;
    display: string;
    overflowX: string;
    overflowY: string;
    height: string;
    minHeight: string;
}
/** How one copied box is let grow with its text: the style to set, or null to leave it as it was. */
export declare function letGrow(f: Frozen): Record<string, string> | null;
/** The window as it is now, as a JPEG data URL; null if it could not be taken in six seconds. */
export declare function captureScreen(): Promise<string | null>;
