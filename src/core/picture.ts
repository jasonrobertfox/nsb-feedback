import { markLines, type Mark } from './marks.ts';

/**
 * The picture of the screen a report carries, as it is sent: each pick outlined and numbered where it was on the
 * window, the reporter's marks over them, all in bengara, the ink a hand marks a drawing with (NSB style guide v2 §12).
 */

export const BENGARA = '#994f42';

/** A box in 0..1 of the picture. */
export type Box = { x: number; y: number; w: number; h: number };

/** A pick's number dot, as large on any picture as it reads on the page. */
export const dotRadius = (width: number) => Math.max(9, width / 130);

/** Burn the picks' numbered outlines and the marks into the picture that is sent, as a JPEG data URL. */
export async function burnIn(src: string, marks: Mark[], outlines: (Box | null)[]): Promise<string> {
  if (!marks.length && !outlines.some(Boolean)) return src;
  const img = new Image();
  img.src = src;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext('2d')!;
  g.drawImage(img, 0, 0);
  g.strokeStyle = BENGARA;
  g.lineWidth = Math.max(3, c.width / 250);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const r = dotRadius(c.width);
  outlines.forEach((o, i) => {
    if (!o) return;
    const [x, y] = [o.x * c.width, o.y * c.height];
    g.fillStyle = 'rgba(153,79,66,.08)';
    g.fillRect(x, y, o.w * c.width, o.h * c.height);
    g.strokeRect(x, y, o.w * c.width, o.h * c.height);
    g.fillStyle = BENGARA;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.font = `${Math.round(r * 1.15)}px 'DM Mono', monospace`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(i + 1), x, y);
  });
  for (const m of marks) {
    for (const line of markLines(m, c.width, c.height)) {
      g.beginPath();
      line.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    }
  }
  return c.toDataURL('image/jpeg', 0.85);
}
