/** Body geometry. Clothes read these functions, so one garment fits every body. */
import type { Avatar, Pose } from '../catalog.ts';
import { ellipse, line, Mask, poly, spans } from './raster.ts';

export const CX = 75;
export const Y = { headTop: 22, chin: 75, neck: 82, shoulder: 85, armpit: 98, bust: 104, waist: 122, hip: 141, crotch: 149, knee: 206, calf: 222, ankle: 261, sole: 275, wrist: 147 } as const;

interface Shape { shoulder: number; bust: number; waist: number; hip: number; thigh: number; calf: number; arm: number }
const SHAPES: Record<Avatar['body'], Shape> = {
  slim: { shoulder: 17, bust: 12, waist: 10.2, hip: 14.5, thigh: 7, calf: 4.8, arm: 3.4 },
  average: { shoulder: 18, bust: 13.2, waist: 11.4, hip: 17, thigh: 8.2, calf: 5.5, arm: 3.9 },
  curvy: { shoulder: 18, bust: 13.8, waist: 12.2, hip: 20, thigh: 9.8, calf: 6.2, arm: 4.3 },
  full: { shoulder: 20, bust: 18, waist: 17.6, hip: 22.5, thigh: 11, calf: 7, arm: 5.3 },
  athletic: { shoulder: 20, bust: 14.8, waist: 12.8, hip: 16.5, thigh: 8.6, calf: 6.2, arm: 4.6 },
  broad: { shoulder: 22, bust: 16.8, waist: 15.4, hip: 16.5, thigh: 8.6, calf: 6, arm: 5 },
};

const lerpKeys = (keys: [number, number][]) => (y: number) => {
  if (y <= keys[0]![0]) return keys[0]![1];
  for (let i = 1; i < keys.length; i++) {
    const [y1, v1] = keys[i]!;
    if (y <= y1) {
      const [y0, v0] = keys[i - 1]!;
      const t = (y - y0) / (y1 - y0);
      return v0 + (v1 - v0) * t * t * (3 - 2 * t);
    }
  }
  return keys.at(-1)![1];
};

export interface Body {
  id: Avatar['body'];
  pose: Pose;
  /** The bent arm of a pose: shoulder, elbow, wrist. Always on the side without the handbag. */
  bent: [number, number][] | null;
  shape: Shape;
  /** Half width of the torso at a height. */
  torso(y: number): number;
  /** Leg centre offset and half width. */
  leg(y: number): { c: number; r: number };
  arm(y: number): { c: number; r: number };
}

const bodies = new Map<string, Body>();
export function bodyOf(id: Avatar['body'], pose: Pose = 'stand'): Body {
  const hit = bodies.get(id + pose);
  if (hit) return hit;
  const s = SHAPES[id];
  const torso = lerpKeys([[Y.neck, 5], [Y.shoulder + 1, Math.max(s.bust, s.shoulder - 3)], [Y.shoulder + 5, Math.max(s.bust, s.shoulder - 2.5)], [Y.armpit, s.bust], [Y.waist, s.waist], [Y.hip, s.hip], [Y.crotch + 2, s.hip - 0.4]]);
  const legR = lerpKeys([[Y.crotch, s.thigh], [Y.knee, s.calf - 0.2], [Y.calf, s.calf], [Y.ankle, 3.2], [Y.sole, 3.2]]);
  const legC = lerpKeys([[Y.crotch, s.hip - s.thigh], [Y.knee, Math.max(7.4, s.hip * 0.5)], [Y.ankle, 7.6], [Y.sole, 7.8]]);
  const armR = lerpKeys([[Y.shoulder, s.arm + 0.4], [Y.waist - 4, s.arm - 0.4], [Y.wrist, 2.5]]);
  const armC = lerpKeys([[Y.shoulder, s.shoulder - s.arm * 0.7], [Y.waist - 4, Math.max(s.shoulder + 2, s.waist + 8)], [Y.wrist, Math.max(s.shoulder + 5, s.hip + 5)]]);
  const sx = CX + s.shoulder - s.arm * 0.7;
  const bent: Body['bent'] = pose === 'hip' ? [[sx, 89], [sx + 14, 113], [CX + s.waist + 1, 132]] : pose === 'wave' ? [[sx, 89], [sx + 17, 106], [sx + 29, 78]] : pose === 'peace' ? [[sx, 89], [sx + 14, 113], [sx + 25, 90]] : null;
  const b: Body = { id, pose, bent, shape: s, torso, leg: (y) => ({ c: legC(y), r: legR(y) }), arm: (y) => ({ c: armC(y), r: armR(y) }) };
  bodies.set(id + pose, b);
  return b;
}

