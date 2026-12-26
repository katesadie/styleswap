/** Public drawing API. */
import { DEFAULT_AVATAR, slotOf, type Avatar, type ItemSpec, type Pose, type Slot } from '../catalog.ts';
import { bodyOf } from './body.ts';
import { BOOT_TOP, drawHoodBack, drawItem, drawLining, hasLegs, isTallBoot } from './clothes.ts';
import { drawBody, drawHairBack, drawHairFront, drawHead } from './doll.ts';
import { Sprite } from './raster.ts';

export { Sprite, W, H } from './raster.ts';

export interface LookOptions { tucked?: boolean; bootsOver?: boolean; pose?: Pose }

export function drawDoll(avatar: Avatar, items: ItemSpec[], opts: LookOptions = {}): Sprite {
  // Dolls saved by an older version may lack newer choices.
  const a = { ...DEFAULT_AVATAR, ...avatar };
  const s = new Sprite();
  const b = bodyOf(a.body, opts.pose);
  const by = (slot: Slot) => items.filter((i) => slotOf(i.type) === slot);
  const put = (list: ItemSpec[], on = s) => list.forEach((i) => drawItem(on, i, b));
  const hat = by('hat')[0];
  const covered = hat?.type === 'headscarf';
  const legwear = by('legwear'), shoes = by('shoes'), lower = [...by('bottom'), ...by('dress')];
  const boot = shoes.find(isTallBoot);
  const legs = lower.find(hasLegs);
  const over = !!opts.bootsOver && !!boot && !!legs;

  /** Hide any part of a sock or boot that would poke out beside the trousers or skirt covering it. */
  const under = (list: ItemSpec[]) => {
    if (!list.length) return;
    const layer = new Sprite();
    put(list, layer);
    if (lower.length) {
      const cover = new Sprite();
      put(lower, cover);
      const { y, h } = cover.bounds();
      layer.erase((px, py) => py < y + h - 1 && !cover.alpha(px, py));
    }
    s.draw(layer);
  };

  if (!covered) drawHairBack(s, a, !!hat && hat.type !== 'headband');
  items.forEach((i) => drawHoodBack(s, i));
  drawBody(s, a, b, !lower.some((i) => i.type === 'dress' || i.type === 'jumpsuit') && !by('top').length);
  under(legwear.filter((i) => i.type !== 'legwarmers'));
  if (!over) under(shoes);
  // Trousers tucked into boots stop just inside them.
  const bottoms = () => by('bottom').forEach((i) => drawItem(s, i, b, over ? BOOT_TOP[boot.type]! + 3 : undefined));
  if (opts.tucked) { put(by('top')); bottoms(); } else { bottoms(); put(by('top')); }
  by('dress').forEach((i) => drawItem(s, i, b, over ? BOOT_TOP[boot.type]! + 3 : undefined));
  if (over) put(shoes);
  const warmers = legwear.filter((i) => i.type === 'legwarmers');
  if (legs) under(warmers); else put(warmers);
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

/** Whether "boots over trousers" would change anything. */
export const canTuckIntoBoots = (items: ItemSpec[]) => items.some(isTallBoot) && items.some(hasLegs);
