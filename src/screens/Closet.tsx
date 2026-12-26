import { useDeferredValue, useMemo, useState, type FormEvent } from 'react';
import { CUTS, FINISHES, FITS, GRAPHICS, LENGTHS, NECKLINES, PATTERNS, SLEEVES, SLOT_LABEL, SLOTS, slotOf, TYPE_IDS, TYPES, type ItemSpec, type Slot } from '../../shared/catalog.ts';
import { COLOURS, describe } from '../../shared/describe.ts';
import type { Item } from '../../shared/schemas.ts';
import type { Game } from '../App.tsx';
import { api } from '../api.ts';
import { Doll, ItemPic, Modal, Win } from '../ui.tsx';

const EXAMPLES = ['baggy light blue jeans', 'pink baby tee with a white butterfly', 'black leather jacket with cream fur trim', 'red plaid pleated mini skirt', 'white takkies'];
const NAMES: Record<string, string> = { v: 'V-neck', strap: 'Strappy', offshoulder: 'Off the shoulder', high: 'High neck', polka: 'Polka dots', tiedye: 'Tie-dye', aline: 'A-line', none: 'None', mini: 'Shortest', regular: 'Medium', cotton: 'Plain' };
const nice = (v: string) => NAMES[v] ?? v[0]!.toUpperCase() + v.slice(1);
const SWATCHES = ['white', 'cream', 'beige', 'tan', 'brown', 'black', 'grey', 'silver', 'gold', 'yellow', 'orange', 'coral', 'red', 'burgundy', 'baby pink', 'pink', 'hot pink', 'lilac', 'purple', 'navy', 'blue', 'baby blue', 'turquoise', 'mint', 'lime', 'green', 'olive'];

/** Only show controls that change this garment. */
function controls(s: ItemSpec): (keyof ItemSpec)[] {
  const slot = slotOf(s.type), out: (keyof ItemSpec)[] = ['pattern', 'finish'];
  if (slot === 'top' || slot === 'dress') { if (s.type !== 'dungarees') out.push('neckline', 'sleeve'); if (slot === 'top') out.push('fit'); out.push('length'); }
  if (slot === 'outer') out.push('sleeve', 'length', 'fit');
  if (slot === 'bottom') out.push(...(s.type === 'skirt' ? (['cut'] as const) : (['fit'] as const)), 'length');
  if (s.type === 'dress') out.push('cut');
  if (['top', 'dress', 'bottom', 'hat', 'neck', 'bag', 'belt'].includes(slot)) out.push('graphic');
  if (slot === 'shoes') out.push('platform');
  if (['top', 'dress', 'outer', 'bottom'].includes(slot) || s.type.endsWith('boots') || s.type.endsWith('socks')) out.push('trim');
  return out;
}
const OPTIONS: Partial<Record<keyof ItemSpec, [string, readonly string[]]>> = {
  pattern: ['Print', PATTERNS], finish: ['Fabric', FINISHES], neckline: ['Neck', NECKLINES], sleeve: ['Sleeves', SLEEVES], length: ['Length', LENGTHS],
  fit: ['Fit', FITS], cut: ['Cut', CUTS], graphic: ['Picture', GRAPHICS],
};

function Colour({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <fieldset className="colour"><legend>{label}</legend>
      <div className="swatches">
        {SWATCHES.map((n) => <button type="button" key={n} title={n} aria-label={n} aria-pressed={COLOURS[n] === value} style={{ background: COLOURS[n] }} onClick={() => onChange(COLOURS[n]!)} />)}
        <input type="color" value={value} aria-label={`${label}: pick any colour`} onChange={(e) => onChange(e.target.value)} />
      </div>
    </fieldset>
  );
}

const HINT: Partial<Record<Slot, string>> = { hat: 'burgundy beanie', eyewear: 'pink shield sunglasses', neck: 'silver star necklace', outer: 'cropped denim jacket with a white fur collar', top: 'pink baby tee with a white butterfly', dress: 'baby blue floral dress', belt: 'black studded belt', bottom: 'baggy light blue jeans', legwear: 'white knee socks', shoes: 'chunky black platform boots', bag: 'brown shoulder bag' };

