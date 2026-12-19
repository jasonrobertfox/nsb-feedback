import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { FeedbackPick } from '../src/core/report.ts';
import type { Picked } from '../src/react/Picker.tsx';
import { canSend, reportFrom, WritingColumn } from '../src/react/Writing.tsx';
import { DEFAULT_WORDS } from '../src/react/words.ts';

/**
 * The sheet asks one thing, the issue or idea, and nothing before it (Jason, 2026-12-18: "Just go right to what's the
 * issue, or what's your idea ... And then you can add commentary if you want"): that field first and the only one
 * Send waits on, then the parts picked, numbered, each with a comment of its own if the reporter writes one.
 */

const pick = (words: string, comment?: string): Picked => ({
  el: null,
  pick: {
    words,
    what: 'button',
    drawnBy: ['Toolbar'],
    path: 'main › button',
    under: 'Test page',
    box: { x: 10, y: 20, w: 30, h: 40 },
    window: { w: 1440, h: 900, scrollX: 0, scrollY: 0 },
    look: '14px Inter, #20231f',
    ...(comment === undefined ? {} : { comment }),
  } satisfies FeedbackPick,
});

const noop = () => {};
const column = (picks: Picked[], body = '', marked = false) =>
  renderToStaticMarkup(
    <WritingColumn
      words={DEFAULT_WORDS}
      picks={picks}
      about={null}
      body={body}
      onBody={noop}
      onComment={noop}
      onTakeOut={noop}
      onPickAgain={noop}
      marked={marked}
      hasPicture
      includeShot
      onIncludeShot={noop}
      sending={false}
      error={null}
      onSend={noop}
      large
    />,
  );

describe('the sheet', () => {
  it('asks the issue or idea first, then lists the parts picked, then the picture, then Send', () => {
    const html = column([pick('Save'), pick('Undo')]);
    expect(html).toContain('What’s the issue or idea?');
    expect(html).toContain('placeholder="What isn’t right, or what should it do? The first line becomes the title."');
    const field = html.indexOf('nsbf-words');
    const picked = html.indexOf('>Picked<');
    const picture = html.indexOf('Include the picture of the screen');
    expect(field).toBeGreaterThan(-1);
    expect(picked).toBeGreaterThan(field);
    expect(picture).toBeGreaterThan(picked);
    expect(html.indexOf('>Send<')).toBeGreaterThan(picture);
  });

  it('gives each part picked a comment of its own, if the reporter writes one', () => {
    const html = column([pick('Save'), pick('Undo')]);
    expect(html.match(/placeholder="A comment on this one, if you like"/g)).toHaveLength(2);
    expect(html).toContain('aria-label="Your comment on 1"');
    expect(html).toContain('aria-label="Your comment on 2"');
  });

  it('never asks whether it is a bug or a feature, and has no Back', () => {
    const html = column([pick('Save')]);
    for (const gone of ['Report bug', 'Request feature', 'What is it?', '>Back<']) expect(html).not.toContain(gone);
  });

  it('waits for the issue or idea alone before it sends', () => {
    expect(canSend('', false)).toBe(false);
    expect(canSend('  \n ', false)).toBe(false);
    expect(canSend('The total is wrong', false)).toBe(true);
    expect(canSend('The total is wrong', true)).toBe(false);
    // A comment on a picked part does not stand in for it.
    expect(column([pick('Save', 'This one')], '')).toMatch(/<button[^>]*disabled=""[^>]*>Send</);
  });
});

describe('the report a sheet sends', () => {
  const base = {
    body: '  The total is wrong \n',
    about: null,
    screen: '/test',
    context: { userAgent: 'Test', viewport: '1440x900', build: 'dev' },
    where: {},
    screenshot: null,
    annotated: false,
    attachments: [],
  };

  it('keeps the words trimmed and a pick’s comment only when written, and names no kind', () => {
    const r = reportFrom({ ...base, picks: [pick('Save', '  '), pick('Undo', ' Greyed out ')] });
    expect(r.body).toBe('The total is wrong');
    expect(r.picks[0]).not.toHaveProperty('comment');
    expect(r.picks[1]!.comment).toBe('Greyed out');
    expect(r).not.toHaveProperty('issueType');
  });

  it('goes back to the page to pick or draw more, the only place to point (Jason, 2026-12-19, A: the picture as drawn)', () => {
    expect(column([])).toContain('>Pick or draw on the page</button>');
    expect(column([pick('Save')])).toContain('>Pick or draw more</button>');
    expect(column([], '', true)).toContain('>Pick or draw more</button>');
    expect(column([pick('Save')])).not.toContain('Pick another');
  });
});
