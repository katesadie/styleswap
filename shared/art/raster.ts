/**
 * A tiny pixel-art rasteriser with no DOM dependency, so the same code draws
 * in the browser and in Node (tests, contact sheets).
 */
import { BASE, TONES, type RGB, type Ramp } from './color.ts';

export const W = 150;
export const H = 300;

export class Sprite {
  readonly w: number;
  readonly h: number;
  readonly data: Uint8ClampedArray<ArrayBuffer>;
  constructor(w = W, h = H) {
    this.w = w;
    this.h = h;
    this.data = new Uint8ClampedArray(w * h * 4);
  }
  set(x: number, y: number, [r, g, b]: RGB, a = 1) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    const d = this.data;
    const under = d[i + 3]! / 255;
    const out = a + under * (1 - a);
    if (!out) return;
    d[i] = (r * a + d[i]! * under * (1 - a)) / out;
    d[i + 1] = (g * a + d[i + 1]! * under * (1 - a)) / out;
    d[i + 2] = (b * a + d[i + 2]! * under * (1 - a)) / out;
    d[i + 3] = out * 255;
  }
  alpha(x: number, y: number) {
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.data[(y * this.w + x) * 4 + 3]!;
  }
  draw(o: Sprite, dx = 0, dy = 0) {
    for (let y = 0; y < o.h; y++)
      for (let x = 0; x < o.w; x++) {
        const i = (y * o.w + x) * 4;
        const a = o.data[i + 3]!;
        if (a) this.set(x + dx, y + dy, [o.data[i]!, o.data[i + 1]!, o.data[i + 2]!], a / 255);
      }
    return this;
  }
  erase(where: (x: number, y: number) => boolean) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.alpha(x, y) && where(x, y)) this.data[(y * this.w + x) * 4 + 3] = 0;
  }
  bounds() {
    let x0 = this.w, y0 = this.h, x1 = -1, y1 = -1;
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++)
        if (this.alpha(x, y)) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
    return x1 < 0 ? { x: 0, y: 0, w: 1, h: 1 } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
  crop(x: number, y: number, w: number, h: number) {
    const s = new Sprite(w, h);
    s.draw(this, -x, -y);
    return s;
  }
}

/** A set of pixels. It remembers which rows are in use, so work skips the empty ones. */
export class Mask {
  readonly bits = new Uint8Array(W * H);
  top = H;
  bottom = -1;
  has(x: number, y: number) {
    return x >= 0 && y >= 0 && x < W && y < H && this.bits[y * W + x] === 1;
  }
  add(x: number, y: number) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    this.bits[y * W + x] = 1;
    if (y < this.top) this.top = y;
    if (y > this.bottom) this.bottom = y;
  }
  private copy() {
    const m = new Mask();
    m.bits.set(this.bits);
    m.top = this.top;
    m.bottom = this.bottom;
    return m;
  }
  or(o: Mask) {
    const m = this.copy(), a = m.bits, b = o.bits;
    for (let i = o.top * W, end = (o.bottom + 1) * W; i < end; i++) a[i]! |= b[i]!;
    m.top = Math.min(m.top, o.top);
    m.bottom = Math.max(m.bottom, o.bottom);
    return m;
  }
  and(o: Mask) {
    const m = new Mask(), a = this.bits, b = o.bits, c = m.bits;
    m.top = Math.max(this.top, o.top);
    m.bottom = Math.min(this.bottom, o.bottom);
    for (let i = m.top * W, end = (m.bottom + 1) * W; i < end; i++) c[i] = a[i]! & b[i]!;
    return m;
  }
  minus(o: Mask) {
    const m = this.copy(), a = m.bits, b = o.bits;
    for (let i = Math.max(this.top, o.top) * W, end = (Math.min(this.bottom, o.bottom) + 1) * W; i < end; i++) a[i]! &= b[i]! ^ 1;
    return m;
  }
  each(f: (x: number, y: number) => void) {
    for (let y = this.top; y <= this.bottom; y++) for (let x = 0, i = y * W; x < W; x++, i++) if (this.bits[i]) f(x, y);
  }
  grow() {
    const m = new Mask();
    this.each((x, y) => { m.add(x, y); m.add(x + 1, y); m.add(x - 1, y); m.add(x, y + 1); m.add(x, y - 1); });
    return m;
  }
  mirror(cx: number) {
    const m = new Mask();
    this.each((x, y) => m.add(2 * cx - 1 - x, y));
    return m;
  }
}

