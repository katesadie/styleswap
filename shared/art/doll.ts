/** Skin, face and hair. */
import { hasFringe, type Avatar } from '../catalog.ts';
import { hexToRgb, ramp, rgbToHex, type RGB } from './color.ts';
import { armMask, bodyOf, CX, earMask, footMask, handMask, headMask, legMask, SIDES, torsoMask, Y, type Body } from './body.ts';
import { cell } from './fabric.ts';
import { ellipse, line, Mask, noise, paint, poly, spans, stamp, type Paint, type Pt, type Sprite } from './raster.ts';

export function drawBody(s: Sprite, a: Avatar, b: Body = bodyOf(a.body), vest = true) {
  const skin = [ramp(a.skin, 'skin')];
  const wideNeck = a.body === 'broad' || a.body === 'athletic';
  for (const side of SIDES) {
    const leg = legMask(b, side, Y.crotch - 3, 262);
    const kx = CX + side * b.leg(Y.knee).c;
    paint(s, leg.or(footMask(side)), {
      ramps: skin,
      folds: [
        { mask: line([[kx - 3, 209], [kx, 210.5], [kx + 3, 209]]), by: -1 },
        { mask: ellipse(kx - 0.5, 204, 2.6, 3), by: 0.7 },
        ...[-2.5, 0, 2.5].map((d) => ({ mask: line([[kx - side * 0 + d * 1 + side * 0.4, 272], [CX + side * 7.7 + d, 275]] as Pt[]).and(footMask(side)), by: -1.4 })),
      ],
    });
  }
  for (const side of SIDES) {
    const hand = handMask(b, side);
    const x = CX + side * b.arm(Y.wrist).c;
    paint(s, armMask(b, side, Y.shoulder, 148).or(hand), side > 0 && b.bent ? { ramps: skin } : {
      ramps: skin,
      folds: [{ mask: line([[x, 152], [x + side * 0.4, 158]]), by: -1.3 }, { mask: line([[x + side * 2, 152], [x + side * 1.8, 157]]), by: -1 }],
    });
  }
  const torso = torsoMask(b, Y.shoulder - 1, Y.crotch + 3);
  const neck = spans(70, Y.shoulder + 3, (y) => { const w = 5 + Math.max(0, y - 80) * 1.1 + (wideNeck ? 1 : 0); return [CX - w, CX + w]; });
  paint(s, torso.or(neck), {
    ramps: skin,
    folds: [
      { mask: spans(72, 80, () => [CX - 7, CX + 7]), by: -1.2 },
      { mask: line([[CX - 12, 88], [CX - 6, 89.5], [CX - 2, 91]]), by: -0.9 },
      { mask: line([[CX + 12, 88], [CX + 6, 89.5], [CX + 2, 91]]), by: -0.9 },
      { mask: line([[CX, 134], [CX, 136]]), by: -2 },
      { mask: line([[CX - b.torso(140) + 3, 140], [CX - 4, 148]]), by: -0.6 },
      { mask: line([[CX + b.torso(140) - 3, 140], [CX + 4, 148]]), by: -0.6 },
    ],
  });
  // Every doll wears a plain vest and shorts, so nobody is ever undressed.
  const under = [ramp('#f3eef6')];
  if (vest) paint(s, torsoMask(b, 92, 118, 0.5).minus(ellipse(CX, 90, 7.5, 6)).or(line([[CX - 9, 85], [CX - 9.5, 94]], 2)).or(line([[CX + 9, 85], [CX + 9.5, 94]], 2)), { ramps: under, outlineTone: 2 });
  paint(s, torsoMask(b, 137, 151, 0.5).or(legMask(b, -1, 149, 158, 0.6)).or(legMask(b, 1, 149, 158, 0.6)), { ramps: under, outlineTone: 2 });
}

