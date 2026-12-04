import { describe, expect, it } from 'vitest';
import type { FeedbackPick } from '../src/core/report.ts';
import { drawnByFrom, lookFrom, outlineIn, pathFrom, pickName, pickWords, withSaid } from '../src/core/pick.ts';

/**
 * A part of the page picked before writing a report (design study 55; Jason, 2026-12-04): the element as the page knew
 * it at the click, so the report names the thing itself and nobody has to read it off a picture.
 */
describe('a part of the page picked for a report', () => {
  it('reads its words as one short line', () => {
    expect(pickWords('  ±18%  ')).toBe('±18%');
    expect(pickWords('The tree every\n   project inherits.')).toBe('The tree every project inherits.');
    const long = pickWords('word '.repeat(60));
    expect(long.length).toBeLessThanOrEqual(120);
    expect(long.endsWith('…')).toBe(true);
    expect(pickWords('   ')).toBe('');
  });

  it('names the components that drew it, the nearest first, leaving out the nameless and the minified', () => {
    expect(drawnByFrom(['Across', 'PriceFunnel', 'PriceFunnel', undefined, 'a', 'Xe', 'PrototypeFunnel', 'Page', 'TreeBuilderSettings', 'PageFrame', 'SectionsFrame', 'Framed'])).toEqual([
      'Across',
      'PriceFunnel',
      'PrototypeFunnel',
      'Page',
      'TreeBuilderSettings',
      'PageFrame',
    ]);
    expect(drawnByFrom([])).toEqual([]);
  });

  it('says where it is from the main area down, by tag and a plain class, never a utility class’s brackets or colons', () => {
    const chain = [
      { tag: 'html', classes: [] },
      { tag: 'body', classes: [] },
      { tag: 'div', classes: ['flex', 'min-h-dvh'] },
      { tag: 'main', classes: ['shell', 'pb-28'] },
      { tag: 'div', classes: ['xl:grid', 'xl:grid-cols-[9.5rem_minmax(0,1fr)]'] },
      { tag: 'figure', classes: [] },
      { tag: 'svg', classes: ['block', 'h-auto'] },
      { tag: 'g', classes: ['num'] },
      { tag: 'text', classes: [] },
    ];
    expect(pathFrom(chain)).toBe('main.shell › div › figure › svg.block › g.num › text');
    // No main area (a sheet over the page, say): the last six from the body down.
    expect(pathFrom([{ tag: 'body', classes: [] }, { tag: 'div', classes: ['sheet'] }, { tag: 'button', classes: ['link'] }])).toBe('div.sheet › button.link');
  });

  it('says how it looks: its type and its colour, an SVG text’s by its fill', () => {
    expect(lookFrom({ fontSize: '11px', fontFamily: '"DM Mono", ui-monospace, monospace', color: 'rgb(32, 35, 31)', fill: 'rgb(91, 96, 89)', svg: true })).toBe('11px DM Mono, #5b6059');
    expect(lookFrom({ fontSize: '16px', fontFamily: 'Inter, sans-serif', color: 'rgb(32, 35, 31)', fill: 'rgb(0, 0, 0)', svg: false })).toBe('16px Inter, #20231f');
    expect(lookFrom({ fontSize: '16px', fontFamily: 'Inter', color: 'rgba(0, 0, 0, 0)', fill: 'none', svg: true })).toBe('16px Inter');
  });

  const pick = (over: Partial<FeedbackPick> = {}): FeedbackPick => ({
    words: '±18%',
    what: 'svg text',
    drawnBy: ['Across', 'PriceFunnel'],
    path: 'main › svg › text',
    under: 'Master process tree',
    box: { x: 856, y: 567, w: 31, h: 17 },
    window: { w: 1440, h: 900, scrollX: 0, scrollY: 0 },
    look: '11px DM Mono, #5b6059',
    ...over,
  });

  it('is named by its words, else by what it is', () => {
    expect(pickName(pick())).toBe('“±18%”');
    expect(pickName(pick({ words: '' }))).toBe('svg text');
  });

  it('is outlined where it is on the picture taken later, in 0..1 of the window, wherever the page was scrolled since', () => {
    const at = outlineIn(pick(), { w: 1440, h: 900, scrollX: 0, scrollY: 0 })!;
    expect(at.x).toBeCloseTo(856 / 1440);
    expect(at.y).toBeCloseTo(567 / 900);
    expect(at.w).toBeCloseTo(31 / 1440);
    // Picked, then the page scrolled down 300 before the picture: it sits 300 higher on it.
    expect(outlineIn(pick(), { w: 1440, h: 900, scrollX: 0, scrollY: 300 })!.y).toBeCloseTo(267 / 900);
    // Scrolled out of the window by then: listed, with no outline.
    expect(outlineIn(pick(), { w: 1440, h: 900, scrollX: 0, scrollY: 2000 })).toBeNull();
    // Half out at the top: cut to the window.
    const half = outlineIn(pick({ box: { x: 0, y: -10, w: 100, h: 40 } }), { w: 1000, h: 1000, scrollX: 0, scrollY: 0 })!;
    expect(half.y).toBe(0);
    expect(half.h).toBeCloseTo(0.03);
  });

  it('takes what the app says of a point over the element, where the page cannot say (a part of a 3D scene on a canvas)', () => {
    const canvas = pick({ words: '', what: 'canvas', drawnBy: ['JointScene'] });
    const said = withSaid(canvas, { words: 'Tie beam', what: 'member', box: { x: 10.4, y: 20.6, w: 30.2, h: 40.5 }, detail: { member: 'T1' } });
    expect(said).toMatchObject({ words: 'Tie beam', what: 'member', drawnBy: ['JointScene'], box: { x: 10, y: 21, w: 30, h: 41 }, detail: { member: 'T1' } });
    expect(withSaid(canvas, null)).toBe(canvas);
    expect(withSaid(canvas, { words: 'Post' }).box).toEqual(canvas.box);
  });
});
