import { describe as group, expect, it } from 'vitest';
import { COLOURS, describe } from '../shared/describe.ts';
import { TYPE_IDS, TYPES } from '../shared/catalog.ts';

const cases: [string, object][] = [
  ['baggy light blue jeans', { type: 'jeans', fit: 'baggy' }],
  ['a black leather jacket with fur trim', { type: 'jacket', finish: 'leather', color: COLOURS.black, trim: true }],
  ['pink baby tee with a white butterfly', { type: 'tshirt', length: 'mini', graphic: 'butterfly', color: COLOURS.pink, accent: COLOURS.white }],
  ['black tee with pink star', { type: 'tshirt', color: COLOURS.black, accent: COLOURS.pink, graphic: 'star' }],
  ['denim mini skirt', { type: 'skirt', finish: 'denim', length: 'mini' }],
  ['red plaid pleated skirt', { type: 'skirt', pattern: 'plaid', cut: 'pleated', color: COLOURS.red }],
  ['white takkies', { type: 'sneakers', color: COLOURS.white }],
  ['my navy striped jersey', { type: 'sweater', pattern: 'stripes', color: COLOURS.navy }],
  ['knee high white boots', { type: 'kneeboots', color: COLOURS.white }],
  ['chunky black platform boots', { type: 'ankleboots', platform: true }],
  ['off the shoulder floral dress', { type: 'dress', neckline: 'offshoulder', pattern: 'floral' }],
  ['long sleeve green top', { type: 'tshirt', sleeve: 'long', color: COLOURS.green }],
  ['leopard print fur coat', { type: 'coat', finish: 'fluffy', pattern: 'leopard' }],
  ['blck hodie', { type: 'hoodie', color: COLOURS.black }],
  ['dress with short sleeves', { type: 'dress', sleeve: 'short' }],
  ['cowboy hat', { type: 'cowboyhat' }],
  ['cargo shorts', { type: 'shorts' }],
  ['silver chain belt', { type: 'chainbelt', color: COLOURS.silver }],
  ['cherry red handbag', { type: 'handbag' }],
  ['pink doek', { type: 'headscarf', color: COLOURS.pink }],
];

group('describing clothes', () => {
  it.each(cases)('%s', (text, want) => expect(describe(text).spec).toMatchObject(want));
  it('understands the display name of every garment', () => {
    for (const t of TYPE_IDS) expect([t, describe(TYPES[t][1]).spec.type]).toEqual([t, t]);
  });
  it('says when it had to guess', () => {
    const d = describe('blorptastic zzz');
    expect(d.guessedType).toBe(true);
    expect(d.ignored).toEqual(['blorptastic', 'zzz']);
  });
  it('copes with empty and hostile input', () => {
    for (const t of ['', '   ', '<script>', '__proto__ constructor', '👗👗', 'a'.repeat(5000)]) expect(describe(t).spec.type).toBe('tshirt');
  });
  it('never hides a picture by matching its colour to the fabric', () => {
    const { spec } = describe('white tee with a heart');
    expect(spec.accent).not.toBe(spec.color);
  });
});