const EYES: Record<Avatar['eyes'], string[]> = {
  doe: [
    '....SSSSSSS...',
    '...KKKKKKKKK..',
    '.KKKKKKKKKKKK.',
    'K.KKwPPPPPwKKK',
    '.KKWIHHPPIIWK.',
    '..KWIHHPPIIWk.',
    '..WWIIPPPIIWk.',
    '...WIiPPiIIWk.',
    '...WiiiPiiiw..',
    '...swiLLLiw...',
    '....skLLLk....',
    '.....kkkk.....',
  ],
  almond: [
    '..............',
    '....SSSSSSSS..',
    'K..KKKKKKKKKK.',
    '.KKKKKKKKKKKKK',
    '.KKWwPPPPPwWKk',
    '..KWIHHPPIIWK.',
    '..WWIHHPPIIWk.',
    '...WIiPPiIIWk.',
    '...sWiiLiiWk..',
    '....kkLLLkk...',
    '.....skkks....',
    '..............',
  ],
  sleepy: [
    '...SSSSSSSS...',
    '..SSSSSSSSSS..',
    '..SSSSSSSSSSS.',
    '.sSSSSSSSSSSs.',
    '.KKKKKKKKKKKK.',
    'KKKKKKKKKKKKKK',
    '..WPHHPPPIWKk.',
    '..WIHHPPPIWWk.',
    '...WiiPPiiWk..',
    '...sWiLLiWk...',
    '....kkkkkk....',
    '..............',
  ],
  round: [
    '..............',
    '....KKKKKKK...',
    '..KKKKKKKKKK..',
    '.KKWwPPPPwWKK.',
    '.KWWPHHPPPWWK.',
    '..WWIHHPPIWWk.',
    '..WWIPPPPIWWk.',
    '..WWIIPPIIWWk.',
    '...WWiLLiWWk..',
    '....WwLLwWk...',
    '.....kkkk.....',
    '..............',
  ],
};

const mix = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map((i) => Math.round(a[i]! * (1 - t) + b[i]! * t)) as RGB;

export function drawHead(s: Sprite, a: Avatar) {
  const skin = ramp(a.skin, 'skin');
  for (const side of SIDES) paint(s, earMask(side), { ramps: [skin] });
  paint(s, headMask(), {
    ramps: [skin], contrast: 0.5,
    folds: [
      { mask: spans(24, 42, () => [50, 100]), by: -0.55 },
      { mask: ellipse(75, 72, 5, 2.5), by: 0.5 },
      { mask: ellipse(75, 57, 1.6, 5), by: 0.7 },
    ],
  });
  const lash = mix(hexToRgb('#1d1418'), skin[0]!, 0.15);
  const iris = ramp(a.eyeColor);
  const shadow = a.shadow ? hexToRgb(a.shadow) : null;
  const key: Record<string, RGB | [RGB, number]> = {
    K: lash, k: [lash, a.lashes ? 0.7 : 0.45], P: mix(iris[0]!, [10, 5, 15], 0.5), I: iris[3]!, i: iris[5]!, L: iris[6]!,
    H: [255, 255, 255], W: [255, 252, 250], w: [205, 196, 214], s: skin[2]!,
    S: shadow ? [shadow, 0.85] : [skin[2]!, 0.6],
  };
  const eye = EYES[a.eyes];
  // Eyes are mirrored, but both highlights stay on the lit side.
  stamp(s, eye, 56, 47, key);
  stamp(s, eye.map((r) => r.replace(/HH/g, 'IP').replace(/H/g, 'P')), 80, 47, key, true);
  const hy = { doe: 51, almond: 52, sleepy: 53, round: 51 }[a.eyes];
  for (const y of [hy, hy + 1]) for (const x of [85, 86]) s.set(x, y, [255, 255, 255]);
  if (shadow) for (const side of SIDES) for (let i = 0; i < 9; i++) s.set(Math.floor(CX + side * (7.5 + i)), 47 - (i > 2 && i < 8 ? 1 : 0), shadow, 0.5);
  if (a.lashes) for (const side of SIDES) {
    const x = side < 0 ? 56 : 93;
    s.set(x, 49, lash); s.set(x, 50, lash); s.set(x + side, 51, [...lash], 0.8);
  }
  const hair = ramp(a.hairColor);
  const brow = mix(hair[1]!, skin[0]!, 0.45);
  for (const side of SIDES) {
    const pts: Pt[] = [[CX + side * 6, 44], [CX + side * 11, 42], [CX + side * 17, 44]];
    const m = line(pts);
    m.each((x, y) => {
      s.set(x, y, brow, a.brows === 'thin' ? 0.85 : 1);
      if (a.brows !== 'thin' && Math.abs(x + 0.5 - CX) < 15) s.set(x, y + 1, brow, a.brows === 'bold' ? 1 : 0.55);
    });
  }
  s.set(73, 62, skin[2]!); s.set(76, 62, skin[2]!); s.set(74, 63, skin[3]!); s.set(75, 63, skin[3]!); s.set(74, 60, skin[6]!);
  if (a.blush) for (const side of SIDES) ellipse(CX + side * 14.5, 62, 4.5, 2.5).each((x, y) => s.set(x, y, [240, 90, 110], (x + y) & 1 ? 0.28 : 0.16));
  if (a.freckles) for (const [x, y] of [[62, 60], [65, 61], [60, 62], [64, 63], [68, 60], [81, 60], [84, 61], [87, 60], [85, 63], [89, 62]] as const) s.set(x, y, skin[1]!, 0.6);
  if (a.beautySpot) s.set(83, 67, skin[0]!);
  const lip = ramp(a.lips, 'skin');
  stamp(s, ['..aa.aa..', '.abbabba.', 'dddddddd.', '.bccHbb..', '..bbbb...'], 71, 66, { a: lip[2]!, b: lip[3]!, c: lip[5]!, d: lip[0]!, H: lip[6]! });
}

