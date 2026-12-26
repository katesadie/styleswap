/** Skin, face and hair. */
import type { Avatar } from '../catalog.ts';
import { hexToRgb, ramp, type RGB } from './color.ts';
import { armMask, bodyOf, CX, earMask, footMask, handMask, headMask, legMask, SIDES, torsoMask, Y } from './body.ts';
import { cell } from './fabric.ts';
import { ellipse, line, Mask, noise, paint, poly, spans, stamp, type Pt, type Sprite } from './raster.ts';

export function drawBody(s: Sprite, a: Avatar) {
  const b = bodyOf(a.body);
  const skin = [ramp(a.skin, 'skin')];
  const flat = a.body === 'broad' || a.body === 'athletic';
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
    paint(s, armMask(b, side, Y.shoulder, 148).or(hand), {
      ramps: skin,
      folds: [{ mask: line([[x, 152], [x + side * 0.4, 158]]), by: -1.3 }, { mask: line([[x + side * 2, 152], [x + side * 1.8, 157]]), by: -1 }],
    });
  }
  const torso = torsoMask(b, Y.shoulder - 1, Y.crotch + 3);
  const neck = spans(70, Y.shoulder + 3, (y) => { const w = 5 + Math.max(0, y - 80) * 1.1 + (flat ? 1 : 0); return [CX - w, CX + w]; });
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
  paint(s, torsoMask(b, 92, 118, 0.5).minus(ellipse(CX, 90, 7.5, 6)).or(line([[CX - 9, 85], [CX - 9.5, 94]], 2)).or(line([[CX + 9, 85], [CX + 9.5, 94]], 2)), { ramps: under, outlineTone: 2, folds: [{ mask: line([[CX - 11, 108], [CX - 6, 110], [CX, 108], [CX + 6, 110], [CX + 11, 108]]), by: flat ? 0 : -1 }] });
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
const strands = (seed: number) => (x: number, y: number) => {
  const d = Math.abs(x - CX);
  const n = noise(Math.floor(x / 1), 1, seed);
  // A soft shine band curves around the crown.
  const band = 34 + d * d * 0.018;
  return (n > 0.7 ? -1 : n < 0.22 ? 0.6 : 0) + (y > band - 3 && y < band + 2 + n * 3 ? 1.2 : 0);
};

const sym = (right: Pt[]): Mask => poly([...right, ...right.toReversed().map((p) => [2 * CX - p[0], p[1], ...(p[2] ? [1] : [])] as Pt)]);

function hairPaint(a: Avatar, seed: number, extra: { curly?: boolean; flat?: boolean } = {}) {
  const streak = a.streaks ? ramp(a.streaks) : null;
  return {
    ramps: streak ? [ramp(a.hairColor), streak] : [ramp(a.hairColor)],
    texture: extra.curly
      ? (x: number, y: number) => { const c = cell(x, y, 6, 0.75, 21); return c.d > 3.1 ? -1.9 : c.d < 1.2 ? -0.5 : c.dy < 0 && c.dx < 1.5 ? 1 : c.dx > 1 ? -0.7 : 0; }
      : strands(seed),
    pattern: streak ? (x: number) => (Math.abs(Math.abs(x + 0.5 - CX) - 19) < 3 ? 1 : 0) : undefined,
    contrast: 0.7,
  };
}

const wavy = (y0: number, y1: number, half: (y: number) => number, amp: number, freq: number) =>
  spans(y0, y1, (y) => { const w = half(y) + Math.sin(y * freq) * amp; return [CX - w, CX + w]; });

/** Everything behind the shoulders. */
export function drawHairBack(s: Sprite, a: Avatar) {
  const p = hairPaint(a, 3);
  const curlyP = hairPaint(a, 3, { curly: true });
  switch (a.hair) {
    case 'long': paint(s, sym([[75, 17, 1], [92, 21], [102, 38], [103, 65], [104, 95], [103, 124], [98, 131], [90, 128, 1], [86, 132], [80, 126, 1], [75, 128]]), p); break;
    case 'waves': paint(s, wavy(18, 122, (y) => (y < 40 ? 29 * Math.sqrt(Math.max(0, 1 - ((40 - y) / 24) ** 2)) : 29 + Math.min(3, (y - 40) * 0.08) - Math.max(0, y - 112) * 0.9), 1.7, 0.34), p); break;
    case 'curls': {
      let m = ellipse(75, 47, 32, 33);
      for (let i = 0; i < 9; i++) for (const side of SIDES) m = m.or(ellipse(CX + side * (23 + (i % 2) * 7), 60 + i * 5.2, 8, 7));
      paint(s, m, curlyP); break;
    }
    case 'afro': {
      let m = ellipse(75, 43, 36, 34);
      for (let i = 0; i < 24; i++) { const t = (i / 24) * Math.PI * 2; m = m.or(ellipse(75 + Math.cos(t) * 34, 43 + Math.sin(t) * 32, 4.5, 4.5)); }
      paint(s, m, curlyP); break;
    }
    case 'bob': paint(s, sym([[75, 17, 1], [93, 21], [103, 38], [104, 60], [101, 79], [92, 82, 1], [75, 79]]), p); break;
    case 'ponytail': paint(s, poly([[88, 20], [102, 14], [113, 26], [115, 55], [110, 88], [106, 104, 1], [101, 88], [102, 55], [97, 34]]), p); break;
    case 'pigtails': {
      const m = poly([[95, 30], [107, 24], [116, 38], [117, 68], [111, 100], [106, 112, 1], [102, 96], [104, 66], [99, 44]]);
      paint(s, m, p); paint(s, m.mirror(CX), p); break;
    }
    case 'buns': for (const side of SIDES) paint(s, ellipse(CX + side * 19, 17, 10, 10), { ...p, texture: (x, y) => { const q = Math.hypot(x - CX - side * 19 + 2, y - 15) % 3.2; return q < 1 ? -1 : q > 2.4 ? 0.8 : 0; } }); break;
    case 'braids': for (const side of SIDES)
      paint(s, spans(58, 128, (y) => { const w = 4.6 + Math.sin((y - 58) * 0.9) * 1; const e = y > 122 ? 2.5 : w; const x = CX + side * (22 + Math.min(3, (y - 58) * 0.1)); return [x - e, x + e]; }),
        { ...p, texture: (x, y) => { const k = (y + Math.abs(x - CX - side * 24.5) * 1.2) % 7; return k < 1.3 ? -2.2 : k > 4 ? 0.7 : 0; } });
      break;
    default:
  }
}

