import { useEffect, useState, type FormEvent } from 'react';
import { SLOT_LABEL, SLOTS, slotOf, type Slot } from '../../shared/catalog.ts';
import type { Borrow, Item, Person } from '../../shared/schemas.ts';
import type { Game } from '../App.tsx';
import { api } from '../api.ts';
import { Doll, ItemPic, Modal, Win } from '../ui.tsx';

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const pretty = (s: string) => new Date(s + 'T12:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const range = (b: Borrow) => (b.from === b.until ? pretty(b.from) : `${pretty(b.from)} to ${pretty(b.until)}`);

function Ask({ game, item, friend, onDone }: { game: Game; item: Item; friend: Person; onDone: () => void }) {
  const [from, setFrom] = useState(plus(1));
  const [until, setUntil] = useState(plus(2));
  const send = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const note = String(new FormData(e.currentTarget).get('note'));
    void game.act(async () => {
      const r = await api<{ status: string }>('POST', '/borrows', { itemId: item.id, from, until, note });
      game.say(r.status === 'approved' ? `${friend.displayName} said yes! It’s in your wardrobe now.` : `Asked ${friend.displayName}.`);
    }).then((ok) => ok && onDone());
  };
  return (
    <form className="ask" onSubmit={send}>
      <div className="polaroid small"><ItemPic spec={item.spec} label={item.name} /></div>
      <div>
        <p>Ask {friend.displayName} for “{item.name}”.</p>
        <div className="row"><label>From<input type="date" required min={plus(0)} value={from} onChange={(e) => { setFrom(e.target.value); if (e.target.value > until) setUntil(e.target.value); }} /></label><label>Give back on<input type="date" required min={from} value={until} onChange={(e) => setUntil(e.target.value)} /></label></div>
        <label>Message<input name="note" maxLength={140} placeholder="What’s it for?" /></label>
        <div className="row end"><button type="button" className="chunky grey" onClick={onDone}>Cancel</button><button className="gloss">Ask to borrow</button></div>
      </div>
    </form>
  );
}

function FriendCloset({ game, friend, onBack }: { game: Game; friend: Person; onBack: () => void }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState('');
  const [slot, setSlot] = useState<Slot | 'all'>('all');
  const [ask, setAsk] = useState<Item | null>(null);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    let live = true;
    api<Item[]>('GET', `/friends/${friend.id}/closet`).then((i) => live && setItems(i), (e: Error) => live && setError(e.message));
    return () => { live = false; };
  }, [friend.id]);
  const used = SLOTS.filter((s) => items?.some((i) => slotOf(i.spec.type) === s));
  return (
    <Win title={`${friend.displayName}’s closet`} className="wide">
      <div className="friend-closet">
        <aside className="tryon-side"><div className="stage"><Doll avatar={game.state.me.avatar} items={game.worn.map((i) => i.spec)} tucked={game.tucked} label="Your doll, trying things on" /></div><p className="hint">Click anything to try it on.</p></aside>
        <div>
          <div className="closet-bar">
            <button type="button" className="chunky grey" onClick={onBack}>◀ Friends</button>
            <div className="tabs" role="group" aria-label="Category"><button type="button" aria-pressed={slot === 'all'} onClick={() => setSlot('all')}>Everything</button>{used.map((s) => <button type="button" key={s} aria-pressed={slot === s} onClick={() => setSlot(s)}>{SLOT_LABEL[s]}</button>)}</div>
            <button type="button" className="link" onClick={() => setLeaving(true)}>Unfriend</button>
          </div>
          {error && <p className="error" role="alert">{error}</p>}
          {!items && !error && <p className="hint">Opening the doors…</p>}
          {items?.length === 0 && <p className="hint">{friend.displayName} hasn’t added any clothes yet.</p>}
          <ul className="shelf">
            {items?.filter((i) => slot === 'all' || slotOf(i.spec.type) === slot).map((i) => {
              const on = game.worn.some((w) => w.id === i.id);
              return <li key={i.id} className={on ? 'on' : ''}><button type="button" className="shelf-pic" aria-pressed={on} aria-label={`${on ? 'Take off' : 'Try on'} ${i.name}`} onClick={() => (on ? game.remove(i.id) : game.wear(i))}><ItemPic spec={i.spec} /></button><strong>{i.name}</strong><button type="button" className="gloss mini" aria-label={`Borrow ${i.name}`} onClick={() => setAsk(i)}>Borrow</button></li>;
            })}
          </ul>
        </div>
      </div>
      {ask && <Modal title="Borrow" onClose={() => setAsk(null)}><Ask game={game} item={ask} friend={friend} onDone={() => setAsk(null)} /></Modal>}
      {leaving && <Modal title="Unfriend" onClose={() => setLeaving(false)}><p>Unfriend {friend.displayName}? You won’t see each other’s closets any more, and open requests are cancelled.</p><div className="row end"><button type="button" className="chunky grey" onClick={() => setLeaving(false)}>Stay friends</button><button type="button" className="gloss" onClick={() => void game.act(() => api('DELETE', `/friends/${friend.id}`), 'Unfriended.').then((ok) => (ok ? onBack() : setLeaving(false)))}>Unfriend</button></div></Modal>}
    </Win>
  );
}