/* ---------- Hair ---------- */
type Hair = Avatar['hair'];
type Texture = 'strand' | 'curl' | 'coil';
const TEXTURE: Partial<Record<Hair, Texture>> = { curls: 'curl', bigcurls: 'curl', curlybob: 'curl', curlypony: 'curl', curlyshort: 'curl', afro: 'coil', roundfro: 'coil', twa: 'coil' };
/** Where each style ends, so highlights fade over its real length. */
const ENDS: Partial<Record<Hair, number>> = { long: 131, waves: 122, bob: 80, ponytail: 104, pigtails: 112, braids: 128, curls: 108, bigcurls: 104, curlybob: 82, curlypony: 86, boxbraids: 136, cornrows: 126, twists: 92, locs: 112, shortlocs: 70, afro: 74, roundfro: 78 };

const partX = (a: Avatar) => (hasFringe(a.hair) && a.fringe === 'side' ? 65 : CX);
/** Which strand a pixel belongs to. Strands fan out from the parting, then hang straight. */
function strand(a: Avatar, x: number, y: number) {
  const wave = a.hair === 'waves' ? Math.sin(y * 0.34) * 1.7 : 0;
  return (x + 0.5 + wave - partX(a)) * (y < 50 ? 42 / Math.max(5, y - 8) : 1);
}

function hairPaint(a: Avatar, texture: Texture = TEXTURE[a.hair] ?? 'strand'): Paint {
  const p: Paint = { ramps: [ramp(a.hairColor)], contrast: 0.7 };
  if (texture === 'strand') p.texture = (x, y) => {
    const u = strand(a, x, y), n = noise(Math.floor(u / 1.5), 1, 9), d = Math.abs(x - CX), band = 33 + d * d * 0.016;
    return (n > 0.72 ? -1 : n < 0.24 ? 0.65 : 0) + (y > band - 2 && y < band + 1 + n * 4 ? 1.1 : 0);
  };
  // Ringlets: slanted bands winding around each lock.
  if (texture === 'curl') p.texture = (x, y) => {
    const lock = Math.floor((x - CX + 200) / 5), t = (x - CX + 200) % 5;
    const v = Math.sin((y + t * 1.1 + noise(lock, 0, 4) * 9) * 0.95);
    return (v > 0.45 ? 0.95 : v < -0.55 ? -1.5 : 0) + (t < 1 ? -0.7 : 0);
  };
  if (texture === 'coil') p.texture = (x, y) => { const c = cell(x, y, 4, 0.8, 21); return c.d > 2.1 ? -1.5 : c.dy < 0 && c.dx < 1 ? 0.8 : c.id > 0.7 ? -0.5 : 0; };
  if (a.streaks) {
    const blend = (t: number) => ramp(rgbToHex(mix(hexToRgb(a.hairColor), hexToRgb(a.streaks!), t)));
    p.ramps = [ramp(a.hairColor), blend(a.highlights === 'chunky' ? 1 : 0.8), blend(0.42)];
    const end = ENDS[a.hair] ?? 48, from = end > 60 ? 40 : 24;
    const id = (x: number, y: number) => (texture === 'strand' ? Math.floor(strand(a, x, y) / 1.7) : Math.floor(cell(x, y, 5, 0.8, 21).id * 997));
    p.pattern = (x, y) => {
      const k = id(x, y), n = noise(k, 3, 31), m = noise(k, 5, 47);
      if (a.highlights === 'fine') return y < 22 + m * 14 ? 0 : n > 0.8 ? 1 : n > 0.58 ? 2 : 0;
      if (a.highlights === 'balayage') { const t = (y - from) / (end - from) + (n - 0.5) * 0.7; return t > 0.62 ? 1 : t > 0.25 ? 2 : 0; }
      if (a.highlights === 'tips') { const t = y - (end - (end - 20) * 0.28) + (n - 0.5) * 12; return t > 4 ? 1 : t > -3 ? 2 : 0; }
      // Chunky: a few thick ribbons through the front, as on 2000s pop stars.
      const u = texture === 'strand' ? Math.abs(strand(a, x, y)) : Math.abs(x - CX), w = noise(y >> 3, 1, 2);
      return (u > 5 && u < 9 + w) || (u > 15 && u < 18.5 + w) || (u > 25 && u < 27 + w) || (u > 34 && u < 37 + w) ? 1 : 0;
    };
  }
  return p;
}

