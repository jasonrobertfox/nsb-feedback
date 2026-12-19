import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FeedbackPicker } from '../src/react/Picker.tsx';

/** The first bar, as it opens: Select pressed and first, then the four marks, Undo waiting for something drawn. */
describe('the first bar', () => {
  const noop = () => {};
  const bar = renderToStaticMarkup(<FeedbackPicker picks={[]} marks={[]} again={false} onChange={noop} onMarks={noop} onDone={noop} onCancel={noop} />);

  it('opens on Select, the tools after it in order, each a word as well as a picture', () => {
    const tools = [...bar.matchAll(/<button type="button" aria-pressed="(true|false)"[^>]*>.*?<\/svg>(\w+)<\/button>/g)].map((m) => [m[2], m[1]]);
    expect(tools).toEqual([
      ['Select', 'true'],
      ['Circle', 'false'],
      ['Box', 'false'],
      ['Arrow', 'false'],
      ['Pen', 'false'],
    ]);
  });

  it('holds Undo and Done back until something is picked or drawn, and offers Skip and Cancel', () => {
    expect(bar).toMatch(/<button type="button" disabled=""[^>]*>.*?<\/svg>Undo<\/button>/);
    expect(bar).toMatch(/<button type="button" disabled=""[^>]*class="nsbf-btn nsbf-btn-primary"[^>]*>Done<\/button>/);
    expect(bar).toContain('>Skip</button>');
    expect(bar).toContain('>Cancel</button>');
    expect(bar).toContain('Click the parts of the page this is about.');
  });
});