function Editor({ game, item, slot, onDone }: { game: Game; item: Item | null; slot?: Slot | undefined; onDone: () => void }) {
  const [text, setText] = useState(item?.description ?? '');
  const [name, setName] = useState(item?.name ?? '');
  const [edits, setEdits] = useState<Partial<ItemSpec>>({});
  const [base, setBase] = useState<ItemSpec | null>(item?.spec ?? null);
  const [busy, setBusy] = useState(false);
  const deferred = useDeferredValue(text);
  const read = useMemo(() => describe(deferred), [deferred]);
  const spec: ItemSpec = { ...(base ?? read.spec), ...edits };
  const set = (e: Partial<ItemSpec>) => setEdits((old) => ({ ...old, ...e }));
  const blank = !text.trim() && !base;

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const label = (name.trim() || text.trim() || TYPES[spec.type][1]).slice(0, 60);
    const body = { name: label[0]!.toUpperCase() + label.slice(1), description: text.trim(), spec };
    const ok = await game.act(() => api<Item>(item ? 'PUT' : 'POST', item ? `/items/${item.id}` : '/items', body), item ? 'Saved.' : 'Added! It’s ready in your dressing room.');
    setBusy(false);
    if (ok) onDone();
  }
  return (
    <form className="editor" onSubmit={(e) => void save(e)}>
      <div className="editor-left">
        <div className="polaroid">{blank ? <p className="hint">Describe something you own and watch it appear here.</p> : <ItemPic spec={spec} label={`Drawing of ${text || name}`} />}</div>
        {!blank && <div className="tryon"><Doll avatar={game.state.me.avatar} items={[spec]} label="The item on your doll" /></div>}
      </div>
      <div className="editor-right">
        <label>Describe it
          <textarea rows={2} maxLength={200} value={text} autoFocus placeholder={`e.g. ${HINT[slot ?? 'outer']}`} onChange={(e) => { setText(e.target.value); setEdits({}); setBase(null); }} />
        </label>
        {!text && !item && <div className="chips">{(slot ? [HINT[slot]!] : EXAMPLES).map((x) => <button type="button" key={x} onClick={() => setText(x)}>{x}</button>)}</div>}
        {text && !base && (
          <p className="understood" aria-live="polite">
            {read.understood.length > 0 && <>Got it: {read.understood.map((u, i) => <mark key={i}>{u.meaning}</mark>)}</>}
            {read.guessedType && <span> What kind of item is it? Choose below.</span>}
            {read.ignored.length > 0 && <span className="missed"> Didn’t recognise “{read.ignored.slice(0, 4).join(' ')}”.</span>}
          </p>
        )}
        {!blank && (
          <>
            <div className="tweaks">
              <label>Item<select value={spec.type} onChange={(e) => set({ type: e.target.value as ItemSpec['type'] })}>
                {SLOTS.map((s) => <optgroup key={s} label={SLOT_LABEL[s]}>{TYPE_IDS.filter((t) => slotOf(t) === s).map((t) => <option key={t} value={t}>{TYPES[t][1]}</option>)}</optgroup>)}
              </select></label>
              {controls(spec).map((k) => OPTIONS[k]
                ? <label key={k}>{OPTIONS[k][0]}<select value={spec[k] as string} onChange={(e) => set({ [k]: e.target.value })}>{OPTIONS[k][1].map((v) => <option key={v} value={v}>{nice(v)}</option>)}</select></label>
                : <label key={k} className="check"><input type="checkbox" checked={spec[k] as boolean} onChange={(e) => set({ [k]: e.target.checked })} />{k === 'platform' ? 'Platform sole' : 'Trim'}</label>)}
            </div>
            <Colour label="Main colour" value={spec.color} onChange={(color) => set({ color })} />
            <Colour label="Second colour" value={spec.accent} onChange={(accent) => set({ accent })} />
            <label>Name<input value={name} maxLength={60} placeholder={text.slice(0, 60) || TYPES[spec.type][1]} onChange={(e) => setName(e.target.value)} /></label>
          </>
        )}
        <div className="row end"><button type="button" className="chunky grey" onClick={onDone}>Cancel</button><button className="gloss" disabled={blank || busy}>{item ? 'Save changes' : 'Add to closet'}</button></div>
      </div>
    </form>
  );
}

