/** Minimal PNG writer for contact sheets. */
import { deflateSync, crc32 } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { Sprite } from '../shared/art/raster.ts';

export function savePng(s: Sprite, file: string, scale = 2, bg: [number, number, number] = [222, 234, 248]) {
  const w = s.w * scale, h = s.h * scale;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (((y / scale) | 0) * s.w + ((x / scale) | 0)) * 4, a = s.data[i + 3]! / 255;
    for (let k = 0; k < 3; k++) raw[y * (w * 3 + 1) + 1 + x * 3 + k] = s.data[i + k]! * a + bg[k]! * (1 - a);
  }
  const chunk = (t: string, d: Buffer) => {
    const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(b.length + 8);
    o.writeUInt32BE(d.length, 0); b.copy(o, 4); o.writeUInt32BE(crc32(b), b.length + 4); return o;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
