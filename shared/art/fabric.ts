/** Turns a garment spec into paint: colours, prints and surface texture. */
import type { ItemSpec } from '../catalog.ts';
import { hexToLch, lchToRgb, ramp, rgbToHex, type Ramp } from './color.ts';
import { CX } from './body.ts';
import { noise, type Paint, type PatternFn } from './raster.ts';

const shift = (hex: string, dl: number, dc = 1) => {
  const c = hexToLch(hex);
  return rgbToHex(lchToRgb({ l: Math.max(0.12, Math.min(0.98, c.l + dl)), c: c.c * dc, h: c.h }));
};

/** Nearest jittered cell centre: the basis of spots, flowers and hearts. */
export function cell(x: number, y: number, size: number, jitter: number, seed: number) {
  let best = { d: 1e9, dx: 0, dy: 0, id: 0 };
  const gx = Math.floor(x / size), gy = Math.floor(y / size);
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = gx + i, cy = gy + j;
    const px = Math.round((cx + 0.5 + (cy & 1 ? 0.25 : -0.25) + (noise(cx, cy, seed) - 0.5) * jitter) * size);
    const py = Math.round((cy + 0.5 + (noise(cx, cy, seed + 1) - 0.5) * jitter) * size);
    const d = Math.hypot(x - px, y - py);
    if (d < best.d) best = { d, dx: x - px, dy: y - py, id: noise(cx, cy, seed + 2) };
  }
  return best;
}
const motif = (rows: string[]) => (dx: number, dy: number) => {
  const h = rows.length >> 1, w = rows[0]!.length >> 1;
  return Number(rows[dy + h]?.[dx + w] ?? 0) || 0;
};
const flower = motif(['01010', '11111', '01210', '11111', '01010']);
const heart = motif(['11011', '11111', '11111', '01110', '00100']);
const star = motif(['00100', '01110', '11111', '01110', '01010']);

const PATTERN: Record<ItemSpec['pattern'], PatternFn | undefined> = {
  solid: undefined,
  stripes: (_, y) => (y % 6 < 3 ? 0 : 1),
  pinstripe: (x) => (Math.abs(x - CX) % 5 === 2 ? 1 : 0),
  plaid: (x, y) => { const a = (x + 1) % 10, b = y % 10; return a === 7 || b === 7 ? 2 : (a < 4 ? 1 : 0) + (b < 4 ? 1 : 0) === 2 ? 1 : (a < 4 || b < 4) && (x + y) & 1 ? 1 : 0; },
  gingham: (x, y) => { const a = x % 6 < 3, b = y % 6 < 3; return a && b ? 1 : a || b ? ((x + y) & 1 ? 1 : 0) : 0; },
  polka: (x, y) => { const r = Math.floor(y / 5); const dx = (x + (r & 1 ? 4 : 0)) % 8, dy = y % 5; return dx < 2 && dy < 2 ? 1 : 0; },
  leopard: (x, y) => { const c = cell(x, y, 6, 0.8, 11); return c.d < 1.1 ? 2 : c.d < 2.6 && noise(x, y, 3) > 0.22 ? 1 : 0; },
  zebra: (x, y) => (Math.sin(y * 0.95 + Math.sin(x * 0.42) * 2.1 + Math.abs(x - CX) * 0.22) > 0.15 ? 0 : 1),
  cow: (x, y) => (cell(x, y, 11, 0.9, 4).d < 2.2 + noise(x >> 1, y >> 1, 6) * 2.4 ? 1 : 0),
  camo: (x, y) => { const v = Math.sin(x * 0.31 + Math.sin(y * 0.23) * 2) + Math.sin(y * 0.37 + Math.sin(x * 0.19) * 2.4); return v > 0.75 ? 1 : v < -0.75 ? 2 : 0; },
  floral: (x, y) => { const c = cell(x, y, 9, 0.5, 8); return flower(c.dx, c.dy); },
  hearts: (x, y) => { const c = cell(x, y, 9, 0.3, 2); return heart(c.dx, c.dy); },
  stars: (x, y) => { const c = cell(x, y, 9, 0.4, 5); return star(c.dx, c.dy); },
  tiedye: (x, y) => { const d = Math.hypot(x - CX, y - 112), a = Math.atan2(y - 112, x - CX); return [0, 1, 0, 2][Math.floor((d * 0.22 + a * 1.3 + 40) % 4)]!; },
};

function patternRamps(i: ItemSpec): Ramp[] {
  switch (i.pattern) {
    case 'leopard': return [ramp(i.color), ramp('#3a2320'), ramp(shift(i.color, -0.14, 1.15))];
    case 'zebra': case 'cow': return [ramp(i.color), ramp(i.accent)];
    case 'camo': return [ramp(i.color), ramp(shift(i.color, -0.16, 0.9)), ramp(shift(i.color, 0.14, 0.7))];
    case 'plaid': return [ramp(i.color), ramp(shift(i.color, -0.17)), ramp(i.accent)];
    case 'floral': return [ramp(i.color), ramp(i.accent), ramp('#f2c14e')];
    case 'tiedye': return [ramp(i.color), ramp(i.accent), ramp(shift(i.color, 0.12, 0.8))];
    default: return [ramp(i.color), ramp(i.accent)];
  }
}

export function fabric(i: ItemSpec): Paint {
  const p: Paint = { ramps: patternRamps(i) };
  if (PATTERN[i.pattern]) p.pattern = PATTERN[i.pattern]!;
  switch (i.finish) {
    case 'denim': p.texture = (x, y) => ((x + y * 2) % 4 === 0 ? 0.4 : 0) + (noise(x, y) > 0.86 ? 0.8 : 0); break;
    case 'leather': p.contrast = 1.6; break;
    case 'satin': p.contrast = 1.35; break;
    case 'knit': p.texture = (x, y) => (x % 3 === 0 ? -0.65 : y % 2 ? 0.25 : 0); break;
    case 'fluffy': p.fuzzy = true; p.texture = (x, y) => (noise(x, y, 2) - 0.5) * 2.4; break;
    case 'glitter': p.texture = (x, y) => { const n = noise(x, y, 9); return n > 0.88 ? 3 : n < 0.2 ? -1 : 0; }; break;
    case 'sheer': p.alpha = 0.55; break;
    default:
  }
  return p;
}
export const accentPaint = (i: ItemSpec): Paint => ({ ramps: [ramp(i.accent)] });
export { shift };
