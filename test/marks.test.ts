import { describe, expect, it } from 'vitest';
import { markFrom, markLines, worthKeeping } from '../src/core/marks.ts';

/** The marks on a report's picture (design study 05, 5A): circle, box, arrow and pen, kept in 0..1 of the picture. */
describe('marks on the picture of the screen', () => {
  it('makes a circle, a box and an arrow from a drag, whichever way it went', () => {
    expect(markFrom('circle', { x: 0.6, y: 0.4 }, { x: 0.2, y: 0.2 })).toEqual({ kind: 'circle', x: 0.4, y: 0.30000000000000004, rx: 0.19999999999999998, ry: 0.1 });
    expect(markFrom('box', { x: 0.6, y: 0.4 }, { x: 0.2, y: 0.2 })).toMatchObject({ kind: 'box', x: 0.2, y: 0.2 });
    expect(markFrom('arrow', { x: 0.1, y: 0.1 }, { x: 0.5, y: 0.5 })).toEqual({ kind: 'arrow', x1: 0.1, y1: 0.1, x2: 0.5, y2: 0.5 });
  });

  it('keeps nothing from a stray click', () => {
    expect(worthKeeping(markFrom('box', { x: 0.5, y: 0.5 }, { x: 0.505, y: 0.505 }))).toBe(false);
    expect(worthKeeping(markFrom('arrow', { x: 0.1, y: 0.1 }, { x: 0.4, y: 0.3 }))).toBe(true);
    expect(worthKeeping({ kind: 'pen', points: [[0.1, 0.1]] })).toBe(false);
  });

  it('draws a box closed, an arrow as its shaft and head, a pen as it went, in the picture’s own pixels', () => {
    const [box] = markLines({ kind: 'box', x: 0.1, y: 0.2, w: 0.5, h: 0.25 }, 1000, 400);
    expect(box![0]).toEqual(box!.at(-1));
    expect(box![2]).toEqual([600, 180]);
    const arrow = markLines({ kind: 'arrow', x1: 0, y1: 0, x2: 0.5, y2: 0 }, 1000, 400);
    expect(arrow).toHaveLength(2);
    expect(arrow[0]).toEqual([[0, 0], [500, 0]]);
    expect(arrow[1]![1]).toEqual([500, 0]);
    expect(markLines({ kind: 'pen', points: [[0, 0], [0.5, 0.5]] }, 200, 100)).toEqual([[[0, 0], [100, 50]]]);
    expect(markLines({ kind: 'circle', x: 0.5, y: 0.5, rx: 0.1, ry: 0.1 }, 100, 100)[0]!.length).toBeGreaterThan(40);
  });
});
