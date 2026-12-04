import type { FeedbackPick } from './report.ts';

/**
 * Point at what is wrong (the NSB Build Portal's design study 55; Jason, 2026-12-04: "some sort of dom/canvas style selector tool so that i
 * can directly select the offending part of the page ... the data that should be sent should also be the actual element
 * information as well"): before a report is written, the reporter clicks the parts of the page it is about, and each
 * goes with the report as the page knew it at the click, its words, the components that drew it, where it is and how
 * it looks, beside the picture of the screen with each outlined and numbered. The rules are here, pure; `readPick`
 * reads them off an element.
 */

const WORDS = 120;
/** The components a pick names, the nearest first. */
const COMPONENTS = 6;
/** The levels of the page a pick's place names, from the main area down. */
const LEVELS = 6;

/** Its words as one short line. */
export function pickWords(text: string): string {
  const one = text.replace(/\s+/g, ' ').trim();
  return one.length > WORDS ? `${one.slice(0, WORDS - 1).trimEnd()}…` : one;
}

/**
 * The components that drew it, the nearest first, as React names them: the nameless left out, and a minified name
 * (two letters or fewer) too. An app's production build keeps its components' names only if it says so (Vite 8:
 * `build.rolldownOptions.output.keepNames`; README), so names this short are a library's.
 */
export function drawnByFrom(names: (string | undefined)[]): string[] {
  const out: string[] = [];
  for (const name of names) {
    if (!name || name.length <= 2 || out.at(-1) === name) continue;
    out.push(name);
    if (out.length === COMPONENTS) break;
  }
  return out;
}

/** A class that names something (`num`, `shell`), never a utility's brackets, colons or slashes. */
const PLAIN_CLASS = /^[a-z][a-z0-9-]*$/i;

/** Where it is, from the main area down (else from the body), by tag and its first plain class: the last six levels. */
export function pathFrom(chain: { tag: string; classes: string[] }[]): string {
  const main = chain.findIndex((l) => l.tag === 'main');
  const body = chain.findIndex((l) => l.tag === 'body');
  const from = main >= 0 ? chain.slice(main) : chain.slice(body + 1);
  return from
    .slice(-LEVELS)
    .map((l) => {
      const cls = l.classes.find((c) => PLAIN_CLASS.test(c));
      return cls ? `${l.tag}.${cls}` : l.tag;
    })
    .join(' › ');
}

const hex = (rgb: string): string | null => {
  const m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/.exec(rgb.trim());
  if (!m || (m[4] !== undefined && Number(m[4]) === 0)) return null;
  return `#${[m[1], m[2], m[3]].map((v) => Number(v).toString(16).padStart(2, '0')).join('')}`;
};

