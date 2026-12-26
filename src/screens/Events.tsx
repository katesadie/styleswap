import { useState, type FormEvent } from 'react';
import type { EventInfo, Rsvp } from '../../shared/schemas.ts';
import type { Game } from '../App.tsx';
import { api } from '../api.ts';
import { today } from '../dates.ts';
import { useLook } from '../LookPicker.tsx';
import { Doll, Modal, Win } from '../ui.tsx';
import { PhotoMaker } from './Photos.tsx';

const ANSWERS: [Rsvp, string][] = [['going', 'Going'], ['maybe', 'Maybe'], ['no', 'Can’t go']];

function CreateEvent({ game, onDone }: { game: Game; onDone: () => void }) {
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    void game.act(() => api('POST', '/events', body), 'Event created. Your friends can see it now.').then((ok) => ok && onDone());
  };
  return (
    <form className="stack" onSubmit={save}>
      <label>What’s happening?<input name="title" required maxLength={60} placeholder="Movie night, matric dance, birthday…" autoFocus /></label>
      <div className="row"><label>Date<input type="date" name="day" required min={today()} defaultValue={today()} /></label><label>Time (optional)<input type="time" name="time" /></label></div>
      <label>Where? (optional)<input name="place" maxLength={80} /></label>
      <label>Dress code (optional)<input name="dressCode" maxLength={80} placeholder="All pink, cowgirl, smart casual…" /></label>
      <p className="hint">All your friends will see this event and can say if they’re coming.</p>
      <div className="row end"><button type="button" className="chunky grey" onClick={onDone}>Cancel</button><button className="gloss">Create event</button></div>
    </form>
  );
}

function PostLook({ game, event, onDone }: { game: Game; event: EventInfo; onDone: () => void }) {
  const { look, picker } = useLook(game);
  const mine = event.guests.find((g) => g.person.id === game.state.me.id);
  const status = mine && mine.status !== 'no' ? mine.status : 'going';
  return (
    <div className="stack">
      {picker}
      <p className="hint">Friends of {event.host.id === game.state.me.id ? 'yours' : event.host.displayName} can see this look, and guests can use it in group photos.</p>
      <div className="row end">
        {mine?.look && <button type="button" className="link" onClick={() => void game.act(() => api('POST', `/events/${event.id}/rsvp`, { status, look: null }), 'Look removed.').then((ok) => ok && onDone())}>Remove my look</button>}
        <button type="button" className="chunky grey" onClick={onDone}>Cancel</button>
        <button type="button" className="gloss" disabled={!look} onClick={() => void game.act(() => api('POST', `/events/${event.id}/rsvp`, { status, look }), 'Look posted!').then((ok) => ok && onDone())}>Post my look</button>
      </div>
    </div>
  );
}

function EventCard({ game, event }: { game: Game; event: EventInfo }) {
  const [open, setOpen] = useState<'look' | 'photo' | 'delete' | null>(null);
  const me = game.state.me.id, mine = event.guests.find((g) => g.person.id === me), hosting = event.host.id === me;
  const coming = event.guests.filter((g) => g.status !== 'no'), looks = coming.filter((g) => g.look);
  const date = new Date(event.day + 'T12:00'), past = event.day < today();
  return (
    <li className="event">
      <div className="date" aria-label={date.toDateString()}><span>{date.toLocaleDateString(undefined, { month: 'short' })}</span><strong>{date.getDate()}</strong><span>{date.toLocaleDateString(undefined, { weekday: 'short' })}</span></div>
      <div className="event-body">
        <h3>{event.title}</h3>
        <p>{hosting ? 'You’re hosting' : `Hosted by ${event.host.displayName}`}{event.time && `, ${event.time}`}{event.place && `, ${event.place}`}</p>
        {event.dressCode && <p className="dress-code">Dress code: {event.dressCode}</p>}
        {!past && <div className="tabs answer" role="group" aria-label={`Are you going to ${event.title}?`}>{ANSWERS.map(([s, label]) => <button type="button" key={s} aria-pressed={mine?.status === s} onClick={() => void game.act(() => api('POST', `/events/${event.id}/rsvp`, { status: s }), s === 'going' ? 'See you there!' : 'Answer saved.')}>{label}</button>)}</div>}
        {coming.length > 0 && <ul className="lineup" aria-label="Who’s coming">{coming.map((g) => (
          <li key={g.person.id}>
            {g.look ? <Doll avatar={g.person.avatar} items={g.look.items.map((i) => i.spec)} opts={g.look} label={`${g.person.displayName} wearing ${g.look.items.map((i) => i.name).join(', ')}`} /> : <div className="no-look"><Doll avatar={g.person.avatar} crop="bust" label="" /><small>No look yet</small></div>}
            <strong>{g.person.id === me ? 'You' : g.person.displayName}</strong>{g.status === 'maybe' && <small>Maybe</small>}
          </li>))}</ul>}
        <div className="row wrap">
          {(!past || mine) && mine?.status !== 'no' && <button type="button" className={mine?.look ? 'chunky grey' : 'gloss'} onClick={() => setOpen('look')}>{mine?.look ? 'Change my look' : 'Post my look'}</button>}
          {mine?.look && looks.length > 1 && <button type="button" className="gloss" onClick={() => setOpen('photo')}>Take a group photo</button>}
          {hosting && <button type="button" className="link" onClick={() => setOpen('delete')}>Delete event</button>}
        </div>
      </div>
      {open === 'look' && <Modal title={`Your look for ${event.title}`} onClose={() => setOpen(null)}><PostLook game={game} event={event} onDone={() => setOpen(null)} /></Modal>}
      {open === 'photo' && <Modal title="Group photo" onClose={() => setOpen(null)}><PhotoMaker game={game} event={event} onDone={() => setOpen(null)} /></Modal>}
      {open === 'delete' && <Modal title="Delete event" onClose={() => setOpen(null)}><p>Delete “{event.title}” for everyone? Photos from it stay in people’s albums.</p><div className="row end"><button type="button" className="chunky grey" onClick={() => setOpen(null)}>Keep it</button><button type="button" className="gloss" onClick={() => void game.act(() => api('DELETE', `/events/${event.id}`), 'Event deleted.')}>Delete</button></div></Modal>}
    </li>
  );
}

export function EventsScreen({ game }: { game: Game }) {
  const [creating, setCreating] = useState(false);
  const { events } = game.state;
  const soon = events.filter((e) => e.day >= today()), past = events.filter((e) => e.day < today()).reverse();
  return (
    <Win title="Events" className="wide">
      <div className="closet-bar"><button type="button" className="gloss" onClick={() => setCreating(true)}>+ Create an event</button><p className="hint">Say you’re going, then show your friends what you’ll wear.</p></div>
      {soon.length ? <ul className="events">{soon.map((e) => <EventCard key={e.id} game={game} event={e} />)}</ul> : <div className="empty-state"><p>Nothing planned.</p><p>Create an event and your friends will see it here.</p></div>}
      {past.length > 0 && <><h3>Past events</h3><ul className="events">{past.map((e) => <EventCard key={e.id} game={game} event={e} />)}</ul></>}
      {creating && <Modal title="Create an event" onClose={() => setCreating(false)}><CreateEvent game={game} onDone={() => setCreating(false)} /></Modal>}
    </Win>
  );
}
