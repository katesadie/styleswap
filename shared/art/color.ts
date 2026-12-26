/** Colour maths. Ramps are built in OKLCH so every hue shades evenly. */
export type RGB = [number, number, number];

export const hexToRgb = (hex: string): RGB => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const rgbToHex = (c: RGB) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');

const toLinear = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toSrgb = (v: number) =>
  Math.round(255 * Math.min(1, Math.max(0, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)));

export interface LCH { l: number; c: number; h: number }

export function hexToLch(hex: string): LCH {
  const [r, g, b] = hexToRgb(hex).map(toLinear) as RGB;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    c: Math.hypot(A, B),
    h: (Math.atan2(B, A) * 180) / Math.PI,
  };
}

export function lchToRgb({ l, c, h }: LCH): RGB {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    toSrgb(4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S),
    toSrgb(-1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S),
    toSrgb(-0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S),
  ];
}

/** Tone 0 is the outline, 4 is the base colour, 6 is the highlight. */
export const TONES = 7;
export const BASE = 4;
export type Ramp = RGB[];

const towards = (h: number, target: number, amount: number) => {
  const d = ((target - h + 540) % 360) - 180;
  return h + Math.max(-amount, Math.min(amount, d));
};

const cache = new Map<string, Ramp>();
export function ramp(hex: string, kind: 'cloth' | 'skin' = 'cloth'): Ramp {
  const key = kind + hex;
  const hit = cache.get(key);
  if (hit) return hit;
  const { l, c, h } = hexToLch(hex);
  const skin = kind === 'skin';
  const grey = c < 0.025;
  const step = (dl: number, chroma: number, shift: number) => {
    const target = dl < 0 ? (skin ? 25 : 300) : 90;
    const hue = grey ? (dl < 0 ? 300 : 280) : towards(h, target, shift);
    return lchToRgb({
      l: Math.max(0.1, Math.min(1, l + dl)),
      c: grey ? Math.max(c, dl < 0 && l > 0.6 ? 0.022 : 0.012) : c * chroma,
      h: hue,
    });
  };
  // Dark clothes need visible light tones; pale clothes need visible shadows.
  const k = 0.55 + l * 0.55;
  const up = l < 0.35 ? 1.5 : 1;
  const out = [
    lchToRgb({ l: skin ? l * 0.42 : Math.max(0.13, l * 0.4), c: grey ? 0.03 : Math.min(0.11, c * 0.75), h: grey ? 310 : towards(h, skin ? 25 : 320, 22) }),
    step(-0.25 * k, 0.95, 18),
    step(-0.16 * k, 1, 13),
    step(-0.075 * k, 1.02, 7),
    hexToRgb(hex),
    step(0.055 * up, 0.92, 6),
    step(0.12 * up, 0.72, 12),
  ];
  cache.set(key, out);
  return out;
}