/** [x, y] is a smooth point; [x, y, 1] is a sharp corner. */
export type Pt = [number, number] | [number, number, 1];

/** Catmull-Rom through the points. */
export function curve(pts: Pt[], closed = true): [number, number][] {
  const out: [number, number][] = [];
  const n = pts.length;
  const at = (i: number) => (closed ? pts[(i + n) % n]! : pts[Math.max(0, Math.min(n - 1, i))]!);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    const steps = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 1.5));
    const t1 = b[2] ? [0, 0] : [(c[0] - a[0]) / 2, (c[1] - a[1]) / 2];
    const t2 = c[2] ? [0, 0] : [(d[0] - b[0]) / 2, (d[1] - b[1]) / 2];
    for (let s = 0; s < steps; s++) {
      const t = s / steps, u = t * t, v = u * t;
      const f = (k: 0 | 1) =>
        (2 * v - 3 * u + 1) * b[k] + (v - 2 * u + t) * t1[k]! + (-2 * v + 3 * u) * c[k] + (v - u) * t2[k]!;
      out.push([f(0), f(1)]);
    }
  }
  if (!closed) out.push([pts[n - 1]![0], pts[n - 1]![1]]);
  return out;
}

export function poly(pts: Pt[]): Mask {
  const p = curve(pts);
  const m = new Mask();
  let lo = H, hi = 0;
  for (const [, y] of p) { if (y < lo) lo = y; if (y > hi) hi = y; }
  for (let y = Math.max(0, Math.floor(lo) - 1); y < Math.min(H, Math.ceil(hi) + 1); y++) {
    const yc = y + 0.5;
    const xs: number[] = [];
    for (let i = 0; i < p.length; i++) {
      const [x1, y1] = p[i]!, [x2, y2] = p[(i + 1) % p.length]!;
      if (y1 <= yc !== y2 <= yc) xs.push(x1 + ((yc - y1) / (y2 - y1)) * (x2 - x1));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2)
      for (let x = Math.ceil(xs[i]! - 0.5); x < xs[i + 1]! - 0.5; x++) m.add(x, y);
  }
  return m;
}

/** Fill between two x-functions, row by row. This is how clothes follow the body. */
export function spans(y0: number, y1: number, f: (y: number) => [number, number] | null): Mask {
  const m = new Mask();
  for (let y = Math.round(y0); y < Math.round(y1); y++) {
    const s = f(y);
    if (s) for (let x = Math.round(s[0]); x < Math.round(s[1]); x++) m.add(x, y);
  }
  return m;
}

export function ellipse(cx: number, cy: number, rx: number, ry: number): Mask {
  return spans(cy - ry, cy + ry, (y) => {
    const k = 1 - ((y + 0.5 - cy) / ry) ** 2;
    return k <= 0 ? null : [cx - rx * Math.sqrt(k), cx + rx * Math.sqrt(k)];
  });
}

export function line(pts: Pt[], width = 1): Mask {
  const m = new Mask();
  for (const [x, y] of curve(pts, false).flatMap((p, i, a) => {
    const q = a[i + 1];
    return q ? [p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] as [number, number]] : [p];
  })) {
    if (width <= 1) m.add(Math.floor(x), Math.floor(y));
    else {
      const r = width / 2;
      for (let j = Math.floor(y - r); j <= y + r; j++)
        for (let i = Math.floor(x - r); i <= x + r; i++)
          if (Math.hypot(i + 0.5 - x, j + 0.5 - y) <= r) m.add(i, j);
    }
  }
  return m;
}

