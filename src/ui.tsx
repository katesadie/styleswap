import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import type { Avatar, ItemSpec } from '../shared/catalog.ts';
import { drawDoll, drawIcon, type LookOptions, type Sprite } from '../shared/art/index.ts';

const cache = new Map<string, Sprite>();
export function cached(key: string, draw: () => Sprite) {
  let s = cache.get(key);
  if (!s) {
    if (cache.size > 1500) cache.clear();
    cache.set(key, (s = draw()));
  }
  return s;
}

export function Pixels({ sprite, label, className = '' }: { sprite: Sprite; label: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { ref.current?.getContext('2d')?.putImageData(new ImageData(sprite.data, sprite.w, sprite.h), 0, 0); }, [sprite]);
  return <canvas ref={ref} width={sprite.w} height={sprite.h} role="img" aria-label={label} className={'pixels ' + className} />;
}
export function ItemPic({ spec, label = '' }: { spec: ItemSpec; label?: string }) {
  return <Pixels sprite={cached(JSON.stringify(spec), () => drawIcon(spec))} label={label} className="item-pic" />;
}
export const dollSprite = (avatar: Avatar, items: ItemSpec[], o: LookOptions = {}) => cached(JSON.stringify([avatar, items, o.tucked, o.bootsOver, o.pose]), () => drawDoll(avatar, items, o));
const NONE: ItemSpec[] = [];
export function Doll({ avatar, items = NONE, opts = {}, label, crop }: { avatar: Avatar; items?: ItemSpec[]; opts?: LookOptions; label: string; crop?: 'face' | 'bust' }) {
  const { tucked = false, bootsOver = false, pose = 'stand' } = opts;
  const sprite = useMemo(() => {
    const s = dollSprite(avatar, items, { tucked, bootsOver, pose });
    return crop === 'face' ? s.crop(33, 0, 84, 84) : crop === 'bust' ? s.crop(35, 4, 80, 80) : s.crop(13, 0, 124, 290);
  }, [avatar, items, tucked, bootsOver, pose, crop]);
  return <Pixels sprite={sprite} label={label} className={'doll ' + (crop ?? '')} />;
}

export function Win({ title, children, className = '', actions }: { title: string; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <section className={'win ' + className} aria-label={title}>
      <header className="titlebar"><img src="/icon.svg" alt="" /><h2>{title}</h2><div className="title-actions">{actions}</div></header>
      <div className="win-body">{children}</div>
    </section>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close(); }, []);
  return (
    <dialog ref={ref} className="win modal" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <header className="titlebar"><img src="/icon.svg" alt="" /><h2>{title}</h2><button type="button" className="x" onClick={onClose} aria-label="Close">×</button></header>
      <div className="win-body">{children}</div>
    </dialog>
  );
}

export function savePicture(s: Sprite, name: string, scale: number, behind?: (g: CanvasRenderingContext2D) => void) {
  const small = document.createElement('canvas');
  small.width = s.w; small.height = s.h;
  small.getContext('2d')!.putImageData(new ImageData(s.data, s.w, s.h), 0, 0);
  const big = document.createElement('canvas');
  big.width = s.w * scale; big.height = s.h * scale;
  const g = big.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  behind?.(g);
  g.drawImage(small, 0, 0, big.width, big.height);
  const a = document.createElement('a');
  a.href = big.toDataURL('image/png'); a.download = name; a.click();
}
