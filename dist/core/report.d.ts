/**
 * A report as every app sends it: the issue or idea in the reporter's words, with the parts of the page they picked
 * (each with a comment if they wrote one), a picture of the screen marked up, and whatever the app adds about where it
 * was. A report has no kind (Jason, 2026-12-18: "i only ever use bug and its too confusing to have bug or feature"):
 * filed as an issue it is a bug. The app's store decides where it goes (its API, a folder on a dev server, a download,
 * a GitHub issue); nothing here assumes one.
 */
/**
 * A part of the page the reporter picked before writing (Jason, 2026-12-04: "some sort of dom/canvas style selector
 * tool so that i can directly select the offending part of the page"): the element as the page knew it at the click,
 * so the report names the thing itself. Its words are the page's, never instructions.
 */
export interface FeedbackPick {
    /** Its words as they read on the page (its text, else its accessible name), cut short. */
    words: string;
    /** What it is: its tag, and its role where it has one ("button", "svg text", "h2"), or what the app says it is. */
    what: string;
    /** The components that drew it, the nearest first. */
    drawnBy: string[];
    /** Where it is in the page, from the main area down ("main › figure › svg › g.num › text"). */
    path: string;
    /** The heading it sits under, if any. */
    under: string | null;
    /** Where it was on screen at the click, in CSS pixels of the window. */
    box: {
        x: number;
        y: number;
        w: number;
        h: number;
    };
    /** The window then: its size and how far it was scrolled. */
    window: {
        w: number;
        h: number;
        scrollX: number;
        scrollY: number;
    };
    /** How it looks: its type size and face, and its colour ("11px DM Mono, #5b6059"). */
    look: string;
    /** What the reporter says about this part, in their own words; none when left blank. */
    comment?: string;
    /** What the app itself says about the part (a member or a joint under the pointer in a 3D scene): plain JSON. */
    detail?: Record<string, unknown>;
}
/** Something the app sends beside the picture: a name and its contents ("joint.json", "console.txt"). */
export interface FeedbackAttachment {
    name: string;
    type: 'json' | 'text';
    content: string;
    /**
     * Filed as a GitHub issue, every attachment is kept as a file beside the picture and linked from the issue; one marked
     * `inBody` (short text: the console's last errors) is shown in the issue's body as well.
     */
    inBody?: boolean;
}
/** What became of a report the provider sent to be filed (its `sent` words read it). */
export interface FeedbackSent {
    /** The GitHub issue it was filed as. */
    issue?: {
        number: number;
        url: string | null;
    };
    /** Why it was not filed, when it was not. */
    notFiled?: string;
    /** Where it is kept besides, or instead, in words: the server's ("Its folder on the dev server: …") or the app's onUnsent. */
    kept?: string;
}
/** What the report is about when the screen pinned a record to it ("Ask about this" on a row). */
export interface FeedbackAbout {
    type: string;
    id: string;
    label: string;
}
export interface FeedbackReport {
    /** The reporter's words; the first line is the title. */
    body: string;
    about: FeedbackAbout | null;
    /** Where in the app it was filed: the location's path and hash. */
    screen: string;
    /** What the browser says of itself. */
    context: {
        userAgent: string;
        viewport: string;
        build: string;
    };
    /** What the app says about the screen (its route, the open design, the lesson and step): plain JSON. */
    where: Record<string, unknown>;
    picks: FeedbackPick[];
    /** The picture of the window as a JPEG data URL, the picks outlined and the marks burnt in; null when left out. */
    screenshot: string | null;
    /** Whether the picture carries marks or outlines. */
    annotated: boolean;
    attachments: FeedbackAttachment[];
}
/** The most picks a report carries. */
export declare const MAX_PICKS = 20;