const sym = (right: Pt[]): Mask => poly([...right, ...right.toReversed().map((p) => [2 * CX - p[0], p[1], ...(p[2] ? [1] : [])] as Pt)]);
const union = (...m: Mask[]) => m.reduce((x, y) => x.or(y));
const pair = (m: Mask) => m.or(m.mirror(CX));

/** One braid, loc or ringlet hanging from a point. */
const rope = (x: number, y0: number, y1: number, w: number, bump: number, freq: number, lean = 0) =>
  spans(y0, y1, (y) => {
    const e = Math.min(1, (y1 - y) / 4, (y - y0 + 2) / 7) * (w + Math.sin(y * freq) * bump), c = x + lean * Math.min(1, (y - y0) / 40);
    return [c - e, c + e];
  });

const ringlets = (dx: number[], y0: number, y1: number, w = 3.8) => union(...dx.map((d, n) => pair(rope(CX + d, y0, y1 - (n % 3) * 5, w, 0.9, 0.85, 1.5))));

function backShape(h: Hair): Mask | null {
  switch (h) {
    case 'long': return sym([[75, 17, 1], [92, 21], [102, 38], [103, 65], [104, 95], [103, 122], [99, 130, 1], [95, 125], [91, 132, 1], [87, 126], [82, 131, 1], [75, 127]]);
    case 'waves': return spans(18, 122, (y) => { const w = (y < 42 ? 29 * Math.sqrt(Math.max(0, 1 - ((42 - y) / 25) ** 2)) : 29 + Math.min(3, (y - 40) * 0.08) - Math.max(0, y - 112) * 0.9) + Math.sin(y * 0.34) * 1.7; return [CX - w, CX + w]; });
    case 'bob': return sym([[75, 17, 1], [93, 21], [103, 38], [104, 60], [101, 79], [92, 82, 1], [75, 79]]);
    case 'ponytail': return poly([[88, 20], [102, 14], [113, 26], [115, 55], [110, 88], [106, 104, 1], [101, 88], [102, 55], [97, 34]]);
    case 'pigtails': return pair(poly([[95, 30], [107, 24], [116, 38], [117, 68], [111, 100], [106, 112, 1], [102, 96], [104, 66], [99, 44]]));
    case 'curls': return ellipse(75, 44, 30, 28).or(ringlets([12, 17, 22, 27, 31], 36, 108));
    case 'bigcurls': return ellipse(75, 46, 35, 33).or(ringlets([14, 20, 26, 32, 37], 44, 104, 4.8));
    case 'curlybob': return ellipse(75, 45, 32, 29).or(ringlets([14, 19, 24, 29, 33], 40, 82, 4));
    case 'curlypony': return union(ellipse(75, 13, 17, 12), ...[-16, -8, 0, 8, 16].map((d) => ellipse(75 + d, 12 + Math.abs(d) * 0.5, 7, 9)));
    case 'afro': { let m = ellipse(75, 43, 36, 34); for (let i = 0; i < 26; i++) { const t = (i / 26) * Math.PI * 2; m = m.or(ellipse(75 + Math.cos(t) * 34, 43 + Math.sin(t) * 32, 4, 4)); } return m; }
    case 'roundfro': { let m = ellipse(75, 40, 31, 28).or(ellipse(75, 60, 31, 18)); for (let i = 0; i < 24; i++) { const t = (i / 24) * Math.PI * 2; m = m.or(ellipse(75 + Math.cos(t) * 30, 47 + Math.sin(t) * 32, 3.5, 3.5)); } return m; }
    case 'twa': return ellipse(75, 38, 27, 25);
    default: return null;
  }
}

