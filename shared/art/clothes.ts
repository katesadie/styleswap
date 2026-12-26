/** Every garment, drawn from its spec and the wearer's body. */
import type { ItemSpec } from '../catalog.ts';
import { armMask, CX, footMask, legMask, SIDES, torsoMask, Y, type Body, type Side } from './body.ts';
import { ramp } from './color.ts';
import { accentPaint, fabric, shift } from './fabric.ts';
import { ellipse, line, Mask, paint, poly, spans, stamp, type Paint, type Pt, type Sprite } from './raster.ts';

type Fold = { mask: Mask; by: number };
const rect = (x0: number, y0: number, x1: number, y1: number) => spans(y0, y1, () => [x0, x1]);
const both = (m: Mask) => m.or(m.mirror(CX));
const withFolds = (p: Paint, folds: Fold[]): Paint => ({ ...p, folds: [...(p.folds ?? []), ...folds] });

export const GRAPHIC: Record<Exclude<ItemSpec['graphic'], 'none'>, string[]> = {
  star: ['....#....', '....#....', '...###...', '#########', '.#######.', '..#####..', '..#####..', '.##...##.', '.#.....#.'],
  heart: ['.##...##.', '####.####', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'],
  butterfly: ['##.....##', '###.#.###', '####o####', '.###o###.', '..##o##..', '.###o###.', '.##.o.##.', '.#.....#.'],
  cherry: ['....oo...', '...o.o...', '..o...o..', '..o....o.', '.##...##.', '####.####', '####.####', '.##...##.'],
  flower: ['..##.##..', '.#######.', '.###o###.', '..#ooo#..', '.###o###.', '.#######.', '..##.##..'],
  skull: ['.#######.', '#########', '#..###..#', '#..###..#', '####.####', '.#######.', '..#.#.#..', '..#####..'],
  lightning: ['....###..', '...###...', '..###....', '.#######.', '....###..', '...##....', '..##.....', '..#......'],
  number: ['.##..###.', '###..#.#.', '.##....#.', '.##...##.', '.##....#.', '.##..#.#.', '####.###.'],
};
function drawGraphic(s: Sprite, i: ItemSpec, cx: number, cy: number) {
  if (i.graphic === 'none') return;
  const g = GRAPHIC[i.graphic], a = ramp(i.accent), second = i.graphic === 'cherry' ? ramp('#4f8f4a')[3]! : ramp(shift(i.accent, -0.25))[4]!;
  stamp(s, g, cx - (g[0]!.length >> 1), cy - (g.length >> 1), { '#': a[4]!, o: second });
}

/* ---------- Tops ---------- */
const TOP_END = { mini: 113, short: 122, regular: 135, long: 150 } as const;

function torsoWidth(b: Body, fit: ItemSpec['fit']) {
  const s = b.shape;
  return (y: number) => {
    const t = b.torso(y);
    if (fit === 'tight') return t + 0.9;
    if (y < Y.bust) return t + (fit === 'baggy' ? 2 : 1.2);
    if (fit === 'baggy') return Math.max(s.bust + 3.2, s.hip + 0.8, t + 1.6);
    return Math.max(t * 0.55 + s.bust * 0.45 + 1.6, t + 1.2);
  };
}

function neckCut(kind: ItemSpec['neckline']): Mask {
  switch (kind) {
    case 'v': return poly([[66, 78, 1], [84, 78, 1], [82, 86, 1], [75, 99, 1], [68, 86, 1]]);
    case 'scoop': return ellipse(CX, 83, 9, 11);
    case 'square': return rect(66, 78, 84, 95);
    case 'collar': return poly([[69, 78, 1], [81, 78, 1], [75, 91, 1]]);
    case 'high': return new Mask();
    default: return ellipse(CX, 81, 8, 6.5);
  }
}

function bodice(b: Body, i: ItemSpec, y1: number): Mask {
  const w = torsoWidth(b, i.fit);
  const bare = i.sleeve === 'none';
  const n = i.neckline;
  const full = spans(82, y1, (y) => {
    // Armholes run straight up from the armpit, so the side is one clean line.
    const k = bare && y < Y.armpit ? Math.min(w(y), w(Y.armpit)) - (Y.armpit - y) * 0.16 : w(y);
    return [CX - k, CX + k];
  });
  if (n === 'strapless' || n === 'strap' || n === 'offshoulder') {
    const curveTop = poly([[40, 95.5, 1], [CX - 9, 94.5], [CX, 95.5], [CX + 9, 94.5], [110, 95.5, 1], [110, 200, 1], [40, 200, 1]]);
    return full.and(curveTop);
  }
  if (n === 'halter') return full.and(poly([[70, 76, 1], [80, 76, 1], [82, 86], [90, 96, 1], [110, 99, 1], [110, 200, 1], [40, 200, 1], [40, 99, 1], [60, 96, 1], [68, 86]])).or(rect(70, 78, 80, 84)).minus(poly([[73, 76, 1], [77, 76, 1], [75.5, 92, 1], [74.5, 92, 1]]));
  if (n === 'high') return full.or(spans(76, 86, (y) => { const k = 6.4 + Math.max(0, y - 80) * 0.8; return [CX - k, CX + k]; }));
  return full.minus(neckCut(n));
}

const SLEEVE_END = { none: 0, short: 106, puff: 104, elbow: 119, long: 149, bell: 147 } as const;

function sleeve(b: Body, side: Side, i: ItemSpec): Mask {
  const end = SLEEVE_END[i.sleeve];
  const base = i.fit === 'tight' ? 0.9 : i.fit === 'baggy' ? 2.6 : 1.5;
  return armMask(b, side, Y.shoulder - 1, end, (y) => {
    if (i.sleeve === 'puff') return 1 + Math.sin(((y - 84) / 20) * Math.PI) * 4;
    if (i.sleeve === 'bell') return y > 118 ? base + (y - 118) * 0.19 : base;
    if (i.sleeve === 'short') return base + 0.8;
    return base + (i.fit === 'baggy' && y > 136 && y < 145 ? 0.8 : 0);
  });
}

function creases(b: Body, i: ItemSpec, y1: number): Fold[] {
  const f: Fold[] = [];
  if (y1 > 121 && i.neckline !== 'square') {
    f.push({ mask: line([[CX - b.torso(120) - 1, 119], [CX - 4, 122]]), by: -0.8 });
    f.push({ mask: line([[CX + b.torso(124) + 1, 122], [CX + 3, 126]]), by: -0.8 });
  }
  f.push({ mask: rect(30, y1 - 3, 120, y1 - 2), by: -0.8 });
  return f;
}

function lace(s: Sprite, m: Mask, i: ItemSpec, y: number) {
  const r = ramp(i.accent);
  m.each((x, yy) => { if (yy === y || (yy === y + 1 && x % 3 !== 0) || (yy === y - 1 && x % 3 === 1)) s.set(x, yy, r[yy === y + 1 ? 3 : 5]!); });
}

function drawTop(s: Sprite, i: ItemSpec, b: Body, y1 = TOP_END[i.length] as number) {
  const p = fabric(i);
  const cuffs: Fold[] = i.sleeve === 'long' ? [{ mask: rect(0, 145, 150, 146), by: -1.2 }] : [];
  if (i.sleeve !== 'none') for (const side of SIDES) {
    const m = i.neckline === 'offshoulder' ? sleeve(b, side, i).and(rect(0, 92, 150, 200)) : sleeve(b, side, i);
    const elbow = CX + side * b.arm(118).c;
    const bent = side > 0 && b.bent;
    paint(s, m, bent ? p : withFolds(p, [...cuffs, { mask: line([[elbow - 4, 117], [elbow + 1, 119.5]]), by: -1 }, { mask: line([[elbow + 4, 121], [elbow - 1, 123]]), by: -0.8 }]));
    if (i.trim && !bent) lace(s, m, i, SLEEVE_END[i.sleeve] - 3);
  }
  const m = bodice(b, i, y1);
  if (i.neckline === 'strap') for (const side of SIDES) paint(s, line([[CX + side * 9, 84], [CX + side * 9.6, 96]], 2), { ...p, outlineTone: 2, pattern: undefined as never });
  paint(s, m, withFolds(p, creases(b, i, y1)));
  if (i.neckline === 'offshoulder') {
    const w = b.arm(94).c + b.arm(94).r + 1.5;
    paint(s, poly([[CX - w, 92, 1], [CX, 95], [CX + w, 92, 1], [CX + w + 0.6, 101, 1], [CX + 8, 104], [CX, 103], [CX - 8, 104], [CX - w - 0.6, 101, 1]]), withFolds(p, [-14, -6, 5, 13].map((d) => ({ mask: line([[CX + d, 95], [CX + d, 103]]), by: -1 }))));
  }
  const neck = i.neckline;
  if (neck === 'crew' || neck === 'scoop' || neck === 'v') {
    // Ribbed neckband, in the accent colour for ringer tees.
    const cut = neckCut(neck);
    const band = cut.grow().minus(cut).and(rect(60, 84, 90, 105));
    const r = ramp(i.trim ? i.accent : i.color);
    band.each((x, y) => s.set(x, y, r[i.trim ? 4 : 2]!));
  }
  if (neck === 'high') paint(s, spans(76, 84, () => [CX - 6.6, CX + 6.6]), withFolds(p, [{ mask: rect(60, 80, 90, 81), by: -1.2 }]));
  if (i.trim && (neck === 'strap' || neck === 'strapless')) lace(s, m, i, 97);
  if (i.trim) lace(s, m, i, y1 - 2);
  if (i.graphic !== 'none' && i.type !== 'corset') drawGraphic(s, i, CX, neck === 'v' ? 108 : 105);
  const dark = ramp(i.color)[1]!, btn = ramp(i.accent);
  if (i.type === 'shirt' || i.type === 'polo') {
    const end = i.type === 'polo' ? 101 : y1 - 1;
    for (let y = 91; y < end; y++) s.set(CX, y, dark);
    for (let y = 94; y < end - 1; y += i.type === 'polo' ? 4 : 8) { s.set(CX - 2, y, btn[1]!); s.set(CX - 2, y - 1, btn[4]!); }
    drawCollar(s, p);
  }
  if (i.type === 'corset') {
    for (const d of [-9, -4.5, 4.5, 9]) line([[CX + d, 97], [CX + d * 0.75, y1 - 2]]).each((x, y) => s.set(x, y, dark));
    for (let y = 98; y < y1 - 2; y += 3) { s.set(CX - 2, y, btn[4]!); s.set(CX + 1, y, btn[4]!); s.set(CX - 1, y + 1, btn[4]!); s.set(CX, y + 1, btn[4]!); }
  }
  if (i.type === 'hoodie') drawHoodFront(s, i, p, y1);
}

function drawCollar(s: Sprite, p: Paint, size = 1) {
  const flap = poly([[69, 80, 1], [75, 89, 1], [70, 93 + size, 1], [64, 84, 1]]);
  paint(s, both(flap), { ...p, contrast: 0.4 });
}

function drawHoodFront(s: Sprite, i: ItemSpec, p: Paint, y1: number) {
  paint(s, both(poly([[64, 80, 1], [69, 79], [74, 88], [75, 92, 1], [69, 91], [62, 86]])), p);
  const r = ramp(i.accent);
  for (let y = 90; y < 101; y++) { s.set(71, y, r[y > 98 ? 1 : 4]!); s.set(78, y, r[y > 98 ? 1 : 4]!); }
  if (i.type === 'hoodie' && y1 > 125) {
    const d = ramp(i.color)[1]!;
    line([[64, y1 - 4], [66, y1 - 14], [84, y1 - 14], [86, y1 - 4]].map((q) => [...q, 1] as Pt)).each((x, y) => s.set(x, y, d));
  }
}
export function drawHoodBack(s: Sprite, i: ItemSpec) {
  if (i.type === 'hoodie' || i.type === 'ziphoodie') paint(s, poly([[56, 84, 1], [57, 72], [75, 66], [93, 72], [94, 84, 1]]), fabric(i));
}

/* ---------- Bottoms ---------- */
const PANTS_END = { mini: 164, short: 205, regular: 238, long: 270 } as const;

function pantLegs(b: Body, i: ItemSpec, y1: number): Mask {
  const width = (y: number) => {
    const { c, r } = b.leg(y);
    const t = b.shape.thigh;
    let c2 = c, r2 = r + 0.9;
    if (i.fit === 'regular') r2 = Math.max(r + 1.5, t * 0.78);
    if (i.fit === 'baggy') { r2 = Math.max(r + 2, t + 1.2); const open = Math.max(0, Math.min(2.4, (y - 185) * 0.05)); c2 = Math.max(c, r2 + open); if (i.type === 'joggers' && y > 244) { const k = Math.min(1, (y - 244) / 14); r2 += (5.4 - r2) * k; c2 += (8 - c2) * k; } }
    if (i.fit === 'flare') { r2 = r + 0.9 + Math.max(0, y - 200) * 0.095; c2 = Math.max(c, r2 + 0.2); }
    return { c: c2, r: r2 };
  };
  let m = torsoMask(b, 129, Y.crotch + 4, 1);
  for (const side of SIDES) m = m.or(spans(Y.crotch - 2, y1, (y) => { const { c, r } = width(y); const a = CX + side * c; return side < 0 ? [a - r, Math.min(CX, a + r)] : [Math.max(CX, a - r), a + r]; }));
  return m;
}

export function drawPants(s: Sprite, i: ItemSpec, b: Body, bib = false, stopAt = 999) {
  let y1: number = PANTS_END[i.length];
  if (i.type === 'shorts') y1 = { mini: 163, short: 176, regular: 190, long: 207 }[i.length];
  if (i.type === 'leggings') y1 = Math.min(y1, 262);
  y1 = Math.min(y1, stopAt);
  const p = fabric(i);
  const m = pantLegs(b, i, y1);
  const folds: Fold[] = [
    { mask: rect(CX, 141, CX + 1, y1), by: -3 },
    { mask: rect(40, y1 - 3, 110, y1 - 2), by: -1 },
  ];
  for (const side of SIDES) {
    const kx = CX + side * b.leg(205).c;
    if (y1 > 210 && i.fit !== 'tight') for (const [dy, l] of [[0, 4], [5, 3], [46, 4], [52, 5]] as const) folds.push({ mask: line([[kx + side * 6, 200 + dy], [kx + side * 6 - side * l * 1.6, 203 + dy]]), by: -1 });
    folds.push({ mask: line([[CX + side * 3, 146], [CX + side * 9, 143]]), by: -0.9 });
    if (i.finish === 'denim') folds.push({ mask: ellipse(CX + side * b.leg(170).c - 1, 175, 3, 17), by: 0.8 });
  }
  paint(s, m, { ...withFolds(p, folds), split: CX });
  const r = ramp(i.color), stitch = i.finish === 'denim' ? ramp('#c98f4a') : r;
  const inside = (x: number, y: number) => m.has(x - 1, y) && m.has(x + 1, y);
  if (!bib) for (let x = 40; x < 110; x++) if (inside(x, 133)) { s.set(x, 133, r[1]!); }
  if (i.type !== 'leggings' && i.type !== 'joggers') {
    line([[CX, 134], [CX, 141]]).each((x, y) => s.set(x, y, r[1]!));
    if (!bib) { s.set(CX, 131, ramp('#f2d9a0')[5]!); s.set(CX - 1, 131, ramp('#f2d9a0')[2]!); }
    const h = b.torso(136);
    both(line([[CX + h * 0.45, 134], [CX + h * 0.62, 139], [CX + h + 1, 140.5]])).each((x, y) => { if (inside(x, y)) s.set(x, y, stitch[i.finish === 'denim' ? 4 : 1]!); });
  }
  if (i.type === 'cargos') for (const side of SIDES) {
    const y = y1 > 200 ? 184 : 150, leg = b.leg(y);
    const x = CX + side * (Math.max(leg.c, b.shape.thigh + 1.6) + 3.5);
    const pocket = rect(x - 4.5, y, x + 4.5, y + 15).and(m.grow());
    paint(s, pocket, withFolds(p, [{ mask: rect(0, y + 4, 150, y + 5), by: -2 }]));
  }
  if (i.type === 'joggers') {
    const a = ramp(i.accent);
    m.each((x, y) => { if (y < 133 || y > y1 - 3) return; const edge = x < CX ? !m.has(x - 4, y) && m.has(x - 1, y) : !m.has(x + 4, y) && m.has(x + 1, y); if (edge) s.set(x, y, a[x < CX ? 5 : 3]!); });
    s.set(CX - 2, 134, a[5]!); s.set(CX - 2, 135, a[5]!); s.set(CX + 1, 134, a[5]!); s.set(CX + 1, 135, a[5]!); s.set(CX + 1, 136, a[4]!);
  }
  if (i.trim) lace(s, m, i, y1 - 2);
  drawGraphic(s, i, CX - Math.round(b.leg(165).c), y1 > 180 ? 168 : 153);
}

const SKIRT_END = { mini: 166, short: 182, regular: 210, long: 260 } as const;
function skirtMask(b: Body, i: ItemSpec, y0: number, y1: number): Mask {
  const hip = b.shape.hip;
  const flare = i.cut === 'pencil' ? -0.035 : (i.cut === 'pleated' ? 0.34 : i.cut === 'ruffle' ? 0.3 : 0.2) * (y1 > 200 ? 0.5 : 1);
  return spans(y0, y1, (y) => {
    let w = y < Y.hip ? b.torso(y) + 1.2 + (i.cut === 'pencil' ? 0 : Math.max(0, y - y0) * 0.06) : hip + 1.4 + (y - Y.hip) * flare;
    if (i.cut === 'ruffle') { const tier = (y1 - Y.hip) / 3; w += (((y - Y.hip + tier * 9) % tier) / tier) * 1.8; }
    if (i.cut === 'pencil') w = Math.max(w, b.leg(y).c + b.leg(y).r + 1);
    return [CX - w, CX + w];
  });
}
function skirtFolds(b: Body, i: ItemSpec, y0: number, y1: number): Fold[] {
  const f: Fold[] = [{ mask: rect(20, y1 - 3, 130, y1 - 2), by: -0.7 }];
  const spread = (d: number, by: number, from: number) => f.push({ mask: line([[CX + d * b.torso(y0 + 6) * 0.95, from], [CX + d * (b.shape.hip + (y1 - 141) * 0.22), y1 - 1]]), by });
  if (i.cut === 'pleated') for (let k = -5; k <= 5; k++) { spread(k / 5.6, -2, y0 + 7); spread((k + 0.35) / 5.6, 0.8, y0 + 7); }
  else if (i.cut === 'ruffle') { const t = (y1 - Y.hip) / 3; for (const n of [0, 1, 2]) f.push({ mask: rect(20, Y.hip + n * t - 1, 130, Y.hip + n * t), by: -3 }); for (let k = -4; k <= 4; k++) spread(k / 4.6, -0.9, Y.hip); }
  else if (i.cut === 'aline') for (const k of [-0.7, -0.25, 0.3, 0.72]) spread(k, -0.9, Y.hip + 4);
  return f;
}
function drawSkirt(s: Sprite, i: ItemSpec, b: Body) {
  const y1 = SKIRT_END[i.length], m = skirtMask(b, i, 129, y1);
  paint(s, m, withFolds(fabric(i), [...skirtFolds(b, i, 129, y1), { mask: rect(20, 133, 130, 134), by: -2 }]));
  if (i.finish === 'denim') both(line([[CX + 8, 135], [CX + 10, 139], [CX + b.shape.hip, 141]])).each((x, y) => { if (m.has(x + 1, y) && m.has(x - 1, y)) s.set(x, y, ramp('#c98f4a')[4]!); });
  if (i.trim) lace(s, m, i, y1 - 2);
  drawGraphic(s, i, CX - 9, Math.min(y1 - 10, 152));
}

function drawDress(s: Sprite, i: ItemSpec, b: Body, stopAt = 999) {
  if (i.type === 'jumpsuit') { drawPants(s, { ...i, trim: false, graphic: 'none' }, b, true, stopAt); drawTop(s, { ...i, trim: false }, b, 131); return; }
  if (i.type === 'dungarees') {
    drawPants(s, { ...i, graphic: 'none', trim: false }, b, true, stopAt);
    const p = fabric(i);
    for (const side of SIDES) paint(s, line([[CX + side * 10, 84], [CX + side * 8.5, 104]], 3), p);
    paint(s, poly([[CX - 10, 101, 1], [CX + 10, 101, 1], [CX + 11, 118], [CX + b.torso(131) + 1, 133, 1], [CX - b.torso(131) - 1, 133, 1], [CX - 11, 118]]), withFolds(p, [{ mask: rect(0, 104, 150, 105), by: -1.5 }]));
    paint(s, rect(CX - 6, 109, CX + 6, 119), p);
    for (const side of SIDES) { const x = side < 0 ? CX - 9 : CX + 8; s.set(x, 103, ramp('#f2d9a0')[5]!); s.set(x, 104, ramp('#f2d9a0')[2]!); }
    if (i.graphic !== 'none') drawGraphic(s, i, CX, 114);
    return;
  }
  const y1 = SKIRT_END[i.length];
  const top = { ...i, length: 'regular' as const };
  const skirt = skirtMask(b, i, 122, y1);
  paint(s, skirt, withFolds(fabric(i), skirtFolds(b, i, 122, y1)));
  drawTop(s, { ...top, trim: false }, b, 124);
  if (i.fit !== 'tight') { const r = ramp(i.trim ? i.accent : i.color); bodice(b, i, 125).and(rect(0, 121, 150, 124)).each((x, y) => s.set(x, y, r[y === 121 || y === 123 ? 1 : 4]!)); }
  if (i.trim) { lace(s, skirt, i, y1 - 2); if (i.neckline === 'strap' || i.neckline === 'strapless') lace(s, bodice(b, i, 124), i, 97); }
}

/* ---------- Jackets ---------- */
function drawOuter(s: Sprite, i: ItemSpec, b: Body) {
  const y1 = i.type === 'coat' ? { mini: 150, short: 168, regular: 196, long: 222 }[i.length] : { mini: 116, short: 126, regular: 139, long: 160 }[i.length];
  const p = fabric(i);
  const spec = { ...i, fit: i.fit === 'tight' ? ('regular' as const) : i.fit };
  const closed = i.type === 'puffer';
  const quilt: Fold[] = i.type === 'puffer' ? Array.from({ length: 9 }, (_, k) => [{ mask: rect(0, 92 + k * 8, 150, 93 + k * 8), by: -2 }, { mask: rect(0, 94 + k * 8, 150, 95 + k * 8), by: 0.8 }]).flat() : [];
  if (i.sleeve !== 'none') for (const side of SIDES) {
    const puff = i.type === 'puffer' ? 1.6 : 0.8;
    const m = armMask(b, side, Y.shoulder - 2, SLEEVE_END[i.sleeve], (y) => puff + (spec.fit === 'baggy' ? 2.4 : 1.4) + (i.type === 'puffer' ? Math.abs(Math.sin(((y - 92) / 8) * Math.PI)) * 0.9 : 0) + (i.sleeve === 'bell' && y > 118 ? (y - 118) * 0.18 : 0));
    const ex = CX + side * b.arm(118).c;
    paint(s, m, side > 0 && b.bent ? p : withFolds(p, [...quilt, { mask: rect(0, 143, 150, 144), by: -1.5 }, { mask: line([[ex - 5, 116], [ex + 1, 119]]), by: -1 }, { mask: line([[ex + 5, 121], [ex - 1, 124]]), by: -1 }]));
    if (i.trim) paint(s, armMask(b, side, SLEEVE_END[i.sleeve] - 6, SLEEVE_END[i.sleeve] + 1, puff + 2.6).grow(), { ...accentPaint(i), fuzzy: true, outlineTone: 2 });
  }
  const w0 = torsoWidth(b, spec.fit);
  const w = (y: number) => w0(y) + 1.4 + (i.type === 'coat' && y > Y.waist ? (y - Y.waist) * 0.07 : 0);
  const gap = (y: number) => (closed ? 0 : i.type === 'ziphoodie' ? 3 + Math.max(0, 100 - y) * 0.15 : 5 + (y - 85) * 0.035);
  const body = spans(83, y1, (y) => { const inset = i.sleeve === 'none' && y < 97 ? 2.5 : 0; return [CX - w(y) + inset, CX + w(y) - inset]; });
  const m = body.minus(spans(80, y1, (y) => (gap(y) > 0 ? [CX - gap(y), CX + gap(y)] : null))).minus(ellipse(CX, 81, 8, 6));
  const folds: Fold[] = [...quilt, { mask: rect(0, y1 - 4, 150, y1 - 3), by: -1.3 }];
  if (i.finish === 'denim' || i.finish === 'leather') folds.push({ mask: rect(0, 98, 150, 99), by: -1.3 });
  for (const side of SIDES) folds.push({ mask: line([[CX + side * 14, 104], [CX + side * 12, y1 - 4]]), by: -0.7 });
  paint(s, m, withFolds(p, folds));
  const r = ramp(i.color), metal = ramp(i.finish === 'denim' ? '#c98f4a' : i.accent);
  for (const side of SIDES) {
    const px = CX + side * (b.shape.bust * 0.62 + 2.5);
    if (i.type === 'jacket') { rect(px - 3, 101, px + 3, 102).each((x, y) => s.set(x, y, r[0]!)); rect(px - 0.5, 103, px + 0.5, 104).each((x, y) => s.set(x, y, metal[5]!)); }
    if (i.type !== 'jacket' && i.type !== 'cardigan' && y1 > 130) line([[px - side * 3, 128], [px + side * 3, 127]]).each((x, y) => s.set(x, y, r[0]!));
  }
  if (closed || i.type === 'ziphoodie') for (let y = closed ? 84 : 92; y < y1 - 1; y++) { if (closed) s.set(CX, y, ramp('#d9dbe6')[y % 2 ? 2 : 6]!); else for (const x of [Math.round(CX - gap(y)) - 1, Math.round(CX + gap(y))]) s.set(x, y, ramp('#d9dbe6')[y % 2 ? 2 : 6]!); }
  else if (i.type === 'cardigan' || i.type === 'waistcoat' || i.type === 'coat' || i.type === 'jacket')
    for (let y = 104; y < Math.min(y1 - 4, 160); y += 8) { const x = Math.round(CX + gap(y)) + 2; s.set(x, y, metal[5]!); s.set(x, y + 1, metal[2]!); s.set(x + 1, y, metal[4]!); s.set(x + 1, y + 1, metal[1]!); }
  if (i.trim) paint(s, both(poly([[62, 82, 1], [68, 79], [70, 86], [68, 98], [62, 97], [58, 88]])), { ...accentPaint(i), fuzzy: true, outlineTone: 2, texture: (x, y) => ((x * 7 + y * 5) % 3) - 1 });
  else if (i.type === 'blazer' || i.type === 'coat') paint(s, both(poly([[66, 80, 1], [70, 84, 1], [70, 112, 1], [61, 98, 1], [64, 95, 1], [60, 92, 1], [62, 84, 1]])), { ...p, contrast: 0.6 });
  else if (i.type === 'jacket') paint(s, both(poly([[67, 80, 1], [70, 88, 1], [65, 95, 1], [58, 88, 1], [62, 82, 1]])), { ...p, contrast: 0.6 });
  else if (i.type === 'puffer') paint(s, spans(76, 88, (y) => [CX - 9 - (y - 76) * 0.2, CX + 9 + (y - 76) * 0.2]), withFolds(p, [{ mask: rect(0, 82, 150, 83), by: -2 }]));
  else if (i.type === 'ziphoodie') drawHoodFront(s, i, p, y1);
}

/* ---------- Socks and shoes ---------- */
function drawLegwear(s: Sprite, i: ItemSpec, b: Body) {
  const p = fabric(i);
  if (i.type === 'fishnets') {
    const r = ramp(i.color);
    for (const side of SIDES) legMask(b, side, 148, 262).or(footMask(side)).each((x, y) => { if ((x + y) % 5 === 0 || (x - y + 500) % 5 === 0) s.set(x, y, r[2]!); });
    return;
  }
  if (i.type === 'tights') { for (const side of SIDES) paint(s, legMask(b, side, 146, 262, 0.1).or(footMask(side)), { ...p, alpha: i.finish === 'sheer' ? 0.62 : 1 }); return; }
  const [y0, ease] = i.type === 'socks' ? [246, 0.6] : i.type === 'kneesocks' ? [211, 0.7] : [224, 2.4];
  for (const side of SIDES) {
    const leg = legMask(b, side, y0, i.type === 'legwarmers' ? 270 : 262, ease);
    const m = i.type === 'legwarmers' ? leg.or(spans(258, 271, () => { const x = CX + side * 7.7; return [x - 6.5, x + 6.5]; })) : leg.or(footMask(side));
    paint(s, m, withFolds(p, i.type === 'legwarmers' ? [0, 1, 2, 3, 4].map((k) => ({ mask: rect(0, y0 + 6 + k * 8, 150, y0 + 7 + k * 8), by: -1.8 })) : [{ mask: rect(0, y0 + 4, 150, y0 + 5), by: -1.4 }]));
    if (i.trim) lace(s, m, i, y0 + 1);
  }
}

/** Where a boot's shaft starts, for boots that trousers can tuck into. */
export const BOOT_TOP: Partial<Record<ItemSpec['type'], number>> = { kneeboots: 211, cowboyboots: 222, fluffyboots: 234, ankleboots: 244, hightops: 246 };
export const isTallBoot = (i: ItemSpec) => i.type in BOOT_TOP;
export const hasLegs = (i: ItemSpec) => ['jeans', 'trousers', 'cargos', 'joggers', 'leggings', 'jumpsuit', 'dungarees'].includes(i.type) && i.length === 'long';

function drawShoes(s: Sprite, i: ItemSpec, b: Body) {
  const p = fabric(i), r = ramp(i.color), a = ramp(i.accent);
  const lift = i.platform ? 7 : 0;
  for (const side of SIDES) {
    const x = CX + side * 7.7;
    const toe = (w: number, y0 = 262) => poly([[x - w * 0.72, y0, 1], [x + w * 0.72, y0, 1], [x + w + (side > 0 ? 1 : 0), 269], [x + w + (side > 0 ? 1.4 : 0), 276.5, 1], [x - w - (side < 0 ? 1.4 : 0), 276.5, 1], [x - w - (side < 0 ? 1 : 0), 269]]);
    const sole = (w: number, color: string, h = 3) => paint(s, rect(x - w - (side < 0 ? 1.6 : 0), 275, x + w + (side > 0 ? 1.6 : 0), 275 + h + lift), { ramps: [ramp(color)], folds: lift ? [{ mask: rect(0, 279, 150, 280), by: -1.2 }] : [] });
    const shaft = (y0: number, ease: number) => legMask(b, side, y0, 266, ease);
    switch (i.type) {
      case 'sneakers': case 'hightops': {
        const high = i.type === 'hightops';
        sole(5.8, '#ffffff');
        paint(s, high ? toe(5.4).or(shaft(246, 1.4)) : toe(5.4, 260), p);
        paint(s, poly([[x - 4.5, 270.5], [x, 269.5], [x + 4.5, 270.5], [x + 5, 276, 1], [x - 5, 276, 1]]), { ramps: [ramp(high ? '#ffffff' : i.color)] });
        for (let y = high ? 250 : 262; y < 270; y += 2) for (let d = -1; d <= 1; d++) s.set(Math.floor(x) + d, y, high ? [255, 255, 255] : a[4]!);
        if (!high) for (const d of [-1, 1]) line([[x + d * 3, 264], [x + d * 4.6, 271]]).each((q, y) => s.set(q, y, a[4]!));
        break;
      }
      case 'ankleboots': case 'kneeboots': case 'cowboyboots': case 'fluffyboots': {
        const y0 = { ankleboots: 244, kneeboots: 211, cowboyboots: 222, fluffyboots: 234 }[i.type];
        const fl = i.type === 'fluffyboots';
        sole(fl ? 6 : 5.4, fl ? '#c98f5a' : '#3a2f38', 3);
        let m = toe(fl ? 6.4 : 5.4, 258).or(shaft(y0, fl ? 3 : i.type === 'cowboyboots' ? 2.4 : 1.5));
        if (i.type === 'cowboyboots') { const c = CX + side * b.leg(y0).c; m = m.minus(poly([[c - 4, y0 - 1, 1], [c + 4, y0 - 1, 1], [c, y0 + 6, 1]])); }
        const folds: Fold[] = [{ mask: line([[x - 4, 259], [x, 261], [x + 4, 259]]), by: -1.5 }, { mask: line([[x - 4, 255], [x + 1, 257]]), by: -1 }];
        paint(s, m, withFolds(p, folds));
        if (i.type === 'cowboyboots') { const c = CX + side * b.leg(238).c; line([[c - 3, 232], [c, 238], [c + 3, 232]]).or(line([[c - 3, 246], [c, 240], [c + 3, 246]])).each((q, y) => s.set(q, y, a[4]!)); }
        if (i.type === 'kneeboots' && i.graphic === 'none') for (let y = y0 + 4; y < 258; y++) s.set(Math.floor(CX + side * (b.leg(y).c - b.leg(y).r + 1)), y, ramp('#d9dbe6')[y % 2 ? 3 : 6]!);
        if (i.type === 'ankleboots') for (let y = 247; y < 266; y += 3) for (let d = -2; d <= 1; d++) s.set(Math.floor(x) + d, y + (d & 1), r[6]!);
        if (i.trim || fl) paint(s, legMask(b, side, y0 - 2, y0 + 5, fl ? 3.4 : 3), { ramps: [ramp(i.trim ? i.accent : shift(i.color, 0.15))], fuzzy: true, outlineTone: 2, texture: (q, y) => ((q * 7 + y * 5) % 3) - 1 });
        break;
      }
      case 'heels':
        if (lift) sole(4.8, shift(i.color, -0.05), 1); else for (const d of [0]) rect(x - 1 + d, 275, x + 1 + d, 280).each((q, y) => s.set(q, y, r[1]!));
        paint(s, poly([[x - 3.5, 266], [x, 270], [x + 3.5, 266], [x + 4.8, 271], [x + 2.6, 277], [x, 278.5], [x - 2.6, 277], [x - 4.8, 271]]), p);
        rect(x - 4, 260, x + 4, 262).each((q, y) => s.set(q, y, r[y === 260 ? 5 : 1]!));
        for (const d of [-4, 3]) rect(x + d, 262, x + d + 1, 267).each((q, y) => s.set(q, y, r[d < 0 ? 4 : 1]!));
        break;
      case 'sandals':
        sole(5, '#b98d5e', 2);
        paint(s, line([[x - 4.8, 271], [x, 268.5], [x + 4.8, 271]], 3), p);
        paint(s, rect(x - 4.2, 260, x + 4.2, 263), p);
        rect(x - 1, 263, x + 1, 269).each((q, y) => s.set(q, y, r[q < x ? 4 : 1]!));
        break;
      case 'flats':
        paint(s, poly([[x - 3.6, 265], [x, 270.5], [x + 3.6, 265], [x + 5, 271], [x + 4, 277], [x - 4, 277], [x - 5, 271]]), p);
        for (const d of [-2, -1, 1, 2]) { s.set(Math.floor(x) + d, 271, a[4]!); s.set(Math.floor(x) + d, 272 - (Math.abs(d) === 1 ? 1 : 0), a[4]!); }
        break;
      default: // loafers
        sole(5.4, '#3a2f38', 3);
        paint(s, toe(5.2, 263), withFolds(p, [{ mask: line([[x - 3.4, 271], [x, 268.8], [x + 3.4, 271]]), by: -2 }]));
        rect(x - 4, 266, x + 4, 268).each((q, y) => s.set(q, y, r[y === 266 ? 5 : 1]!));
    }
  }
}

/* ---------- Accessories ---------- */
function drawHat(s: Sprite, i: ItemSpec) {
  const p = fabric(i);
  const dome = (top: number, y1: number, half: number) => spans(top, y1, (y) => { const k = Math.min(1, (y - top + 1) / (y1 - top) * 1.35); const w = half * Math.sqrt(1 - (1 - k) ** 2); return [CX - w, CX + w]; });
  switch (i.type) {
    case 'beanie':
      paint(s, dome(8, 36, 27), withFolds(p, [-16, -8, 0, 8, 16].map((d) => ({ mask: line([[CX + d * 0.5, 11], [CX + d * 1.15, 32]]), by: -1 }))));
      paint(s, poly([[48, 31, 1], [75, 28], [102, 31, 1], [102.5, 40, 1], [75, 37], [47.5, 40, 1]]), withFolds(p, Array.from({ length: 14 }, (_, k) => ({ mask: rect(49 + k * 4, 28, 50 + k * 4, 42), by: -1.2 }))));
      break;
    case 'cap':
      paint(s, dome(10, 36, 26.5), withFolds(p, [{ mask: line([[75, 10], [75, 32]]), by: -1.3 }, { mask: line([[66, 12], [60, 32]]), by: -1 }, { mask: line([[84, 12], [90, 32]]), by: -1 }]));
      paint(s, poly([[52, 34, 1], [75, 30], [98, 34, 1], [100, 41], [88, 39.5], [75, 38.5], [62, 39.5], [50, 41]]), i.trim ? accentPaint(i) : p);
      break;
    case 'beret':
      paint(s, poly([[49, 33], [44, 24], [54, 12], [76, 7], [98, 12], [108, 24], [101, 34, 1], [75, 29]]), withFolds(p, [{ mask: line([[60, 26], [80, 22], [100, 27]]), by: -0.9 }]));
      line([[77, 8], [79, 4]], 2).each((x, y) => s.set(x, y, ramp(i.color)[1]!));
      break;
    case 'buckethat':
      paint(s, dome(10, 32, 25), p);
      paint(s, poly([[51, 28, 1], [75, 25], [99, 28, 1], [108, 42], [75, 38], [42, 42]]), withFolds(p, [{ mask: line([[46, 38], [75, 34], [104, 38]]), by: -1 }]));
      break;
    case 'cowboyhat':
      paint(s, poly([[54, 32, 1], [55, 14], [64, 5], [75, 10], [86, 5], [95, 14], [96, 32, 1]]), withFolds(p, [{ mask: line([[75, 10], [75, 22]]), by: -1.4 }]));
      paint(s, poly([[54, 25, 1], [75, 23], [96, 25, 1], [97, 30, 1], [53, 30, 1]]), accentPaint(i));
      paint(s, poly([[29, 24], [36, 25], [54, 30], [75, 29], [96, 30], [114, 25], [121, 24], [110, 36], [90, 39], [75, 38], [60, 39], [40, 36]]), p);
      break;
    case 'headband': paint(s, poly([[50, 37, 1], [55, 26], [75, 19], [95, 26], [100, 37, 1], [97, 38, 1], [92, 30], [75, 25], [58, 30], [53, 38, 1]]), p); break;
    case 'bandana':
      paint(s, poly([[49.5, 36, 1], [54, 20], [75, 13], [96, 20], [100.5, 36, 1], [88, 31], [75, 29.5], [62, 31]]), p);
      for (const side of SIDES) paint(s, poly([[CX + side * 25, 35, 1], [CX + side * 31, 40, 1], [CX + side * 26, 42, 1]]), p);
      break;
    default: { // headscarf
      const outer = poly([[75, 13], [94, 19], [103, 37], [103, 58], [98, 74], [101, 88], [96, 98], [75, 101], [54, 98], [49, 88], [52, 74], [47, 58], [47, 37], [56, 19]]);
      const face = poly([[75, 29], [88, 33], [94, 46], [92, 60], [85, 69], [75, 74], [65, 69], [58, 60], [56, 46], [62, 33]]);
      paint(s, outer.minus(face), withFolds(p, [{ mask: line([[52, 74], [70, 84], [97, 82]]), by: -1.6 }, { mask: line([[54, 86], [74, 94], [98, 88]]), by: -1.3 }, { mask: line([[58, 24], [50, 44], [54, 64]]), by: -1 }, { mask: line([[92, 24], [100, 44], [95, 66]]), by: -1 }]));
    }
  }
  if (i.type !== 'headscarf' && i.type !== 'headband' && i.type !== 'bandana' && i.type !== 'cowboyhat') drawGraphic(s, i, CX, i.type === 'beanie' ? 22 : 23);
}

function drawEyewear(s: Sprite, i: ItemSpec) {
  const r = ramp(i.color);
  if (i.type === 'shieldshades') {
    paint(s, poly([[54, 48, 1], [75, 46.5], [96, 48, 1], [95, 57], [86, 61], [77, 57.5], [73, 57.5], [64, 61], [55, 57]]), { ramps: [r], contrast: 1.7, alpha: 0.88 });
    line([[60, 50], [70, 50]]).each((x, y) => s.set(x, y, [255, 255, 255], 0.8));
    stamp(s, ['..#..', '#####', '.###.', '.#.#.'], 87, 50, { '#': ramp(i.accent)[5]! });
    return;
  }
  for (const side of SIDES) {
    const cx = CX + side * 11.5;
    const lens = i.type === 'glasses' ? ellipse(cx, 53.5, 9, 7) : poly([[cx - 9, 48, 1], [cx + 9, 48, 1], [cx + 8.4, 57], [cx, 61.5], [cx - 8.4, 57]]);
    if (i.type === 'glasses') lens.each((x, y) => { const edge = !lens.has(x - 1, y) || !lens.has(x + 1, y) || !lens.has(x, y - 1) || !lens.has(x, y + 1); if (edge) s.set(x, y, r[1]!); else s.set(x, y, [230, 245, 255], 0.12); });
    else { paint(s, lens, { ramps: [r], contrast: 0.8, alpha: 0.86 }); for (let k = 0; k < 4; k++) s.set(Math.floor(cx) - 4 + k, 54 - k, [255, 255, 255], 0.65); }
    line([[CX + side * 20, 50], [CX + side * 24, 51]]).each((x, y) => s.set(x, y, r[1]!));
  }
  rect(73, i.type === 'glasses' ? 52 : 49, 77, i.type === 'glasses' ? 53 : 51).each((x, y) => s.set(x, y, r[1]!));
}

function drawNeck(s: Sprite, i: ItemSpec) {
  const r = ramp(i.color);
  if (i.type === 'choker') { paint(s, spans(79, 82, () => [CX - 5.6, CX + 5.6]), { ...fabric(i), outlineTone: 2 }); s.set(CX, 82, ramp('#d9dbe6')[6]!); s.set(CX, 83, ramp('#d9dbe6')[3]!); return; }
  if (i.type === 'scarf') {
    const p = fabric(i);
    paint(s, poly([[80, 86, 1], [87, 86, 1], [90, 122, 1], [81, 122, 1]]), withFolds(p, [{ mask: rect(0, 118, 150, 119), by: -2 }]));
    paint(s, poly([[63, 78], [75, 82], [87, 78], [91, 86], [84, 92], [75, 93], [66, 92], [59, 86]]), withFolds(p, [{ mask: line([[62, 84], [75, 88], [89, 83]]), by: -1.6 }]));
    return;
  }
  const chain = line([[66, 84], [68, 90], [75, 94], [82, 90], [84, 84]]);
  if (i.type === 'pearls') { let n = 0; for (const [x, y] of [[66, 84], [66, 87], [68, 90], [71, 92], [74, 93], [77, 92], [80, 90], [82, 87], [82, 84]] as const) { n++; stamp(s, ['ab', 'bc'], x, y, { a: r[6]!, b: r[4]!, c: r[1]! }); } void n; return; }
  chain.each((x, y) => s.set(x, y, r[(x + y) % 2 ? 5 : 2]!));
  const pendant = i.graphic === 'star' ? ['..#..', '#####', '.###.', '.#.#.'] : i.graphic === 'butterfly' ? ['#.#.#', '#####', '.#o#.'] : i.graphic === 'heart' ? ['##.##', '#####', '.###.', '..#..'] : ['.#.', '###', '.#.'];
  stamp(s, pendant, CX - (pendant[0]!.length >> 1), 95, { '#': r[5]!, o: r[2]! });
  s.set(CX - 1, 96, r[6]!);
}

function drawBelt(s: Sprite, i: ItemSpec, b: Body) {
  const a = ramp(i.accent), r = ramp(i.color);
  if (i.type === 'chainbelt') {
    const w = b.torso(132) + 1.5;
    for (const drop of [3, 9]) line([[CX - w, 131], [CX - 4, 131 + drop], [CX + w, 132]]).each((x, y) => { s.set(x, y, r[x % 3 === 0 ? 1 : 5]!); s.set(x, y + 1, r[x % 3 === 0 ? 0 : 2]!); });
    return;
  }
  const m = torsoMask(b, 129, 135, 1.8);
  paint(s, m, fabric(i));
  if (i.type === 'studbelt') m.each((x, y) => { if ((y === 131 || y === 133) && x % 3 === 0 && m.has(x - 1, y) && m.has(x + 1, y)) s.set(x, y, a[y === 131 ? 6 : 4]!); });
  if (i.graphic !== 'none') drawGraphic(s, i, CX, 132);
  else { paint(s, rect(CX - 4, 128, CX + 4, 136), { ramps: [a], contrast: 1.6 }); rect(CX - 2, 130, CX + 2, 134).each((x, y) => s.set(x, y, r[1]!)); }
}

function drawBag(s: Sprite, i: ItemSpec, b: Body) {
  const p = fabric(i), gold = ramp(i.accent === '#ffffff' ? '#d9dbe6' : i.accent), r = ramp(i.color);
  if (i.type === 'handbag') {
    const x = CX - b.arm(147).c - 1;
    paint(s, line([[x - 7, 172], [x - 6, 158], [x, 152], [x + 6, 158], [x + 7, 172]], 2.4), { ...p, pattern: undefined as never });
    // The fingers close over the handle.
    paint(s, poly([[x - 11, 169, 1], [x + 11, 169, 1], [x + 14, 184], [x + 11, 191], [x - 11, 191], [x - 14, 184]]), withFolds(p, [{ mask: line([[x - 11, 175], [x, 178], [x + 11, 175]]), by: -1.6 }, { mask: line([[x - 5, 180], [x - 7, 189]]), by: -0.9 }]));
    for (const d of [-7, 6]) { s.set(x + d, 171, gold[6]!); s.set(x + d, 172, gold[2]!); }
    paint(s, rect(x - 2, 175, x + 3, 180), { ramps: [gold], contrast: 1.5 });
    drawGraphicSmall(s, i, x, 184);
    return;
  }
  const side = 1;
  const x = CX + b.arm(130).c + (i.type === 'tote' ? 3 : 1);
  const y = i.type === 'tote' ? 128 : i.type === 'crossbody' ? 138 : 122;
  if (i.type === 'crossbody') {
    const bx = CX + b.shape.hip + 1;
    paint(s, line([[CX - 13, 86], [CX, 108], [bx - 2, 140]], 2.6), { ...p, pattern: undefined as never });
    paint(s, poly([[bx - 9, 138, 1], [bx + 8, 138, 1], [bx + 9, 154], [bx - 10, 154]]), withFolds(p, [{ mask: line([[bx - 9, 144], [bx, 147], [bx + 8, 144]]), by: -2 }]));
    paint(s, rect(bx - 2, 145, bx + 2, 149), { ramps: [gold] });
    return;
  }
  paint(s, line([[x - 7, y + 2], [CX + side * (b.shape.shoulder - 3), 86], [x + 5, y + 2]], 2.4), { ...p, pattern: undefined as never });
  if (i.type === 'tote') paint(s, poly([[x - 11, y, 1], [x + 12, y, 1], [x + 13, y + 30, 1], [x - 12, y + 30, 1]]), withFolds(p, [{ mask: rect(0, y + 3, 150, y + 4), by: -1.2 }]));
  else {
    paint(s, poly([[x - 11, y + 2], [x, y], [x + 12, y + 2], [x + 13, y + 10], [x + 7, y + 16], [x - 6, y + 16], [x - 12, y + 10]]), withFolds(p, [{ mask: line([[x - 11, y + 6], [x, y + 9], [x + 12, y + 6]]), by: -1.6 }]));
    rect(x - 1, y + 7, x + 2, y + 10).each((q, w) => s.set(q, w, (w === y + 7 ? gold : r)[w === y + 7 ? 6 : 1]!));
  }
  drawGraphicSmall(s, i, x, y + (i.type === 'tote' ? 17 : 11));
}
function drawGraphicSmall(s: Sprite, i: ItemSpec, x: number, y: number) {
  if (i.graphic !== 'none') drawGraphic(s, i, Math.round(x), y);
}

export function drawItem(s: Sprite, i: ItemSpec, b: Body, stopAt = 999) {
  switch (i.type) {
    case 'jeans': case 'trousers': case 'cargos': case 'joggers': case 'leggings': case 'shorts': return drawPants(s, i, b, false, stopAt);
    case 'skirt': return drawSkirt(s, i, b);
    case 'dress': case 'jumpsuit': case 'dungarees': return drawDress(s, i, b, stopAt);
    case 'jacket': case 'blazer': case 'cardigan': case 'puffer': case 'coat': case 'ziphoodie': case 'waistcoat': return drawOuter(s, i, b);
    case 'sneakers': case 'hightops': case 'ankleboots': case 'kneeboots': case 'cowboyboots': case 'fluffyboots': case 'heels': case 'sandals': case 'flats': case 'loafers': return drawShoes(s, i, b);
    case 'beanie': case 'cap': case 'beret': case 'buckethat': case 'cowboyhat': case 'headband': case 'bandana': case 'headscarf': return drawHat(s, i);
    case 'sunglasses': case 'shieldshades': case 'glasses': return drawEyewear(s, i);
    case 'necklace': case 'choker': case 'pearls': case 'scarf': return drawNeck(s, i);
    case 'belt': case 'studbelt': case 'chainbelt': return drawBelt(s, i, b);
    case 'socks': case 'kneesocks': case 'tights': case 'fishnets': case 'legwarmers': return drawLegwear(s, i, b);
    case 'handbag': case 'shoulderbag': case 'tote': case 'crossbody': return drawBag(s, i, b);
    default: return drawTop(s, i, b);
  }
}
/** The inside back of an open jacket, for shelf icons. */
export function drawLining(s: Sprite, i: ItemSpec, b: Body) {
  const y1 = i.type === 'coat' ? 160 : { mini: 114, short: 124, regular: 137, long: 158 }[i.length];
  paint(s, spans(84, y1, () => [CX - 11, CX + 11]).and(torsoMask(b, 84, y1, 4)), { ramps: [ramp(shift(i.color, -0.16))], contrast: 0.3 });
}