export const SIDES = [-1, 1] as const;
export type Side = (typeof SIDES)[number];

export const legMask = (b: Body, side: Side, y0: number, y1: number, ease = 0) =>
  spans(y0, y1, (y) => {
    const { c, r } = b.leg(y);
    return [CX + side * c - r - ease, CX + side * c + r + ease];
  });

export const armMask = (b: Body, side: Side, y0: number, y1: number, ease: number | ((y: number) => number) = 0) => {
  if (side > 0 && b.bent) return bentArm(b, y0, y1, ease);
  return spans(y0, y1, (y) => {
    const { c, r } = b.arm(y);
    const e = typeof ease === 'number' ? ease : ease(y);
    // Round off the shoulder.
    const cap = y < Y.shoulder + 5 ? Math.sqrt(Math.max(0, 1 - ((Y.shoulder + 5 - y) / 6) ** 2)) : 1;
    return [CX + side * c - (r + e) * (side < 0 ? cap : 1), CX + side * c + (r + e) * (side > 0 ? cap : 1)];
  });
};

/** Sleeves are described by height on a hanging arm; here that height becomes distance along a bent one. */
function bentArm(b: Body, y0: number, y1: number, ease: number | ((y: number) => number)): Mask {
  const m = new Mask();
  const [a, e, w] = b.bent as [[number, number], [number, number], [number, number]];
  for (let y = Math.max(y0, Y.shoulder); y < Math.min(y1, Y.wrist + 1); y += 0.5) {
    const t = (y - Y.shoulder) / (Y.wrist - Y.shoulder);
    const [p, q, k] = t < 0.5 ? [a, e, t * 2] : [e, w, t * 2 - 1];
    const r = b.arm(y).r + (typeof ease === 'number' ? ease : ease(y)) - 0.3;
    const x = p[0] + (q[0] - p[0]) * k, yy = p[1] + (q[1] - p[1]) * k;
    for (let j = Math.floor(yy - r); j <= yy + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) if (Math.hypot(i + 0.5 - x, j + 0.5 - yy) <= r) m.add(i, j);
  }
  return m;
}

export const torsoMask = (b: Body, y0: number, y1: number, ease: number | ((y: number) => number) = 0) =>
  spans(y0, y1, (y) => {
    const w = b.torso(y) + (typeof ease === 'number' ? ease : ease(y));
    return [CX - w, CX + w];
  });

export const handMask = (b: Body, side: Side): Mask => {
  if (side > 0 && b.bent) {
    const [x, y] = b.bent[2]!;
    if (b.pose === 'hip') return ellipse(x, y, 4, 3);
    const palm = ellipse(x + 0.5, y - 4, 4, 4.5);
    return b.pose === 'peace'
      ? palm.or(line([[x - 1, y - 6], [x - 3, y - 14]], 2.4)).or(line([[x + 2, y - 6], [x + 4, y - 14]], 2.4))
      : [-3, -0.5, 2, 4].reduce((m, d) => m.or(line([[x + d * 0.8, y - 6], [x + d * 1.5, y - 13 + Math.abs(d - 0.5)]], 2)), palm).or(line([[x - 3, y - 3], [x - 6.5, y - 6]], 2));
  }
  const x = CX + side * b.arm(Y.wrist).c;
  return poly([[x - side * 2.4, 145, 1], [x + side * 2.6, 145, 1], [x + side * 3.6, 151], [x + side * 2.4, 158], [x - side * 0.6, 160], [x - side * 2.2, 155], [x - side * 3.6, 154], [x - side * 3.4, 149]]);
};

export const footMask = (side: Side): Mask => {
  const x = CX + side * 7.7;
  return poly([[x - 3.2, 259, 1], [x + 3.2, 259, 1], [x + 3.4 + (side > 0 ? 1.2 : 0), 268], [x + 4 + (side > 0 ? 1.6 : 0), 274], [x, 276], [x - 4 - (side < 0 ? 1.6 : 0), 274], [x - 3.4 - (side < 0 ? 1.2 : 0), 268]]);
};

export const headMask = (): Mask =>
  poly([[75, 21], [89, 25], [97, 37], [97.5, 50], [94, 61], [86, 70], [78, 75], [75, 75.6], [72, 75], [64, 70], [56, 61], [52.5, 50], [53, 37], [61, 25]]);

export const earMask = (side: Side) => ellipse(CX + side * 23, 54, 3, 5);
