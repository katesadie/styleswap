import { useMemo, useState, type FormEvent } from 'react';
import { drawPhoto } from '../../shared/art/photo.ts';
import { drawScene, SCENE_IDS, SCENE_LABEL, type SceneId } from '../../shared/art/scenes.ts';
import type { EventInfo, Photo } from '../../shared/schemas.ts';
import type { Game } from '../App.tsx';
import { api } from '../api.ts';
import { pretty } from '../dates.ts';
import { useLook } from '../LookPicker.tsx';
import { cached, Doll, Modal, Pixels, savePicture, Win } from '../ui.tsx';

const picture = (p: Photo) => cached('photo' + JSON.stringify([p.scene, p.people]), () => drawPhoto(p));

export function PhotoMaker({ game, event, onDone }: { game: Game; event?: EventInfo; onDone: () => void }) {
  const { me, friends } = game.state;
  const people = event ? event.guests.filter((g) => g.look && g.status !== 'no' && g.person.id !== me.id).map((g) => g.person) : friends.friends;
  const [picked, setPicked] = useState<string[]>(event ? people.slice(0, 5).map((p) => p.id) : []);
  const [scene, setScene] = useState<SceneId>(event ? 'party' : 'booth');
  const { look, picker } = useLook(game);
  const toggle = (id: string) => setPicked((l) => (l.includes(id) ? l.filter((x) => x !== id) : l.length < 5 ? [...l, id] : l));
  const snap = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const caption = String(new FormData(e.currentTarget).get('caption'));
    void game.act(() => api('POST', '/photos', { caption, scene, eventId: event?.id ?? null, peopleIds: picked, look: event ? null : look }), event || me.isDemo ? 'Say cheese! It’s in your photo album.' : 'Invites sent. Friends appear once they strike a pose.').then((ok) => { if (ok) { onDone(); game.go('photos'); } });
  };
  if (!people.length) return <p>Add a friend first, then you can take photos together. <button type="button" className="link" onClick={() => game.go('friends')}>Find friends</button></p>;
  return (
    <form className="stack" onSubmit={snap}>
      <fieldset><legend>Who’s in it? (up to 5)</legend><div className="people">{people.map((p) => <button type="button" key={p.id} aria-pressed={picked.includes(p.id)} onClick={() => toggle(p.id)}><Doll avatar={p.avatar} crop="bust" label="" />{p.displayName}</button>)}</div></fieldset>
      {!event && picker}
      <fieldset><legend>Backdrop</legend><div className="pics scenes-pick">{SCENE_IDS.map((s) => <button type="button" key={s} aria-pressed={s === scene} onClick={() => setScene(s)}><Pixels sprite={cached('scene' + s, () => drawScene(s, 440, 300))} label="" className="scene-pic" /><span>{SCENE_LABEL[s]}</span></button>)}</div></fieldset>
      <label>Caption<input name="caption" required maxLength={60} defaultValue={event?.title ?? ''} placeholder="BFFs 4eva" /></label>
      <div className="row end"><button type="button" className="chunky grey" onClick={onDone}>Cancel</button><button className="gloss" disabled={!picked.length || (!event && !look)}>{event ? 'Take photo' : 'Take photo together'}</button></div>
    </form>
  );
}

function Join({ game, photo, onDone }: { game: Game; photo: Photo; onDone: () => void }) {
  const { look, picker } = useLook(game);
  return <div className="stack">{picker}<div className="row end"><button type="button" className="chunky grey" onClick={onDone}>Cancel</button><button type="button" className="gloss" disabled={!look} onClick={() => void game.act(() => api('POST', `/photos/${photo.id}/join`, look), 'You’re in the photo!').then((ok) => ok && onDone())}>Get in the photo</button></div></div>;
}

function Polaroid({ game, photo }: { game: Game; photo: Photo }) {
  const [open, setOpen] = useState<'join' | 'delete' | 'view' | null>(null);
  const me = game.state.me.id, mine = photo.ownerId === me, needsMe = photo.people.some((p) => p.id === me && !p.look);
  const waiting = photo.people.filter((p) => !p.look && p.id !== me).map((p) => p.displayName);
  const sprite = picture(photo), names = photo.people.map((p) => (p.id === me ? 'you' : p.displayName)).join(', ');
  return (
    <li className={'photo' + (needsMe ? ' needs-me' : '')}>
      <button type="button" className="photo-pic" aria-label={`Open ${photo.caption}`} onClick={() => setOpen('view')}><Pixels sprite={sprite} label={`Photo of ${names}`} /></button>
      <strong>{photo.caption}</strong>
      <small>{pretty(photo.day)}{photo.eventTitle && photo.eventTitle !== photo.caption && `, ${photo.eventTitle}`}</small>
      {waiting.length > 0 && <small>Waiting for {waiting.join(' and ')}</small>}
      <div className="row wrap">
        {needsMe ? <button type="button" className="gloss mini" onClick={() => setOpen('join')}>Strike a pose</button> : <button type="button" className="link" onClick={() => savePicture(sprite, `${photo.caption}.png`, 3)}>Download</button>}
        <button type="button" className="link" onClick={() => setOpen('delete')}>{mine ? 'Delete' : needsMe ? 'No thanks' : 'Remove me'}</button>
      </div>
      {open === 'view' && <Modal title={photo.caption} onClose={() => setOpen(null)}><div className="photo-big"><Pixels sprite={sprite} label={`Photo of ${names}`} /></div></Modal>}
      {open === 'join' && <Modal title={`Join “${photo.caption}”`} onClose={() => setOpen(null)}><Join game={game} photo={photo} onDone={() => setOpen(null)} /></Modal>}
      {open === 'delete' && <Modal title={mine ? 'Delete photo' : 'Leave photo'} onClose={() => setOpen(null)}><p>{mine ? 'Delete this photo from everyone’s album?' : 'Take yourself out of this photo? It disappears from your album.'}</p><div className="row end"><button type="button" className="chunky grey" onClick={() => setOpen(null)}>Keep it</button><button type="button" className="gloss" onClick={() => void game.act(() => api('DELETE', `/photos/${photo.id}`), 'Done.')}>{mine ? 'Delete' : 'Remove me'}</button></div></Modal>}
    </li>
  );
}

export function PhotosScreen({ game }: { game: Game }) {
  const [making, setMaking] = useState(false);
  const [album, setAlbum] = useState('all');
  const { photos } = game.state;
  const events = useMemo(() => [...new Set(photos.flatMap((p) => (p.eventTitle ? [p.eventTitle] : [])))], [photos]);
  const shown = photos.filter((p) => album === 'all' || (album === 'friends' ? !p.eventTitle : 'event:' + p.eventTitle === album));
  return (
    <Win title="Photo album" className="wide">
      <div className="closet-bar">
        <button type="button" className="gloss" onClick={() => setMaking(true)}>+ Take a photo with friends</button>
        <div className="tabs" role="group" aria-label="Album">{[['all', 'All photos'], ['friends', 'With friends'], ...events.map((e) => ['event:' + e, e])].map(([k, label]) => <button type="button" key={k} aria-pressed={album === k} onClick={() => setAlbum(k!)}>{label}</button>)}</div>
      </div>
      {shown.length ? <ul className="album">{shown.map((p) => <Polaroid key={p.id} game={game} photo={p} />)}</ul> : <div className="empty-state"><p>No photos yet.</p><p>Get your dolls together, or take a group photo at an event.</p></div>}
      {making && <Modal title="Take a photo with friends" onClose={() => setMaking(false)}><PhotoMaker game={game} onDone={() => setMaking(false)} /></Modal>}
    </Win>
  );
}
