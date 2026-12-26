/** Draws the wardrobe's leopard print as a seamless pixel tile: `node scripts/make-leopard.ts`. */
import { noise, Sprite } from '../shared/art/raster.ts';
import { savePng } from './png.ts';

const N = 96, CELLS = 8, size = N / CELLS;
const wrap = (d: number) => ((d + N * 1.5) % N) - N / 2;
const s = new Sprite(N, N);
const spots = Array.from({ length: CELLS * CELLS }, (_, i) => {
  const cx = i % CELLS, cy = Math.floor(i / CELLS), n = (k: number) => noise(cx, cy, k);
  return { x: (cx + 0.5 + (cy & 1 ? 0.5 : 0) + (n(1) - 0.5) * 0.35) * size, y: (cy + 0.5 + (n(2) - 0.5) * 0.35) * size, r: 3.3 + n(3) * 1.6, squash: 0.72 + n(4) * 0.4, turn: n(5) * 3.14, gap: n(6) * 6.28, seed: n(7) * 6.28, solid: n(8) < 0.16 };
});
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const shade = noise(x >> 2, y >> 2, 9);
  s.set(x, y, shade > 0.7 ? [240, 172, 84] : shade < 0.25 ? [230, 152, 62] : [236, 163, 72]);
  for (const p of spots) {
    const dx = wrap(x - p.x), dy = wrap(y - p.y), a = Math.atan2(dy, dx), t = a - p.turn;
    const d = Math.hypot(Math.cos(t), Math.sin(t) / p.squash) * Math.hypot(dx, dy);
    const r = p.solid ? p.r * 0.5 : p.r + Math.sin(a * 3 + p.seed) * 0.55;
    if (d > r) continue;
    // Real rosettes are broken rings: dark blotches around a tawny middle.
    const ring = r - (1.5 + Math.sin(a * 2 + p.seed) * 0.6);
    const open = Math.cos(a - p.gap) > 0.8 || Math.cos(a - p.gap - 2.5) > 0.93;
    if (p.solid || (d > ring && !open)) s.set(x, y, [58, 28, 18]);
    else if (d <= ring + 0.4) s.set(x, y, [189, 104, 38]);
  }
}
savePng(s, 'public/leopard.png', 2);
