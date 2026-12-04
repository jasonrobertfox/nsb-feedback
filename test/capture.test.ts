import { describe, expect, it } from 'vitest';
import { letGrow, type Frozen } from '../src/core/capture.ts';

/**
 * A report's picture shows the screen as it was (R2): a copied box whose text wraps in the copy grows with it instead
 * of spilling over the row under it, and never ends up smaller than it was on screen.
 */
const box = (over: Partial<Frozen> = {}): Frozen => ({ tag: 'p', display: 'block', overflowX: 'visible', overflowY: 'visible', height: '20px', minHeight: '0px', ...over });

describe('the picture of the screen', () => {
  it('lets a box of text grow, its height on screen its least', () => {
    expect(letGrow(box())).toEqual({ height: 'auto', 'block-size': 'auto', 'min-height': '20px', 'min-block-size': '20px' });
    expect(letGrow(box({ display: 'flex', height: '41.5px', minHeight: '44px' }))).toMatchObject({ height: 'auto', 'min-height': '44px' });
  });

  it('lets a grid’s rows, copied as pixels, size to what is in them again', () => {
    expect(letGrow(box({ tag: 'div', display: 'grid' }))).toMatchObject({ 'grid-template-rows': 'none' });
    expect(letGrow(box({ tag: 'div', display: 'flex' }))).not.toHaveProperty('grid-template-rows');
  });

  it('keeps the size of what scrolls or clips, of pictures and fields, and of boxes with no height to free', () => {
    expect(letGrow(box({ overflowY: 'auto' }))).toBeNull();
    expect(letGrow(box({ overflowX: 'hidden' }))).toBeNull();
    for (const tag of ['img', 'svg', 'canvas', 'input', 'textarea', 'select', 'video']) expect(letGrow(box({ tag }))).toBeNull();
    expect(letGrow(box({ tag: 'SPAN', display: 'inline' }))).toBeNull();
    expect(letGrow(box({ display: 'none' }))).toBeNull();
    expect(letGrow(box({ display: 'contents' }))).toBeNull();
    expect(letGrow(box({ height: 'auto' }))).toBeNull();
  });
});
