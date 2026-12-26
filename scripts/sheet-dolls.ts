/** Renders a contact sheet of bodies and heads into .data/ for eyeballing. */
import { BODY_IDS, DEFAULT_AVATAR, EYE_IDS, FRINGE_IDS, HAIR_COLORS, HAIR_IDS, SKINS, type Avatar } from '../shared/catalog.ts';
import { drawBody, drawHairBack, drawHairFront, drawHead } from '../shared/art/doll.ts';
import { Sprite } from '../shared/art/raster.ts';
import { savePng } from './png.ts';

const doll = (o: Partial<Avatar>) => {
  const a = { ...DEFAULT_AVATAR, ...o };
  const s = new Sprite();
  drawHairBack(s, a); drawBody(s, a); drawHead(s, a); drawHairFront(s, a);
  return s;
};
const bodies = new Sprite(6 * 110, 290);
BODY_IDS.forEach((body, i) => bodies.draw(doll({ body, skin: SKINS[i + 1]!, hair: HAIR_IDS[i]!, hairColor: HAIR_COLORS[i]!, eyes: EYE_IDS[i % 4]!, fringe: FRINGE_IDS[i % 4]! }).crop(20, 0, 110, 290), i * 110));
savePng(bodies, '.data/bodies.png', 2);
const heads = new Sprite(6 * 90, 2 * 90);
HAIR_IDS.forEach((hair, i) => heads.draw(doll({ hair, hairColor: HAIR_COLORS[i]!, skin: SKINS[(i * 3) % 8]!, eyes: EYE_IDS[i % 4]!, fringe: FRINGE_IDS[i % 4]!, shadow: i % 3 ? null : '#7fc4f2' }).crop(30, 0, 90, 90), (i % 6) * 90, Math.floor(i / 6) * 90));
savePng(heads, '.data/heads.png', 3);
