import { describe, expect, it } from 'vitest';
import { makeSpec, slotOf, type ItemSpec, type TypeId } from '../shared/catalog.ts';
import { hexToLch } from '../shared/art/color.ts';
import { describe as read } from '../shared/describe.ts';
import { CLOSETS } from '../server/seed.ts';
import { dressMe, harmony, putOn } from '../shared/wear.ts';

const it_ = (type: TypeId, over: Partial<ItemSpec> = {}) => ({ id: type + (over.color ?? ''), spec: makeSpec(type, over) });
const types = (l: { spec: ItemSpec }[]) => l.map((i) => i.spec.type).sort();

describe('getting dressed', () => {
  const outfit = [it_('tshirt'), it_('jeans'), it_('sneakers')];
  it('swaps within a slot', () => expect(types(putOn(outfit, it_('skirt')))).toEqual(['skirt', 'sneakers', 'tshirt']));
  it('a dress replaces top and bottom', () => expect(types(putOn(outfit, it_('dress')))).toEqual(['dress', 'sneakers']));
  it('dungarees keep the top', () => expect(types(putOn(outfit, it_('dungarees')))).toEqual(['dungarees', 'sneakers', 'tshirt']));
  it('a top replaces a dress but goes under dungarees', () => {
    expect(types(putOn([it_('dress')], it_('tank')))).toEqual(['tank']);
    expect(types(putOn([it_('dungarees')], it_('tank')))).toEqual(['dungarees', 'tank']);
  });
  it('trousers replace any one-piece', () => expect(types(putOn([it_('dungarees')], it_('jeans')))).toEqual(['jeans']));
});

describe('the stylist', () => {
  const closet = [it_('tshirt'), it_('tank'), it_('jeans'), it_('skirt'), it_('dress'), it_('sneakers'), it_('heels'), it_('handbag'), it_('beanie')];
  it('always makes a wearable outfit', () => {
    for (let n = 0; n < 40; n++) {
      const look = dressMe(closet);
      const slots = look.map((i) => slotOf(i.spec.type));
      expect(new Set(slots).size).toBe(slots.length);
      expect(slots.includes('dress') || (slots.includes('top') && slots.includes('bottom'))).toBe(true);
      expect(slots).toContain('shoes');
    }
  });
  it('sticks to its theme in a real closet', () => {
    const real = CLOSETS.flatMap((c) => c.items).map((text, n) => ({ id: String(n), spec: read(text).spec }));
    const looks = (theme: Parameters<typeof dressMe>[1]) => Array.from({ length: 40 }, () => dressMe(real, theme)).flat().map((i) => i.spec);
    const share = (list: ItemSpec[], f: (s: ItemSpec) => boolean) => list.filter(f).length / list.length;
    expect(share(looks('goth'), (s) => hexToLch(s.color).l < 0.42)).toBeGreaterThan(0.85);
    expect(share(looks('sporty').filter((s) => slotOf(s.type) === 'shoes'), (s) => s.type === 'sneakers' || s.type === 'hightops')).toBeGreaterThan(0.85);
    expect(share(looks('party').filter((s) => slotOf(s.type) === 'shoes'), (s) => s.type === 'heels')).toBeGreaterThan(0.7);
  });
  it('copes with an empty closet', () => expect(dressMe([])).toEqual([]));
  it('prefers calm colours and one print', () => {
    expect(harmony([makeSpec('tshirt', { color: '#d0303f' }), makeSpec('skirt', { color: '#4f9b58' })])).toBeLessThan(harmony([makeSpec('tshirt', { color: '#d0303f' }), makeSpec('jeans')]));
    expect(harmony([makeSpec('tshirt', { pattern: 'plaid' }), makeSpec('skirt', { pattern: 'zebra' })])).toBeLessThan(0.5);
  });
});