const STATUS: Record<Borrow['status'], string> = { requested: 'Waiting for an answer', approved: 'Agreed', lent: 'Out on loan', returned: 'Returned', declined: 'Declined', cancelled: 'Cancelled' };

function Loan({ game, b }: { game: Game; b: Borrow }) {
  const mine = b.owner.id === game.state.me.id;
  const move = (m: string, done: string) => () => void game.act(() => api('POST', `/borrows/${b.id}/${m}`), done);
  const late = b.status === 'lent' && b.until < iso(new Date());
  return (
    <li className="loan">
      <div className="polaroid small"><ItemPic spec={b.item.spec} label="" /></div>
      <div>
        <strong>{b.item.name}</strong>
        <p>{mine ? `${b.borrower.displayName} ${b.status === 'requested' ? 'wants to borrow it' : 'has it booked'}` : `From ${b.owner.displayName}`}, {range(b)}</p>
        {b.note && <p className="note">“{b.note}”</p>}
        <p className={'status ' + b.status + (late ? ' late' : '')}>{late ? 'Overdue' : STATUS[b.status]}</p>
        <div className="row">
          {mine && b.status === 'requested' && <><button type="button" className="gloss mini" onClick={move('approve', 'Agreed!')}>Say yes</button><button type="button" className="chunky grey mini" onClick={move('decline', 'Declined.')}>Say no</button></>}
          {mine && b.status === 'approved' && <button type="button" className="gloss mini" onClick={move('lend', 'Marked as handed over.')}>I’ve handed it over</button>}
          {mine && b.status === 'lent' && <button type="button" className="gloss mini" onClick={move('return', 'Welcome home!')}>It’s back</button>}
          {!mine && (b.status === 'requested' || b.status === 'approved') && <button type="button" className="chunky grey mini" onClick={move('cancel', 'Cancelled.')}>Cancel</button>}
        </div>
      </div>
    </li>
  );
}

export function FriendsScreen({ game }: { game: Game }) {
  const { friends, borrows, me } = game.state;
  const [openId, setOpenId] = useState<string | null>(null);
  const open = friends.friends.find((f) => f.id === openId);
  if (open) return <FriendCloset key={open.id} game={game} friend={open} onBack={() => setOpenId(null)} />;
  const add = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    void game.act(async () => { const r = await api<{ accepted: boolean }>('POST', '/friends', { code: String(new FormData(form).get('code')) }); game.say(r.accepted ? 'You’re friends!' : 'Request sent.'); }).then((ok) => ok && form.reset());
  };
  const active = borrows.filter((b) => ['requested', 'approved', 'lent'].includes(b.status)), past = borrows.filter((b) => !active.includes(b));
  return (
    <div className="friends-screen">
      <Win title="Friends" className="buddy-win">
        <form className="row" onSubmit={add}><input name="code" required maxLength={20} placeholder="Friend’s code" aria-label="Friend’s code" autoComplete="off" /><button className="gloss">Add friend</button></form>
        <p className="mycode">Your code is <strong>{me.friendCode}</strong><button type="button" className="link" onClick={() => navigator.clipboard.writeText(me.friendCode).then(() => game.say('Copied.'), () => game.say('Select the code and copy it.'))}>Copy</button></p>
        {friends.incoming.length > 0 && <><h3>Wants to be friends</h3><ul className="buddies">{friends.incoming.map((p) => <li key={p.id}><Doll avatar={p.avatar} crop="bust" label="" /><strong>{p.displayName}</strong><button type="button" className="gloss mini" onClick={() => void game.act(() => api('POST', `/friends/${p.id}/accept`), `You and ${p.displayName} are friends!`)}>Accept</button><button type="button" className="chunky grey mini" onClick={() => void game.act(() => api('DELETE', `/friends/${p.id}`), 'Request removed.')}>No thanks</button></li>)}</ul></>}
        <h3>My friends</h3>
        <ul className="buddies">{friends.friends.map((p) => <li key={p.id}><Doll avatar={p.avatar} crop="bust" label="" /><strong>{p.displayName}</strong><button type="button" className="chunky blue mini" aria-label={`Open ${p.displayName}’s closet`} onClick={() => setOpenId(p.id)}>Open closet</button></li>)}</ul>
        {!friends.friends.length && <p className="hint">Nobody yet. Swap codes with someone you know.</p>}
        {friends.outgoing.length > 0 && <><h3>Waiting for them</h3><ul className="buddies">{friends.outgoing.map((p) => <li key={p.id}><Doll avatar={p.avatar} crop="bust" label="" /><strong>{p.displayName}</strong><button type="button" className="link" onClick={() => void game.act(() => api('DELETE', `/friends/${p.id}`), 'Request cancelled.')}>Cancel</button></li>)}</ul></>}
      </Win>
      <Win title="Borrowing" className="loans-win">
        {active.length ? <ul className="loans">{active.map((b) => <Loan key={b.id} game={game} b={b} />)}</ul> : <p className="hint">Nothing on loan. Open a friend’s closet to ask for something.</p>}
        {past.length > 0 && <details><summary>Past loans ({past.length})</summary><ul className="loans">{past.map((b) => <Loan key={b.id} game={game} b={b} />)}</ul></details>}
      </Win>
    </div>
  );
}
