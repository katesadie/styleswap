import { describe, expect, it } from 'vitest';
import { BODY_IDS, DEFAULT_AVATAR, EYE_IDS, FINISHES, FRINGE_IDS, HAIR_IDS, makeSpec, PATTERNS, SKINS, TYPE_IDS } from '../shared/catalog.ts';
import { drawDoll, drawIcon } from '../shared/art/index.ts';

const same = (a: Uint8ClampedArray, b: Uint8ClampedArray) => Buffer.from(a).equals(Buffer.from(b));

describe('pixel art', () => {
  it.each(TYPE_IDS)('draws %s on every body, changing the doll', (type) => {
    for (const body of BODY_IDS) {
      const a = { ...DEFAULT_AVATAR, body };
      expect(same(drawDoll(a, []).data, drawDoll(a, [makeSpec(type, { color: '#33aa55' })]).data)).toBe(false);
    }
    const icon = drawIcon(makeSpec(type));
    expect(icon.w).toBeGreaterThan(5);
    expect(icon.w).toBeLessThan(120);
  });
  it('is deterministic', () => {
    const go = () => drawDoll(DEFAULT_AVATAR, [makeSpec('dress', { pattern: 'floral', finish: 'fluffy' })]).data;
    expect(same(go(), go())).toBe(true);
  });
  it('draws every pattern and finish differently from plain cotton', () => {
    const plain = drawIcon(makeSpec('tshirt')).data;
    for (const pattern of PATTERNS) if (pattern !== 'solid') expect([pattern, same(plain, drawIcon(makeSpec('tshirt', { pattern })).data)]).toEqual([pattern, false]);
    for (const finish of FINISHES) if (finish !== 'cotton') expect([finish, same(plain, drawIcon(makeSpec('tshirt', { finish })).data)]).toEqual([finish, false]);
  });
  it('draws every head', () => {
    for (const hair of HAIR_IDS) for (const fringe of FRINGE_IDS) for (const eyes of EYE_IDS)
      expect(drawDoll({ ...DEFAULT_AVATAR, hair, fringe, eyes, skin: SKINS[0]! }, []).bounds().h).toBeGreaterThan(200);
  });
});
