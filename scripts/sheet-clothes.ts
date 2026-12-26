/** Renders every garment, plus dressed dolls, into .data/. */
import { BODY_IDS, DEFAULT_AVATAR, HAIR_COLORS, HAIR_IDS, makeSpec as m, SKINS, TYPE_IDS, type Avatar, type ItemSpec } from '../shared/catalog.ts';
import { drawDoll, drawIcon, Sprite } from '../shared/art/index.ts';
import { savePng } from './png.ts';

const cols = 13, cw = 62, ch = 150;
const icons = new Sprite(cols * cw, Math.ceil(TYPE_IDS.length / cols) * ch);
TYPE_IDS.forEach((t, i) => { const s = drawIcon(m(t)); icons.draw(s, (i % cols) * cw + ((cw - s.w) >> 1), Math.floor(i / cols) * ch + ((ch - s.h) >> 1)); });
savePng(icons, '.data/icons.png', 2);

const looks: ItemSpec[][] = [
  [m('tshirt', { color: '#f27bb5', graphic: 'heart', length: 'mini', fit: 'tight', trim: true }), m('skirt', { finish: 'denim', color: '#5b80b2', cut: 'ruffle' }), m('kneeboots', { color: '#f27bb5', platform: true }), m('handbag', { color: '#f27bb5' }), m('shieldshades', { color: '#f27bb5' })],
  [m('tank', { length: 'short' }), m('cargos', { pattern: 'camo' }), m('ankleboots', { platform: true }), m('beanie', { color: '#5b1f2b' }), m('necklace', { graphic: 'star' })],
  [m('halter', { pattern: 'tiedye', color: '#8fd6a5', accent: '#f59ac6', length: 'mini' }), m('jeans', { fit: 'flare' }), m('studbelt'), m('heels'), m('shoulderbag'), m('sunglasses')],
  [m('dress', { pattern: 'floral', color: '#7fc4f2', trim: true }), m('cardigan', { color: '#ffffff', length: 'short' }), m('flats', { color: '#7fc4f2' }), m('pearls')],
  [m('hoodie', { color: '#8b5fc0', graphic: 'star' }), m('joggers', { color: '#2b2530' }), m('sneakers'), m('cap', { color: '#8b5fc0' }), m('crossbody')],
  [m('shirt', { pattern: 'plaid', color: '#b8303a', accent: '#f2c14e' }), m('jeans', { fit: 'baggy' }), m('hightops'), m('glasses')],
  [m('cami', { color: '#2b2530' }), m('jacket', { finish: 'fluffy', pattern: 'leopard', color: '#d9a566', trim: true, accent: '#efe3cc' }), m('leggings'), m('kneeboots', { color: '#8b2f2f' })],
  [m('turtleneck', { pattern: 'stripes' }), m('skirt', { cut: 'pleated', pattern: 'plaid', color: '#c04a55' }), m('kneesocks'), m('loafers', { platform: true }), m('beret'), m('tote', { graphic: 'cherry', accent: '#d0305a' })],
  [m('corset', { color: '#6b2a48' }), m('skirt', { length: 'long', color: '#2b2530' }), m('blazer'), m('choker')],
  [m('tshirt', { fit: 'baggy', graphic: 'skull', color: '#2b2530' }), m('shorts', { finish: 'cotton', color: '#c9b48a', length: 'long', fit: 'baggy' }), m('puffer', { color: '#4f8fd8' }), m('sneakers')],
  [m('tshirt', { pattern: 'stripes', accent: '#d0305a', color: '#ffffff' }), m('dungarees'), m('headscarf', { color: '#f59ac6' }), m('sandals')],
  [m('coat', { trim: true, accent: '#efe3cc' }), m('sweater', { color: '#efe3cc' }), m('trousers', { fit: 'flare', color: '#7a4a2e' }), m('cowboyhat'), m('scarf', { color: '#b8303a' })],
];
const sheet = new Sprite(6 * 118, 2 * 290);
looks.forEach((l, i) => {
  const a: Avatar = { ...DEFAULT_AVATAR, body: BODY_IDS[i % 6]!, skin: SKINS[(i * 3 + 1) % 8]!, hair: HAIR_IDS[(i * 5) % 12]!, hairColor: HAIR_COLORS[(i * 7) % 12]! };
  sheet.draw(drawDoll(a, l).crop(16, 0, 118, 290), (i % 6) * 118, Math.floor(i / 6) * 290);
});
savePng(sheet, '.data/looks.png', 2);