/** Lengths of hair that hang in front of the shoulders. */
const LOCK: Partial<Record<Hair, Pt[]>> = {
  long: [[92, 34, 1], [101, 44], [103, 70], [104, 98], [102, 116], [98, 121, 1], [96, 110], [95, 80], [95, 56]],
  waves: [[92, 34, 1], [102, 46], [101, 60], [106, 74], [102, 88], [106, 102], [100, 114, 1], [96, 100], [99, 88], [94, 76], [96, 60]],
  bob: [[92, 34, 1], [102, 44], [104, 62], [101, 80], [93, 78, 1], [96, 64]],
  pigtails: [[92, 38, 1], [97, 48], [97, 63, 1], [94.5, 54]], ponytail: [[92, 38, 1], [97, 48], [98, 68, 1], [94.5, 56]],
  buns: [[92, 38, 1], [97, 48], [98, 70, 1], [94.5, 58]], braids: [[92, 38, 1], [97, 48], [97, 60, 1], [94.5, 52]],
  short: [[92, 34, 1], [98, 42], [98, 56, 1], [94.5, 50]], pixie: [[92, 34, 1], [99, 44], [97, 62, 1], [94.5, 50]],
};

/** The part of the head the fringe leaves uncovered. */
function opening(a: Avatar): Mask {
  const fringe = hasFringe(a.hair) ? a.fringe : 'none';
  if (fringe === 'middle') return sym([[75, 26, 1], [80, 35], [87, 42], [93, 48], [95.5, 58], [95.5, 82, 1]]);
  if (fringe === 'side') return poly([[65, 28, 1], [70, 35], [76, 40, 1], [76.5, 39, 1], [84, 44, 1], [84.5, 43, 1], [91, 49], [95, 58], [95.5, 82, 1], [54.5, 82, 1], [54.5, 56], [57, 45], [61, 37]]);
  if (fringe === 'curtain') return sym([[75, 28, 1], [78, 36], [83, 43], [89, 49], [92.5, 56], [93, 61, 1], [95.5, 58, 1], [95.5, 82, 1]]);
  if (fringe === 'wispy') return poly([[54.5, 82, 1], [54.5, 57, 1], [57, 47, 1], [59.5, 49, 1], [61, 40, 1], [65, 46, 1], [66, 35, 1], [71, 44, 1], [73, 32, 1], [76, 42, 1], [78.5, 32, 1], [82, 44, 1], [84.5, 36, 1], [87, 46, 1], [89.5, 41, 1], [91.5, 49, 1], [93.5, 47, 1], [95.5, 57, 1], [95.5, 82, 1]]);
  if (fringe === 'full') {
    // Separate pointed pieces that curve around the forehead.
    const tips: Pt[] = [];
    for (let n = 0; n <= 8; n++) { const x = 57 + n * 4.5, y = 44 + ((x - 75) / 18) ** 2 * 4.5; tips.push([x, y + (n % 2 ? 1 : 0), 1]); if (n < 8) tips.push([x + 1.6, y - 2.4, 1]); }
    return poly([[54.5, 82, 1], [54.5, 53, 1], ...tips, [95.5, 53, 1], [95.5, 82, 1]]);
  }
  return sym([[75, 28.5], [84, 30], [91, 37], [94.5, 47], [95.5, 58, 1], [95.5, 82, 1]]);
}

const crownShape = (puff: number) => poly([[75, 18 - puff], [91, 22 - puff], [100 + puff / 2, 37], [99.5, 54, 1], [95, 58, 1], [55, 58, 1], [50.5, 54, 1], [50 - puff / 2, 37], [59, 22 - puff]]);