export type PatternFn = (x: number, y: number) => number;

export interface Paint {
  /** ramps[0] is the main colour; a pattern can pick the others. */
  ramps: Ramp[];
  pattern?: PatternFn;
  /** Extra tone offsets, e.g. folds and seams. */
  folds?: { mask: Mask; by: number }[];
  /** Per-pixel texture added to the tone. */
  texture?: (x: number, y: number) => number;
  /** 0 = flat, 1 = normal, 2 = shiny. */
  contrast?: number;
  outline?: boolean;
  /** Tone used on the edge. */
  outlineTone?: number;
  alpha?: number;
  /** Fuzzy edges for fur. */
  fuzzy?: boolean;
  /** Edges touching this area get a gentle line instead of a dark outline. */
  soft?: Mask;
  /** Shade each side of this x separately, as two trouser legs. */
  split?: number;
}

/** Deterministic noise in 0..1, so art never flickers between renders. */
export const noise = (x: number, y: number, seed = 0) => {
  let n = Math.imul(x + 374, 668265263) ^ Math.imul(y + 911, 374761393) ^ Math.imul(seed + 7, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1103515245);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

export function paint(s: Sprite, mask: Mask, p: Paint) {
  const contrast = p.contrast ?? 1;
  let m = mask;
  if (p.fuzzy) {
    m = mask.or(mask.grow().minus(mask).and(checker));
  }
  for (let y = m.top; y <= m.bottom; y++) {
    let x = 0;
    while (x < W) {
      if (!m.has(x, y)) { x++; continue; }
      const start = x;
      do x++; while (m.has(x, y) && x !== p.split);
      const len = x - start;
      for (let i = start; i < x; i++) {
        const t = (i - start + 0.5) / len;
        // Light comes from the upper left; the right side falls into shadow.
        const lit = t < 0.34 ? 1 - ((0.34 - t) / 0.34) ** 2 * 1.5 : 1 - ((t - 0.34) / 0.66) ** 1.6 * 2.4;
        let tone = BASE - 0.15 + (len > 3 ? lit * contrast * 0.95 : 0);
        if (contrast > 1.4 && t > 0.24 && t < 0.38) tone += 0.9;
        for (const f of p.folds ?? []) if (f.mask.has(i, y)) tone += f.by;
        tone += p.texture?.(i, y) ?? 0;
        // A light checker dither softens the step between tones.
        tone += ((i + y) & 1 ? 0.16 : -0.16);
        let q = Math.max(1, Math.min(TONES - 1, Math.round(tone)));
        const edge = !m.has(i - 1, y) || !m.has(i + 1, y) || !m.has(i, y - 1) || !m.has(i, y + 1);
        const ramp = p.ramps[p.pattern?.(i, y) ?? 0] ?? p.ramps[0]!;
        const useMain = edge && p.outline !== false;
        if (useMain) q = p.soft && (p.soft.has(i - 1, y) || p.soft.has(i + 1, y) || p.soft.has(i, y - 1) || p.soft.has(i, y + 1)) ? 2 : (p.outlineTone ?? 0);
        s.set(i, y, (useMain ? p.ramps[0]! : ramp)[q]!, useMain ? 1 : (p.alpha ?? 1));
      }
    }
  }
}

const checker = new Mask();
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (noise(x, y, 5) > 0.45) checker.add(x, y);

/** Stamp an ASCII pixel map. */
export function stamp(s: Sprite, rows: string[], x: number, y: number, key: Record<string, RGB | [RGB, number]>, flip = false) {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const c = key[row[i]!];
      if (!c) continue;
      const px = x + (flip ? row.length - 1 - i : i);
      if (Array.isArray(c[0])) s.set(px, y + j, c[0], c[1] as number);
      else s.set(px, y + j, c as RGB);
    }
  });
}
