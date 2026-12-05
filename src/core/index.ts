/** nsb-feedback: the parts with no framework, for the browser and the server alike. */
export * from './report.ts';
export * from './marks.ts';
export * from './pick.ts';
export * from './check.ts';
export { captureScreen, letGrow, type Frozen } from './capture.ts';
export { burnIn, BENGARA, dotRadius, type Box } from './picture.ts';
export { DEFAULT_ENDPOINT, deliverReport, postReport, type DeliverOptions, type PostOptions } from './send.ts';