/** Long styles fall over the shoulders in front of clothes. */
export function drawHairFront(s: Sprite, a: Avatar, hat = false) {
  const p = hairPaint(a, 9);
  const curly = a.hair === 'curls' || a.hair === 'afro';
  const cp = curly ? hairPaint(a, 9, { curly: true }) : p;
  const face = headMask();
  if (a.hair === 'buzz') {
    const cap = face.and(spans(18, 50, (y) => { const w = y < 34 ? 30 : 30; return [CX - w, CX + w]; })).minus(ellipse(75, 52, 21.5, 18));
    paint(s, cap, { ramps: [ramp(a.hairColor)], texture: (x, y) => (noise(x, y) > 0.6 ? -0.8 : 0), alpha: 0.85 });
    return;
  }
  // Side locks
  const lock: Partial<Record<Avatar['hair'], Pt[]>> = {
    long: [[93, 36, 1], [101, 44], [103, 70], [104, 98], [102, 116], [97, 120, 1], [94, 100], [94, 76], [95, 60], [92, 46]],
    waves: [[93, 36, 1], [102, 46], [101, 60], [106, 74], [102, 88], [106, 102], [100, 114, 1], [95, 100], [98, 88], [93, 76], [96, 60], [92, 46]],
    bob: [[93, 36, 1], [102, 44], [104, 62], [101, 80], [92, 78, 1], [95, 64], [92, 46]],
    pigtails: [[92, 40, 1], [97, 50], [97, 62, 1], [94, 54]],
    ponytail: [[92, 40, 1], [97, 50], [98, 68, 1], [94, 56]],
    buns: [[92, 40, 1], [97, 50], [99, 72, 1], [94, 58]],
    short: [[92, 36, 1], [98, 42], [98, 56, 1], [94, 50]],
    pixie: [[92, 36, 1], [99, 44], [97, 62, 1], [94, 50]],
  };
  const l = lock[a.hair];
  if (l) { const m = poly(l); paint(s, m, cp); paint(s, m.mirror(CX), cp); }
  // Crown, with the hairline cut out by the fringe style
  const puff = a.hair === 'short' || a.hair === 'pixie' ? 2 : curly ? 3 : 1.5;
  const crown = poly([[75, 18 - puff], [91, 22 - puff], [100 + puff / 2, 37], [99, 52, 1], [95, 50, 1], [55, 50, 1], [51, 52, 1], [50 - puff / 2, 37], [59, 22 - puff]]);
  let cut: Mask;
  if (a.fringe === 'full') cut = poly([[54, 53, 1], [54.5, 44, 1], [60, 42.5], [66, 41.5, 1], [68, 42], [75, 41, 1], [82, 42], [85, 41.5, 1], [90, 42.5], [95.5, 44, 1], [96, 53, 1]]);
  else if (a.fringe === 'side') cut = poly([[53, 53, 1], [54, 45], [61, 38], [64, 29, 1], [70, 37], [82, 42], [92, 47], [97, 53, 1]]);
  else if (a.fringe === 'middle') cut = poly([[53, 53, 1], [54, 48], [62, 42], [70, 34], [75, 26, 1], [80, 34], [88, 42], [96, 48], [97, 53, 1]]);
  else cut = poly([[53, 53, 1], [55, 41], [63, 32], [75, 29.5], [87, 32], [95, 41], [97, 53, 1]]);
  const parting = a.fringe === 'middle' ? line([[75, 17], [75, 27]]) : a.fringe === 'side' ? line([[66, 17], [64, 29]]) : new Mask();
  const spiky = a.hair === 'short' && !hat;
  const spikes = poly([[54, 30, 1], [54, 19, 1], [60, 19, 1], [62, 12, 1], [68, 15, 1], [73, 9, 1], [77, 14, 1], [84, 10, 1], [87, 17, 1], [95, 17, 1], [96, 30, 1]]);
  if (!hat || a.fringe !== 'none') paint(s, (spiky ? crown.or(spikes) : crown).minus(cut), { ...cp, folds: [{ mask: parting, by: -2.5 }] });
  if (a.hair === 'pigtails' || a.hair === 'ponytail') for (const side of SIDES)
    if (a.hair === 'pigtails' || side > 0) paint(s, ellipse(a.hair === 'pigtails' ? CX + side * 24 : 95, a.hair === 'pigtails' ? 31 : 23, 3.2, 3.2), { ramps: [ramp('#f27bb5')], contrast: 1.6 });
}
