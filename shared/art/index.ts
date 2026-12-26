/** Public drawing API. */
import { slotOf, type Avatar, type ItemSpec, type Slot } from '../catalog.ts';
import { bodyOf } from './body.ts';
import { drawHoodBack, drawItem, drawLining, isTallBoot } from './clothes.ts';
import { drawBody, drawHairBack, drawHairFront, drawHead } from './doll.ts';
import { Sprite } from './raster.ts';

export { Sprite, W, H } from './raster.ts';

export function drawDoll(a: Avatar, items: ItemSpec[], opts: { tucked?: boolean } = {}): Sprite {
  const s = new Sprite();
  const b = bodyOf(a.body);
  const by = (slot: Slot) => items.filter((i) => slotOf(i.type) === slot);
  const put = (list: ItemSpec[]) => list.forEach((i) => drawItem(s, i, b));
  const hat = by('hat')[0];
  const covered = hat?.type === 'headscarf';
  const bottom = by('bottom')[0] ?? by('dress').find((d) => d.type !== 'dress');
  const legwear = by('legwear'), shoes = by('shoes');
  // Slim trousers go into boots; wide ones fall over them.
  const bootsOver = shoes.some(isTallBoot) && bottom && bottom.fit === 'tight';

  if (!covered) drawHairBack(s, a);
  items.forEach((i) => drawHoodBack(s, i));
  drawBody(s, a);
  put(legwear.filter((i) => i.type !== 'legwarmers'));
  if (!bootsOver) put(shoes);
  if (opts.tucked) { put(by('top')); put(by('bottom')); } else { put(by('bottom')); put(by('top')); }
  put(by('dress'));
  if (bootsOver) put(shoes);
  put(legwear.filter((i) => i.type === 'legwarmers'));
  put(by('belt'));
  if (!covered) put(by('neck').filter((i) => i.type !== 'scarf'));
  put(by('outer'));
  put(by('neck').filter((i) => i.type === 'scarf'));
  drawHead(s, a);
  if (!covered) drawHairFront(s, a, !!hat && hat.type !== 'headband');
  put(by('eyewear'));
  put(by('hat'));
  put(by('bag'));
  return s;
}

/** The item on its own, cropped, for closet shelves. */
export function drawIcon(i: ItemSpec): Sprite {
  const s = new Sprite();
  drawHoodBack(s, i);
  if (slotOf(i.type) === 'outer') drawLining(s, i, bodyOf('average'));
  drawItem(s, i, bodyOf('average'));
  const { x, y, w, h } = s.bounds();
  return s.crop(x - 1, y - 1, w + 2, h + 2);
}