const BRAID = (cx: number, size = 5) => (x: number, y: number) => { const k = (y + Math.abs(x + 0.5 - cx) * 1.3) % size; return k < 1.1 ? -2 : k > size * 0.6 ? 0.6 : 0; };
const TWIST = (cx: number) => (x: number, y: number) => { const k = (((y + (x + 0.5 - cx) * 1.5) % 5) + 5) % 5; return k < 1.2 ? -1.9 : k > 3.4 ? 0.7 : 0; };
const LOC = (x: number, y: number) => { const n = noise(x, y >> 1, 8); return y % 4 === 0 ? -1.1 : n > 0.75 ? 0.7 : n < 0.2 ? -0.8 : 0; };

interface Ropes { dx: number[]; end: number; w: number; bump: number; freq: number; tex: (cx: number) => (x: number, y: number) => number }
const ROPES: Partial<Record<Hair, Ropes>> = {
  boxbraids: { dx: [5, 10, 15, 20, 24, 28, 31], end: 136, w: 2.3, bump: 0.3, freq: 1.25, tex: (c) => BRAID(c) },
  cornrows: { dx: [4, 9, 14, 19], end: 126, w: 2.3, bump: 0.3, freq: 1.25, tex: (c) => BRAID(c) },
  twists: { dx: [5, 11, 17, 22, 27, 31], end: 92, w: 2.8, bump: 0.4, freq: 1.2, tex: TWIST },
  locs: { dx: [5, 11, 17, 22, 27, 31], end: 112, w: 3, bump: 0.35, freq: 0.7, tex: () => LOC },
  shortlocs: { dx: [18, 23, 28, 32], end: 70, w: 3, bump: 0.35, freq: 0.7, tex: () => LOC },
};
function drawRopes(s: Sprite, a: Avatar, r: Ropes, dx: number[], top: number) {
  const p = hairPaint(a);
  dx.forEach((d, n) => { for (const side of SIDES) {
    const x = CX + side * d, end = r.end - noise(d, side + 2, 5) * 9 - (n % 2) * 3;
    // Outer braids leave the scalp lower down, following its curve.
    const y0 = a.hair === 'cornrows' ? top : top + (d / 31) ** 2 * 18;
    paint(s, rope(x, y0, end, r.w, r.bump, r.freq, side * (d > 20 ? 1.5 : 0.5)), { ...p, texture: r.tex(x + side), contrast: 0.9, outlineTone: 0 });
  } });
}

/** Neat sections across the scalp for braids, twists and knots. */
const sections = (rows: boolean) => (x: number, y: number) => {
  const u = ((x + 0.5 - CX) * 42) / Math.max(7, y + 6), k = ((u / (rows ? 6 : 8)) % 1 + 1) % 1;
  if (k < 0.16) return -2.4;
  if (!rows && (y + Math.abs(x - CX) * 0.12) % 8 < 1) return -1.8;
  return rows ? ((y + Math.abs(k - 0.58) * 9) % 4 < 1.2 ? -1 : 0.4) : k > 0.4 && k < 0.65 ? 0.6 : 0;
};
const swirl = (cx: number, cy: number) => (x: number, y: number) => { const q = (Math.hypot(x - cx + 1, y - cy + 1) + Math.atan2(y - cy, x - cx) * 0.5 + 8) % 3.2; return q < 1 ? -1.4 : q > 2.4 ? 0.8 : 0; };