export function Closet({ game }: { game: Game }) {
  const [slot, setSlot] = useState<Slot | 'all'>('all');
  const [sort, setSort] = useState<'new' | 'most' | 'least'>('new');
  const [open, setOpen] = useState<Item | null>(null);
  const [gone, setGone] = useState<Item | null>(null);
  const { items } = game.state;
  const shown = items.filter((i) => slot === 'all' || slotOf(i.spec.type) === slot);
  if (sort !== 'new') shown.sort((a, b) => (sort === 'most' ? b.wears - a.wears : a.wears - b.wears));
  const used = SLOTS.filter((s) => items.some((i) => slotOf(i.spec.type) === s));
  const lent = new Map(game.state.borrows.filter((b) => b.status === 'lent' && b.owner.id === game.state.me.id).map((b) => [b.item.id, b.borrower.displayName]));
  return (
    <Win title={`My clothes - ${items.length} item${items.length === 1 ? '' : 's'}`} className="wide">
      <div className="closet-bar">
        <button type="button" className="gloss" onClick={() => game.addClothes()}>+ Add clothes</button>
        <div className="tabs" role="group" aria-label="Category">
          <button type="button" aria-pressed={slot === 'all'} onClick={() => setSlot('all')}>Everything</button>
          {used.map((s) => <button type="button" key={s} aria-pressed={slot === s} onClick={() => setSlot(s)}>{SLOT_LABEL[s]}</button>)}
        </div>
        <label className="sort">Sort<select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}><option value="new">Newest</option><option value="most">Most worn</option><option value="least">Least worn</option></select></label>
      </div>
      {!items.length && <div className="empty-state"><p>Your closet is empty.</p><p>Describe something you own, like “{EXAMPLES[0]}”, and it gets drawn for you.</p></div>}
      <ul className="shelf">
        {shown.map((i) => {
          const on = game.worn.some((w) => w.id === i.id);
          return (
            <li key={i.id} className={on ? 'on' : ''}>
              <button type="button" className="shelf-pic" aria-pressed={on} aria-label={`${on ? 'Take off' : 'Wear'} ${i.name}`} onClick={() => (on ? game.remove(i.id) : game.wear(i))}><ItemPic spec={i.spec} /></button>
              <strong>{i.name}</strong>
              <small>{lent.has(i.id) ? `${lent.get(i.id)} has it` : on ? 'Wearing now' : i.wears === 1 ? 'Worn once' : `Worn ${i.wears} times`}</small>
              <div className="row"><button type="button" className="link" aria-label={`Edit ${i.name}`} onClick={() => setOpen(i)}>Edit</button><button type="button" className="link" aria-label={`Delete ${i.name}`} onClick={() => setGone(i)}>Delete</button></div>
            </li>
          );
        })}
      </ul>
      {game.adding && <Modal title="Add clothes" onClose={game.doneAdding}><Editor game={game} item={null} slot={game.adding === true ? undefined : game.adding} onDone={game.doneAdding} /></Modal>}
      {open && <Modal title={`Edit ${open.name}`} onClose={() => setOpen(null)}><Editor game={game} item={open} onDone={() => setOpen(null)} /></Modal>}
      {gone && <Modal title="Delete item" onClose={() => setGone(null)}><p>Delete “{gone.name}”? It also disappears from your saved looks.</p><div className="row end"><button type="button" className="chunky grey" onClick={() => setGone(null)}>Keep it</button><button type="button" className="gloss" onClick={() => { const g = gone; setGone(null); void game.act(() => api('DELETE', `/items/${g.id}`), 'Deleted.'); }}>Delete</button></div></Modal>}
    </Win>
  );
}
