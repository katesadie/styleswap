/** Stands everyone together in front of a backdrop. */
import { DEFAULT_AVATAR } from '../catalog.ts';
import type { Photo } from '../schemas.ts';
import { drawDoll } from './index.ts';
import { Sprite } from './raster.ts';
import { drawScene } from './scenes.ts';

export const PHOTO_W = 440, PHOTO_H = 300;

export function drawPhoto(photo: Pick<Photo, 'scene' | 'people'>): Sprite {
  const s = drawScene(photo.scene, PHOTO_W, PHOTO_H);
  const n = photo.people.length, gap = n > 1 ? Math.min(96, (PHOTO_W - 110) / (n - 1)) : 0;
  const x0 = PHOTO_W / 2 - (gap * (n - 1)) / 2 - 75;
  // People at the edges go first, so whoever is in the middle stands in front.
  const order = photo.people.map((p, i) => ({ p, i })).sort((a, b) => Math.abs(b.i - (n - 1) / 2) - Math.abs(a.i - (n - 1) / 2));
  for (const { p, i } of order) {
    const doll = p.look
      ? drawDoll(p.avatar, p.look.items.map((x) => x.spec), p.look)
      : drawDoll(DEFAULT_AVATAR, []);
    if (!p.look) for (let k = 0; k < doll.data.length; k += 4) if (doll.data[k + 3]) doll.data.set([255, 255, 255, 120], k);
    s.draw(doll, Math.round(x0 + i * gap), PHOTO_H - 294);
  }
  return s;
}
