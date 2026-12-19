import { describe, expect, it } from 'vitest';
import { markInWindow, worthKeeping } from '../src/core/marks.ts';
import { barWords, countWords, PAGE_TOOLS } from '../src/react/tools.ts';

/**
 * The tools are in the first bar, Select first (Jason, 2026-12-18: "i want the drawing tools as part of the initial
 * menu, selection being the first thing, make it very easy and prominent"): marks are drawn on the page itself, kept
 * in the page's pixels, and placed on the picture of the window taken at Done.
 */
describe('the tools in the first bar', () => {
  it('starts with Select, then the four marks', () => {
    expect(PAGE_TOOLS.map((t) => t.words)).toEqual(['Select', 'Circle', 'Box', 'Arrow', 'Pen']);
    expect(PAGE_TOOLS[0]!.tool).toBe('select');
  });

  it('says what each tool does, a click on a screen with a mouse and a tap on a phone', () => {
    expect(barWords('select', false)).toEqual({ words: 'Click the parts of the page this is about.', hint: 'Or pick a tool and draw on the page.' });
    expect(barWords('select', true).words).toBe('Tap the parts of the page this is about.');
    expect(barWords('circle', false).words).toBe('Drag on the page to circle what it is about.');
    expect(barWords('box', true).words).toBe('Drag on the page to box what it is about.');
    expect(barWords('arrow', false).words).toBe('Drag on the page to point at what it is about.');
    expect(barWords('pen', false).words).toBe('Draw on the page.');
  });

  it('counts what was picked and what was drawn, and says nothing of neither', () => {
    expect(countWords(0, 0)).toBeNull();
    expect(countWords(2, 0)).toBe('2 picked');
    expect(countWords(0, 1)).toBe('1 drawn');
    expect(countWords(1, 1)).toBe('1 picked · 1 drawn');
  });
});

describe('a mark drawn on the page, on the picture of the window', () => {
  const window = { w: 1000, h: 500, scrollX: 0, scrollY: 100 };

  it('lands where it was on the page, at the scroll the picture was taken', () => {
    expect(markInWindow({ kind: 'box', x: 100, y: 150, w: 200, h: 50 }, window)).toEqual({ kind: 'box', x: 0.1, y: 0.1, w: 0.2, h: 0.1 });
    expect(markInWindow({ kind: 'circle', x: 500, y: 350, rx: 100, ry: 50 }, window)).toEqual({ kind: 'circle', x: 0.5, y: 0.5, rx: 0.1, ry: 0.1 });
    expect(markInWindow({ kind: 'arrow', x1: 0, y1: 100, x2: 500, y2: 600 }, window)).toEqual({ kind: 'arrow', x1: 0, y1: 0, x2: 0.5, y2: 1 });
    expect(markInWindow({ kind: 'pen', points: [[0, 100], [1000, 600]] }, window)).toEqual({ kind: 'pen', points: [[0, 0], [1, 1]] });
  });

  it('judges a stray click by the window it was drawn in', () => {
    expect(worthKeeping(markInWindow({ kind: 'box', x: 100, y: 100, w: 4, h: 4 }, window))).toBe(false);
    expect(worthKeeping(markInWindow({ kind: 'box', x: 100, y: 100, w: 40, h: 40 }, window))).toBe(true);
  });
});