/** How it looks: its type size, its face, and its colour (an SVG text's fill, else its colour; none when clear). */
export function lookFrom(s: { fontSize: string; fontFamily: string; color: string; fill: string; svg: boolean }): string {
  const face = (s.fontFamily.split(',')[0] ?? '').replace(/["']/g, '').trim();
  const colour = (s.svg ? hex(s.fill) : null) ?? hex(s.color);
  return [`${s.fontSize} ${face}`.trim(), colour].filter(Boolean).join(', ');
}

/** What a pick is called in the list and beside its outline: its words, else what it is. */
export function pickName(p: Pick<FeedbackPick, 'words' | 'what'>): string {
  return p.words ? `“${p.words}”` : p.what;
}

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
export function outlineIn(p: Pick<FeedbackPick, 'box' | 'window'>, now: WindowNow): { x: number; y: number; w: number; h: number } | null {
  const left = p.box.x + p.window.scrollX - now.scrollX;
  const top = p.box.y + p.window.scrollY - now.scrollY;
  const x0 = Math.max(0, left);
  const y0 = Math.max(0, top);
  const x1 = Math.min(now.w, left + p.box.w);
  const y1 = Math.min(now.h, top + p.box.h);
  if (x1 <= x0 || y1 <= y0) return null;
  return { x: x0 / now.w, y: y0 / now.h, w: (x1 - x0) / now.w, h: (y1 - y0) / now.h };
}

export const windowNow = (): WindowNow => ({ w: window.innerWidth, h: window.innerHeight, scrollX: window.scrollX, scrollY: window.scrollY });

/** The names React gives the components that drew an element, the nearest first (its fiber's owners, read, never changed). */
function componentNames(el: Element): (string | undefined)[] {
  const key = Object.keys(el).find((k) => k.startsWith('__reactFiber$'));
  type Fiber = { type?: unknown; return?: Fiber | null };
  let fiber = key ? ((el as unknown as Record<string, Fiber>)[key] ?? null) : null;
  const names: (string | undefined)[] = [];
  while (fiber && names.length < 40) {
    const t = fiber.type as { name?: string; displayName?: string; render?: { name?: string }; type?: { name?: string } } | string | null | undefined;
    if (t && typeof t !== 'string') names.push(t.displayName ?? t.name ?? t.render?.name ?? t.type?.name);
    fiber = fiber.return ?? null;
  }
  return names;
}

/**
 * An element's words as they read, each part's apart: "Master process tree" and its "Version 1" beside it read as two
 * words, never "treeVersion", as joining its text would make them.
 */
export function wordsOf(el: Node): string {
  const parts: string[] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) parts.push(n.nodeValue ?? '');
  return pickWords(parts.join(' '));
}

/** The heading it sits under: the last h1 to h3 before it in the page, or the one it is. */
function headingOver(el: Element): string | null {
  let found: Element | null = null;
  for (const h of Array.from(document.querySelectorAll('h1, h2, h3'))) {
    if (h.contains(el) && h !== el || h.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) found = h;
    else break;
  }
  return found ? wordsOf(found).slice(0, 80) || null : null;
}

/**
 * What the app says about the point picked, where the page cannot (a WebGL canvas has no element under the pointer but
 * itself): its words, what it is, its box on screen and any plain JSON about it, over what the element gives; null to
 * leave the element's own.
 */
export type PickAt = (el: Element, point: { x: number; y: number }) => Partial<Pick<FeedbackPick, 'words' | 'what' | 'box' | 'detail'>> | null;

/** A part of the page as it is now, read off its element, and what the app says of the point, if it does. */
export function readPick(el: Element, point?: { x: number; y: number }, pickAt?: PickAt): FeedbackPick {
  const own = readElement(el);
  return withSaid(own, point && pickAt ? pickAt(el, point) : null);
}

/** A pick with what the app said of its point over the element's own: its box rounded as the element's is. */
export function withSaid(own: FeedbackPick, said: ReturnType<PickAt>): FeedbackPick {
  return said ? { ...own, ...said, box: said.box ? roundBox(said.box) : own.box } : own;
}

const roundBox = (b: FeedbackPick['box']): FeedbackPick['box'] => ({ x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.w), h: Math.round(b.h) });

function readElement(el: Element): FeedbackPick {
  const r = el.getBoundingClientRect();
  const s = getComputedStyle(el);
  const tag = el.localName;
  const svg = el instanceof SVGElement;
  const role = el.getAttribute('role');
  const chain: { tag: string; classes: string[] }[] = [];
  for (let n: Element | null = el; n; n = n.parentElement) chain.unshift({ tag: n.localName, classes: Array.from(n.classList) });
  const named = el.getAttribute('aria-label') ?? el.getAttribute('alt') ?? el.getAttribute('title') ?? (el as HTMLInputElement).placeholder ?? '';
  return {
    words: wordsOf(el) || pickWords(named),
    what: [svg && tag !== 'svg' ? `svg ${tag}` : tag, role && role !== tag ? `role ${role}` : null].filter(Boolean).join(', '),
    drawnBy: drawnByFrom(componentNames(el)),
    path: pathFrom(chain),
    under: headingOver(el),
    box: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
    window: windowNow(),
    look: lookFrom({ fontSize: s.fontSize, fontFamily: s.fontFamily, color: s.color, fill: s.fill, svg }),
  };
}
