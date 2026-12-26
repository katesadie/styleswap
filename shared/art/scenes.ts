/** Pixel backdrops for photos and the dressing room. */
import { noise, Sprite } from './raster.ts';
import { hexToRgb, type RGB } from './color.ts';

export const SCENE_IDS = ['bedroom', 'mall', 'party', 'beach', 'booth'] as const;
export type SceneId = (typeof SCENE_IDS)[number];
export const SCENE_LABEL: Record<SceneId, string> = { bedroom: 'Bedroom', mall: 'The mall', party: 'Party', beach: 'Beach', booth: 'Photo booth' };

export function drawScene(id: SceneId, w: number, h: number): Sprite {
  const s = new Sprite(w, h);
  const rect = (x: number, y: number, rw: number, rh: number, c: string) => { const k = hexToRgb(c); for (let j = Math.max(0, Math.round(y)); j < Math.min(h, y + rh); j++) for (let i = Math.max(0, Math.round(x)); i < Math.min(w, x + rw); i++) s.set(i, j, k); };
  const fill = (f: (x: number, y: number) => string | RGB | null, y0 = 0, y1 = h) => { for (let y = Math.round(y0); y < Math.round(y1); y++) for (let x = 0; x < w; x++) { const c = f(x, y); if (c) s.set(x, y, typeof c === 'string' ? hexToRgb(c) : c); } };
  const disc = (cx: number, cy: number, r: number, c: string) => { const k = hexToRgb(c); for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if (Math.hypot(x - cx, y - cy) <= r) s.set(x, y, k); };
  const star = (cx: number, cy: number, c: string) => { rect(cx - 2, cy, 5, 1, c); rect(cx, cy - 2, 1, 5, c); };
  const dither = (x: number, y: number, t: number) => t * 4 > [0.5, 2.5, 3.5, 1.5][(y % 2) * 2 + (x % 2)]!;
  const floor = Math.round(h * 0.8);

  if (id === 'bedroom') {
    fill((x) => (x % 24 < 12 ? '#ffd0e4' : '#ffdcea'), 0, floor);
    rect(0, floor - 9, w, 9, '#fff5fa'); rect(0, floor - 10, w, 1, '#e79cc0');
    fill((x, y) => ((y - floor) % 12 === 0 || (x + Math.floor((y - floor) / 12) * 37) % 74 === 0 ? '#c99668' : '#deb184'), floor);
    // Window with evening clouds
    const wx = Math.round(w * 0.06), wy = Math.round(h * 0.12);
    rect(wx - 5, wy - 5, 80, 94, '#e58fb8'); rect(wx - 3, wy - 3, 76, 90, '#fff5fa'); rect(wx, wy, 70, 84, '#a9d9f5');
    for (const [cx, cy, r] of [[18, 26, 7], [27, 23, 9], [37, 27, 7], [48, 58, 6], [57, 55, 8]] as const) disc(wx + cx, wy + cy, r, '#ffffff');
    rect(wx + 33, wy, 4, 84, '#fff5fa'); rect(wx, wy + 40, 70, 4, '#fff5fa');
    // Posters, fairy lights and a dresser
    const px = Math.round(w * 0.72);
    rect(px, h * 0.14, 38, 50, '#8b5fc0'); rect(px + 3, h * 0.14 + 3, 32, 44, '#c9aee8'); disc(px + 19, h * 0.14 + 22, 10, '#ee5fa5'); star(px + 19, Math.round(h * 0.14 + 22), '#ffffff');
    rect(px + 48, h * 0.2, 30, 38, '#b7d43a'); rect(px + 51, h * 0.2 + 3, 24, 32, '#fffbd6'); disc(px + 63, h * 0.2 + 18, 7, '#4f8fd8');
    for (let x = 0; x < w; x += 12) { const y = 8 + Math.sin(x / 26) * 5; rect(x, y, 12, 1, '#a5497a'); disc(x + 6, y + 4, 2, ['#f7d44c', '#45c0c4', '#ee5fa5'][(x / 12) % 3]!); }
    rect(w * 0.76, floor - 46, 92, 58, '#a5497a'); rect(w * 0.76 + 2, floor - 44, 92, 54, '#ff9fcb'); for (const y of [-40, -22, -4]) { rect(w * 0.76 + 6, floor + y, 92, 14, '#ffc4de'); disc(w * 0.76 + 34, floor + y + 7, 2, '#a5497a'); }
    const k = w / 2, ry = (h - floor) * 0.42; fill((x, y) => { const d = ((x - k) / (w * 0.42)) ** 2 + ((y - floor - (h - floor) * 0.5) / ry) ** 2; return d > 1 ? null : Math.sin(x * 0.22 + Math.sin(y * 0.4) * 1.5) > 0.1 ? '#fff5fa' : '#3a2f48'; }, floor);
  } else if (id === 'mall') {
    fill((_, y) => (y < floor * 0.14 ? '#e6f4fa' : '#d5e4ee'), 0, floor);
    const shop = w / 3;
    for (let n = 0; n < 3; n++) {
      const x = n * shop, c = ['#ee5fa5', '#45c0c4', '#b7d43a'][n]!, d = ['#ffd3e6', '#cff3f2', '#eef7c4'][n]!;
      rect(x + 6, h * 0.12, shop - 12, floor - h * 0.12, '#6b7f94'); rect(x + 9, h * 0.13, shop - 18, 26, c);
      rect(x + 9, h * 0.13 + 30, shop - 18, floor - h * 0.13 - 34, d);
      for (let i = 0; i < 4; i++) star(Math.round(x + 24 + i * ((shop - 48) / 3)), Math.round(h * 0.13 + 13), '#ffffff');
      for (let i = 0; i < 3; i++) { const hx = x + 20 + i * ((shop - 40) / 2.5), col = ['#8b5fc0', '#f0863c', '#4f8fd8'][(i + n) % 3]!; rect(hx - 8, h * 0.38, 20, 1, '#6b7f94'); rect(hx - 6, h * 0.39, 16, 22, col); rect(hx - 10, h * 0.39, 5, 9, col); rect(hx + 9, h * 0.39, 5, 9, col); }
    }
    fill((x, y) => ((Math.floor(x / 22) + Math.floor((y - floor) / 11)) % 2 ? '#fdf6fb' : '#f3cfe0'), floor);
  } else if (id === 'party') {
    fill((x, y) => { const t = y / floor; const band = Math.floor(t * 3 + (dither(x, y, (t * 3) % 1) ? 1 : 0)); return ['#2b1650', '#4a1f78', '#7a2a94', '#ad3a9e'][Math.min(3, band)]!; }, 0, floor);
    for (const [x0, slope, c] of [[0.2, 0.35, [255, 110, 190]], [0.5, -0.2, [110, 220, 255]], [0.8, -0.45, [200, 240, 90]]] as [number, number, RGB][])
      for (let y = 0; y < floor; y++) { const c0 = x0 * w + y * slope, r = 4 + y * 0.14; for (let x = Math.floor(c0 - r); x < c0 + r; x++) if ((x + y) & 1) s.set(x, y, c, 0.32); }
    const bx = w / 2, by = 30; rect(bx, 0, 1, 14, '#d9dbe6');
    for (let y = -17; y <= 17; y++) for (let x = -17; x <= 17; x++) if (Math.hypot(x, y) <= 17) s.set(Math.round(bx + x), by + y, hexToRgb(x % 5 === 0 || y % 5 === 0 ? '#6b7394' : noise(Math.floor(x / 5), Math.floor(y / 5)) > 0.55 ? '#ffffff' : '#b5bfe0'));
    for (let i = 0; i < 60; i++) { const x = noise(i, 1) * w, y = noise(i, 2) * floor; rect(x, y, 2, 3, ['#f7d44c', '#ff8cc6', '#8ff0f0', '#c8f06a'][i % 4]!); }
    fill((x, y) => { const c = Math.floor((x - w / 2) / (18 + (y - floor) * 0.35) + 100) + Math.floor((y - floor) / 10); return ['#ee5fa5', '#8b5fc0', '#45c0c4', '#f7d44c'][((c % 4) + 4) % 4]!; }, floor);
    fill((x, y) => ((x + y) % 2 ? '#2b1650' : null), floor, floor + 3);
  } else if (id === 'beach') {
    const sea = Math.round(h * 0.5), sand = Math.round(h * 0.72);
    fill((x, y) => { const t = y / sea; const b = Math.floor(t * 3 + (dither(x, y, (t * 3) % 1) ? 1 : 0)); return ['#7cc8f2', '#a7dcf5', '#ffd9c4', '#ffc0b0'][Math.min(3, b)]!; }, 0, sea);
    disc(w * 0.76, h * 0.26, 20, '#fff2b0'); disc(w * 0.76, h * 0.26, 16, '#ffe06a');
    for (const [x, y] of [[0.15, 0.15], [0.45, 0.1]] as const) for (const [d, e, r] of [[0, 0, 9], [11, -4, 11], [24, 0, 9]] as const) disc(w * x + d, h * y + e, r, '#ffffff');
    fill((x, y) => (Math.sin(x * 0.12 + y * 1.7) > 0.86 ? '#d8f6fa' : y < sea + 14 ? '#3fa9c9' : '#58c4d4'), sea, sand);
    fill((x, y) => (y < sand + 4 + Math.sin(x * 0.07) * 3 ? '#fffaf0' : noise(x, y) > 0.93 ? '#dfb878' : '#f7dca6'), sand);
    for (let y = Math.round(h * 0.2); y < sand + 16; y++) { const x = w * 0.09 + Math.sin(y / 70) * 9; rect(x, y, 8, 1, y % 7 < 2 ? '#7a4a2e' : '#a5683f'); }
    const top = [w * 0.09 + 6, h * 0.2] as const;
    for (const a of [-2.7, -2.1, -1.2, -0.5, 0.1, 0.6, 2.6, 3.1]) for (let t = 0; t < 48; t++) { const x = top[0] + Math.cos(a) * t, y = top[1] + Math.sin(a) * t * 0.55 + (t * t) / 75; rect(x, y, 3, 6 - t / 10, t % 5 === 0 ? '#2f7a48' : '#4fa85e'); }
  } else {
    fill((x) => { const f = Math.sin((x / 9) * Math.PI); return f > 0.55 ? '#e8508f' : f > -0.1 ? '#d63a7f' : f > -0.7 ? '#b82a6a' : '#931c54'; });
    rect(0, 0, w, 10, '#7d1546'); fill((x, y) => (y < 10 + 6 * Math.abs(Math.sin((x / 18) * Math.PI)) ? '#f7d44c' : null), 10, 17);
    fill((x, y) => ((x + y) % 2 ? '#7d1546' : null), h - 8);
  }
  return s;
}
