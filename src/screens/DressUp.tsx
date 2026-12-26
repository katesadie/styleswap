import { useMemo, useState, type FormEvent } from 'react';
import { SLOT_LABEL, slotOf, type Slot } from '../../shared/catalog.ts';
import type { Item } from '../../shared/schemas.ts';
import { dressMe, THEMES, type Theme } from '../../shared/wear.ts';
import type { Game } from '../App.tsx';
import { api } from '../api.ts';
import { Doll, dollSprite, ItemPic, Win } from '../ui.tsx';

const ORDER: Slot[] = ['top', 'bottom', 'dress', 'outer', 'shoes', 'legwear', 'hat', 'eyewear', 'neck', 'belt', 'bag'];
const PAINTS = ['#ffffff', '#dbeafb', '#ffd3e6', '#f27bb5', '#d9309a', '#c9aee8', '#8b5fc0', '#4f8fd8', '#45c0c4', '#a9e0c5', '#b7d43a', '#f7d44c', '#f0863c', '#d0303f', '#7a4a2e', '#2b2530'];
const SCENES = ['plain', 'dots', 'squares', 'stars'] as const;

function Viewer({ slot, game }: { slot: Slot; game: Game }) {
  const items = game.wardrobe.filter((i) => slotOf(i.spec.type) === slot);
  const on = game.worn.find((i) => slotOf(i.spec.type) === slot);
  // Borrowed looks may include something outside the closet list.
  const list: (Item | null)[] = [null, ...items, ...(on && !items.some((i) => i.id === on.id) ? [on] : [])];
  const at = on ? list.findIndex((i) => i?.id === on.id) : 0;
  const show = (n: number) => { const i = list[(n + list.length) % list.length]; if (i) game.wear(i); else if (on) game.remove(on.id); };
  const label = SLOT_LABEL[slot];
  const from = on && game.friendName(on.ownerId);
  return (
    <div className="viewer" role="group" aria-label={label}>
      <div className="screen" title={on?.name}>
        {on ? <ItemPic spec={on.spec} label={on.name} /> : <span className="empty">{label}{items.length ? '' : <small>none yet</small>}</span>}
        {from && <span className="from">{from}’s</span>}
      </div>
      <div className="keys">
        <button type="button" disabled={list.length < 2} onClick={() => show(at - 1)} aria-label={`Previous: ${label}`}>◀</button>
        <button type="button" disabled={!on} onClick={() => show(0)} aria-label={`Take off: ${label}`}>■</button>
        <button type="button" disabled={list.length < 2} onClick={() => show(at + 1)} aria-label={`Next: ${label}`}>▶</button>
      </div>
    </div>
  );
}

