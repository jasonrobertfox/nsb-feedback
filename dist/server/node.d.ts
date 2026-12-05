import type { IncomingMessage, ServerResponse } from 'node:http';
import { type FeedbackServerOptions } from './handler.ts';
/** A Node request handler (and connect middleware) for reports. */
export declare function nodeFeedback(options: FeedbackServerOptions): (req: IncomingMessage & {
    originalUrl?: string;
}, res: ServerResponse, _next?: (e?: unknown) => void) => Promise<void>;