/** Everything behind the shoulders. `hat` hides hair piled on top. */
export function drawHairBack(s: Sprite, a: Avatar, hat = false) {
  const p = hairPaint(a);
  const curl = hairPaint(a, 'curl'), coil = hairPaint(a, 'coil');
  const ropes = ROPES[a.hair];
  if (ropes) { if (a.hair !== 'cornrows' && a.hair !== 'shortlocs') paint(s, ellipse(75, 46, 27, 28), { ...p, texture: ropes.tex(CX) }); return drawRopes(s, a, ropes, ropes.dx, a.hair === 'cornrows' ? 62 : 24); }
  if (a.hair === 'buns') { for (const side of SIDES) paint(s, ellipse(CX + side * 19, 17, 10, 10), { ...p, texture: swirl(CX + side * 19, 17) }); return; }
  if (a.hair === 'braids') { for (const side of SIDES) { const x = CX + side * 24; paint(s, rope(x, 56, 128, 4.8, 0.9, 0.9, side), { ...p, texture: BRAID(x + side, 7) }); } return; }
  if (a.hair === 'afropuffs') { for (const side of SIDES) { let m = ellipse(CX + side * 27, 24, 15, 15); for (let i = 0; i < 12; i++) m = m.or(ellipse(CX + side * 27 + Math.cos(i * 0.524) * 14, 24 + Math.sin(i * 0.524) * 14, 3.2, 3.2)); paint(s, m, coil); } return; }
  if (hat && ['highpuff', 'curlypony', 'bantu'].includes(a.hair)) return;
  if (a.hair === 'highpuff') { let m = ellipse(75, 14, 23, 12); for (let i = 0; i < 14; i++) m = m.or(ellipse(75 + Math.cos(i * 0.449) * 22, 14 + Math.sin(i * 0.449) * 10, 3.4, 3.4)); return paint(s, m, coil); }
  if (a.hair === 'bantu') { for (const [x, y] of [[55, 27], [95, 27], [64, 17], [86, 17], [75, 13]] as const) paint(s, ellipse(x, y, 6.5, 6.5), { ...p, texture: swirl(x, y) }); return; }
  const m = backShape(a.hair);
  if (m) paint(s, m, a.hair === 'curlypony' ? curl : p);
}

/** The crown, fringe and front lengths, drawn over the face and clothes. */
export function drawHairFront(s: Sprite, a: Avatar, hat = false) {
  const p = hairPaint(a), h = a.hair, tex = TEXTURE[h];
  if (h === 'buzz') {
    paint(s, headMask().and(spans(18, 50, () => [CX - 30, CX + 30])).minus(ellipse(75, 52, 21.5, 18)), { ramps: [ramp(a.hairColor)], texture: (x, y) => (noise(x, y) > 0.6 ? -0.8 : 0), alpha: 0.85, outlineTone: 2 });
    return;
  }
  const face = opening(a), back = backShape(h);
  const puff = h === 'cornrows' ? -1.5 : h === 'short' || h === 'pixie' ? 2 : h === 'curlyshort' ? 4 : tex ? 3 : 1.5;
  let front = crownShape(puff);
  const l = LOCK[h];
  if (l) front = front.or(pair(poly(l)));
  if (h === 'curls') front = front.or(ringlets([23, 28], 38, 98));
  if (h === 'bigcurls') front = front.or(ringlets([24, 30, 35], 40, 96, 4.8));
  if (h === 'curlybob') front = front.or(ringlets([24, 29], 38, 78, 4));
  if (h === 'curlyshort') front = union(front, ...[-22, -14, -5, 5, 14, 22].map((d) => ellipse(75 + d, 19 + Math.abs(d) * 0.42, 6.5, 6.5)));
  if (h === 'short' && !hat) front = front.or(poly([[54, 30, 1], [55, 19, 1], [61, 20], [64, 12, 1], [70, 16], [75, 10, 1], [79, 16], [86, 12, 1], [89, 20], [95, 19, 1], [96, 30, 1]]));
  const folds: { mask: Mask; by: number }[] = [];
  const parted = hasFringe(h) ? a.fringe : 'none';
  if (parted === 'middle' || parted === 'curtain' || h === 'afropuffs') folds.push({ mask: line([[75, 17], [75, 28]]), by: -2 });
  if (parted === 'side') folds.push({ mask: line([[67, 18], [65, 28]]), by: -2 });
  const shape = front.minus(face);
  const ropes = ROPES[h];
  const soft = back ? face.or(back) : face;
  const style: Paint = { ...p, folds, soft };
  if (ropes || h === 'bantu') style.texture = sections(h === 'cornrows');
  paint(s, shape, style);
  if (ropes && h !== 'cornrows') drawRopes(s, a, { ...ropes, end: ropes.end - 8 }, ropes.dx.filter((d) => d > 21), 21);
  const tie = (x: number, y: number) => paint(s, ellipse(x, y, 3.2, 3.2), { ramps: [ramp('#f27bb5')], contrast: 1.6 });
  if (h === 'pigtails') for (const side of SIDES) tie(CX + side * 24, 31);
  if (h === 'ponytail') tie(95, 23);
  if (h === 'afropuffs') for (const side of SIDES) tie(CX + side * 20, 27);
}
