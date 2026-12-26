import { describe, expect, it } from 'vitest';
import { BODY_IDS, DEFAULT_AVATAR, EYE_IDS, FINISHES, FRINGE_IDS, HAIR_GROUPS, HAIR_IDS, HIGHLIGHT_IDS, makeSpec, PATTERNS, POSES, SKINS, TYPE_IDS, type ItemSpec } from '../shared/catalog.ts';
import { bodyOf, Y } from '../shared/art/body.ts';
import { drawDoll, drawIcon } from '../shared/art/index.ts';
import { drawPhoto, PHOTO_W } from '../shared/art/photo.ts';
import { SCENE_IDS } from '../shared/art/scenes.ts';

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
  it('gives every body straight sides from armpit to waist', () => {
    for (const id of BODY_IDS) for (let y: number = Y.armpit; y < Y.waist; y++) expect(bodyOf(id).torso(y + 1)).toBeLessThanOrEqual(bodyOf(id).torso(y) + 0.01);
  });
  it('never lets boots or socks poke out beside trousers', () => {
    const RED = '#ff0000';
    const legs: ItemSpec[] = [makeSpec('jeans'), makeSpec('jeans', { fit: 'tight' }), makeSpec('leggings'), makeSpec('cargos'), makeSpec('joggers'), makeSpec('jeans', { fit: 'flare' })];
    for (const body of BODY_IDS) for (const leg of legs) for (const hidden of [makeSpec('kneeboots', { color: RED }), makeSpec('fluffyboots', { color: RED }), makeSpec('kneesocks', { color: RED })]) {
      const s = drawDoll({ ...DEFAULT_AVATAR, body }, [leg, hidden]);
      let red = 0;
      for (let y = 200; y < 255; y++) for (let x = 0; x < s.w; x++) { const i = (y * s.w + x) * 4; if (s.data[i + 3]! && s.data[i]! > 130 && s.data[i + 1]! < 60 && s.data[i + 2]! < 90) red++; }
      expect([body, leg.type, leg.fit, hidden.type, red]).toEqual([body, leg.type, leg.fit, hidden.type, 0]);
    }
  });
  it('shows boots over trousers when asked', () => {
    const look = [makeSpec('jeans'), makeSpec('kneeboots')];
    expect(same(drawDoll(DEFAULT_AVATAR, look).data, drawDoll(DEFAULT_AVATAR, look, { bootsOver: true }).data)).toBe(false);
  });
  it('lists every hairstyle exactly once, each looking different', () => {
    expect(Object.values(HAIR_GROUPS).flat().sort()).toEqual([...HAIR_IDS].sort());
    const seen = new Set(HAIR_IDS.map((hair) => Buffer.from(drawDoll({ ...DEFAULT_AVATAR, hair }, []).data).toString('base64')));
    expect(seen.size).toBe(HAIR_IDS.length);
  });
  it('draws every highlight style and pose differently', () => {
    const looks = [...HIGHLIGHT_IDS.map((highlights) => drawDoll({ ...DEFAULT_AVATAR, streaks: '#f27bb5', highlights }, [])), ...POSES.map((pose) => drawDoll(DEFAULT_AVATAR, [], { pose }))];
    expect(new Set(looks.map((s) => Buffer.from(s.data).toString('base64'))).size).toBe(HIGHLIGHT_IDS.length + POSES.length);
  });
  it('fits one to six people in every photo backdrop', () => {
    const look = { items: [], tucked: false, bootsOver: false, pose: 'wave' as const };
    for (const scene of SCENE_IDS) for (let n = 1; n <= 6; n++) {
      const people = Array.from({ length: n }, (_, i) => ({ id: String(i), displayName: '', avatar: DEFAULT_AVATAR, look: i ? look : null }));
      expect(drawPhoto({ scene, people }).w).toBe(PHOTO_W);
    }
  });
});