export function DressUp({ game }: { game: Game }) {
  const { state, worn, tucked } = game;
  const [paint, setPaint] = useState('#dbeafb');
  const [scene, setScene] = useState<(typeof SCENES)[number]>('plain');
  const [theme, setTheme] = useState<Theme>('anything');
  const [withFriends, setWithFriends] = useState(false);
  const [busy, setBusy] = useState(false);
  const specs = useMemo(() => worn.map((i) => i.spec), [worn]);

  async function style() {
    setBusy(true);
    try {
      let closet = game.wardrobe;
      if (withFriends) {
        const theirs = await Promise.all(state.friends.friends.map((f) => api<Item[]>('GET', `/friends/${f.id}/closet`)));
        closet = [...new Map([...closet, ...theirs.flat()].map((i) => [i.id, i])).values()];
      }
      const look = dressMe(closet, theme);
      if (look.length) game.setLook(look); else game.say('Add some clothes first, then I can dress you.');
    } catch (e) { game.say((e as Error).message); } finally { setBusy(false); }
  }
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const name = String(new FormData(form).get('name'));
    void game.act(() => api('POST', '/outfits', { name, itemIds: worn.map((i) => i.id), tucked }), `Saved “${name}”.`).then((ok) => ok && form.reset());
  };
  function picture() {
    const s = dollSprite(state.me.avatar, specs, tucked);
    const small = document.createElement('canvas');
    small.width = s.w; small.height = s.h;
    small.getContext('2d')!.putImageData(new ImageData(s.data, s.w, s.h), 0, 0);
    const big = document.createElement('canvas');
    big.width = s.w * 4; big.height = s.h * 4;
    const g = big.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.fillStyle = paint; g.fillRect(0, 0, big.width, big.height);
    g.drawImage(small, 0, 0, big.width, big.height);
    const a = document.createElement('a');
    a.href = big.toDataURL('image/png'); a.download = 'my-look.png'; a.click();
  }
  return (
    <div className="dress-screen">
      <section className="leopard" aria-label="My wardrobe">
        <div className="leopard-in">
          <h2>My wardrobe</h2>
          <div className="viewers">
            {ORDER.map((s) => <Viewer key={s} slot={s} game={game} />)}
            <div className="viewer strip">{worn.length > 0 && <button type="button" className="chunky grey" onClick={() => game.setLook([])}>Take it all off</button>}</div>
          </div>
          <div className="style-row">
            <label className="visually" htmlFor="theme">Style</label>
            <select id="theme" value={theme} onChange={(e) => setTheme(e.target.value as Theme)}>{Object.entries(THEMES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}</select>
            <label className="check"><input type="checkbox" checked={withFriends} disabled={!state.friends.friends.length} onChange={(e) => setWithFriends(e.target.checked)} />Use friends’ clothes</label>
            <button type="button" className="chunky blue" disabled={busy} onClick={() => void style()}>Dress me</button>
          </div>
        </div>
      </section>

      <Win title="untitled - My look" className="stage-win">
        <div className="paint">
          <div className={`stage scene-${scene}`} style={{ backgroundColor: paint }}><Doll avatar={state.me.avatar} items={specs} tucked={tucked} label={worn.length ? `Your doll wearing ${worn.map((i) => i.name).join(', ')}` : 'Your doll'} /></div>
          <div className="palette">
            <div className="swatches" role="group" aria-label="Background colour">{PAINTS.map((p) => <button type="button" key={p} style={{ background: p }} aria-label={`Background ${p}`} aria-pressed={paint === p} onClick={() => setPaint(p)} />)}</div>
            <div className="scenes" role="group" aria-label="Background pattern">{SCENES.map((s) => <button type="button" key={s} className={`scene-${s}`} aria-label={`Pattern: ${s}`} aria-pressed={scene === s} onClick={() => setScene(s)} />)}</div>
          </div>
        </div>
      </Win>

      <Win title="Outfits" className="looks-win">
        <div className="wearing">
          <h3>Wearing now</h3>
          {worn.length ? <ul>{worn.map((i) => <li key={i.id}><span>{i.name}{game.friendName(i.ownerId) && <em> from {game.friendName(i.ownerId)}</em>}</span><button type="button" className="x" aria-label={`Take off ${i.name}`} onClick={() => game.remove(i.id)}>×</button></li>)}</ul> : game.wardrobe.length ? <p className="hint">Nothing yet. Use the ◀ ▶ buttons or press “Dress me”.</p> : <p className="hint">Your closet is empty. <button type="button" className="link" onClick={() => game.go('closet')}>Add your first clothes</button></p>}
          <label className="check"><input type="checkbox" checked={tucked} onChange={(e) => game.setLook(worn, e.target.checked)} />Tuck in my top</label>
          <form className="row" onSubmit={save}><input name="name" required maxLength={40} placeholder="Name this look" aria-label="Name this look" /><button className="gloss" disabled={!worn.length}>Save</button></form>
          <button type="button" className="link" onClick={picture}>Download as a picture</button>
        </div>
        <h3>Saved looks</h3>
        <ul className="saved">
          {state.outfits.map((o) => (
            <li key={o.id}>
              <button type="button" className="saved-pic" onClick={() => game.setLook(o.items, o.tucked)} aria-label={`Wear ${o.name}`}><Doll avatar={state.me.avatar} items={o.items.map((i) => i.spec)} tucked={o.tucked} label="" /></button>
              <strong>{o.name}</strong>
              <div className="row"><button type="button" className="link" onClick={() => void game.act(() => api('POST', `/outfits/${o.id}/wear`), 'Counted! Check “most worn” in your closet.')}>Wore it</button><button type="button" className="link" onClick={() => void game.act(() => api('DELETE', `/outfits/${o.id}`), 'Look deleted.')}>Delete</button></div>
            </li>
          ))}
        </ul>
        {!state.outfits.length && <p className="hint">Looks you save appear here.</p>}
      </Win>
    </div>
  );
}
