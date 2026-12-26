/** Rules for what can be worn together, and the "Dress me" stylist. */
import { hexToLch } from './art/color.ts';
import { slotOf, type ItemSpec, type Slot } from './catalog.ts';

type Wearable = { id: string; spec: ItemSpec };
const isFull = (i: Wearable) => i.spec.type === 'dress' || i.spec.type === 'jumpsuit';

export function putOn<T extends Wearable>(worn: T[], item: T): T[] {
  const slot = slotOf(item.spec.type);
  return [...worn.filter((w) => {
    const s = slotOf(w.spec.type);
    if (s === slot) return false;
    if (slot === 'dress') return s !== 'bottom' && !(s === 'top' && isFull(item));
    if (s === 'dress') return !(slot === 'bottom' || (slot === 'top' && isFull(w)));
    return true;
  }), item];
}
export const takeOff = <T extends Wearable>(worn: T[], id: string) => worn.filter((w) => w.id !== id);

export const THEMES = {
  anything: { label: 'Surprise me', like: () => 0 },
  pink: { label: 'Mean pink', like: (s: ItemSpec) => { const c = hexToLch(s.color); return c.c > 0.05 && (c.h > -30 && c.h < 20) && c.l > 0.55 ? 3 : 0; } },
  goth: { label: 'Mall goth', like: (s: ItemSpec) => (hexToLch(s.color).l < 0.42 ? 2 : -2) + (s.platform || s.graphic === 'skull' || ['fishnets', 'corset', 'choker', 'studbelt'].includes(s.type) ? 2 : 0) },
  denim: { label: 'Denim day', like: (s: ItemSpec) => (s.finish === 'denim' ? 3 : 0) },
  sporty: { label: 'Sporty', like: (s: ItemSpec) => (['joggers', 'sneakers', 'hightops', 'hoodie', 'ziphoodie', 'cap', 'tank', 'polo', 'leggings'].includes(s.type) ? 3 : ['heels', 'dress', 'corset', 'skirt', 'cowboyboots', 'cowboyhat', 'kneeboots', 'ankleboots', 'handbag', 'pearls', 'studbelt', 'chainbelt'].includes(s.type) ? -2 : 0) },
  party: { label: 'Party', like: (s: ItemSpec) => (['heels', 'dress', 'corset', 'halter', 'tube', 'handbag', 'chainbelt'].includes(s.type) ? 2 : 0) + (['satin', 'glitter', 'leather'].includes(s.finish) ? 1.5 : 0) + (s.length === 'mini' ? 1 : 0) - (['hoodie', 'joggers', 'puffer'].includes(s.type) ? 3 : 0) },
} as const satisfies Record<string, { label: string; like: (s: ItemSpec) => number }>;
export type Theme = keyof typeof THEMES;

const neutral = (s: ItemSpec) => s.finish === 'denim' || hexToLch(s.color).c < 0.045;

/** Colours that sit close together, or opposite each other, go well. */
export function harmony(specs: ItemSpec[]): number {
  let score = 0;
  const loud = specs.filter((s) => !neutral(s));
  for (let i = 0; i < loud.length; i++) for (let j = i + 1; j < loud.length; j++) {
    const d = Math.abs(((hexToLch(loud[i]!.color).h - hexToLch(loud[j]!.color).h + 540) % 360) - 180);
    score += d < 35 ? 1.2 : d > 150 ? 0.4 : -1.2;
  }
  const prints = specs.filter((s) => s.pattern !== 'solid').length;
  return score - Math.max(0, prints - 1) * 2.5;
}

export function dressMe<T extends Wearable>(closet: T[], theme: Theme = 'anything', random: () => number = Math.random): T[] {
  const by = (slot: Slot) => closet.filter((i) => slotOf(i.spec.type) === slot);
  const like = THEMES[theme].like;
  // Themed pieces are far likelier to be drawn, but never guaranteed, so looks vary.
  const pick = (list: T[]) => {
    const weights = list.map((i) => Math.exp(like(i.spec) * 1.3));
    let at = random() * weights.reduce((x, y) => x + y, 0);
    return list.find((_, n) => (at -= weights[n]!) < 0) ?? list.at(-1);
  };
  const extras: [Slot, number][] = [['outer', 0.35], ['hat', 0.35], ['eyewear', 0.35], ['neck', 0.55], ['belt', 0.3], ['legwear', 0.3], ['bag', 0.7]];
  let best: T[] = [], bestScore = -Infinity;
  for (let n = 0; n < 60; n++) {
    let look: T[] = [];
    const add = (i?: T) => { if (i) look = putOn(look, i); };
    const canSplit = by('top').length > 0 && by('bottom').length > 0;
    if (by('dress').length && (!canSplit || random() < 0.25)) { const d = pick(by('dress'))!; if (!isFull(d)) add(pick(by('top'))); add(d); } else { add(pick(by('top'))); add(pick(by('bottom'))); }
    add(pick(by('shoes')));
    for (const [slot, chance] of extras) if (random() < chance) { const i = pick(by(slot)); if (i && like(i.spec) >= 0) add(i); }
    const specs = look.map((i) => i.spec);
    const score = harmony(specs) + specs.reduce((t, s) => t + like(s), 0) / Math.sqrt(specs.length || 1) + random() * 1.5;
    if (score > bestScore) { best = look; bestScore = score; }
  }
  return best;
}
