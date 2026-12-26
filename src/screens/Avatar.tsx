import { useDeferredValue, useState, type ReactNode } from 'react';
import { BODY_IDS, BROW_IDS, DEFAULT_AVATAR, EYE_COLORS, EYE_IDS, FRINGE_IDS, HAIR_COLORS, HAIR_GROUPS, hasFringe, HIGHLIGHT_IDS, LIP_COLORS, SHADOW_COLORS, SKINS, type Avatar } from '../../shared/catalog.ts';
import type { Game } from '../App.tsx';
import { api } from '../api.ts';
import { Doll, Win } from '../ui.tsx';

const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const FRINGE: Record<string, string> = { middle: 'Middle part', side: 'Side sweep', curtain: 'Curtain', full: 'Full fringe', wispy: 'Wispy', none: 'Off my face' };
const HAIR: Record<string, string> = { bigcurls: 'Big curls', curlybob: 'Curly bob', curlypony: 'Curls up', curlyshort: 'Short curls', roundfro: 'Rounded afro', twa: 'Short afro', afropuffs: 'Afro puffs', highpuff: 'High puff', bantu: 'Bantu knots', boxbraids: 'Box braids', shortlocs: 'Short locs', curls: 'Ringlets' };
const HIGHLIGHT: Record<string, string> = { fine: 'Natural', balayage: 'Balayage', tips: 'Dipped ends', chunky: 'Chunky Y2K' };

export function AvatarScreen({ game }: { game: Game }) {
  const saved: Avatar = { ...DEFAULT_AVATAR, ...game.state.me.avatar };
  const [a, setA] = useState<Avatar>(saved);
  // The big doll updates at once; the row of previews catches up just after.
  const preview = useDeferredValue(a);
  const [tab, setTab] = useState<'body' | 'hair' | 'face' | 'makeup'>('body');
  const [busy, setBusy] = useState(false);
  const set = (e: Partial<Avatar>) => setA((old) => ({ ...old, ...e }));
  const dirty = JSON.stringify(a) !== JSON.stringify(saved);
  const worn = game.worn.map((i) => i.spec);

  const Colours = ({ label, list, value, pick, none, any }: { label: string; list: string[]; value: string | null; pick: (v: string | null) => void; none?: string; any?: boolean }) => (
    <fieldset className="colour big-swatch"><legend>{label}</legend><div className="swatches">
      {none && <button type="button" className="none" aria-pressed={value === null} onClick={() => pick(null)}>{none}</button>}
      {list.map((c, i) => <button type="button" key={c} style={{ background: c }} aria-label={`${label} ${i + 1}`} aria-pressed={value === c} onClick={() => pick(c)} />)}
      {any && <input type="color" value={value ?? '#f27bb5'} aria-label={`${label}: pick any colour`} onChange={(e) => pick(e.target.value)} />}
    </div></fieldset>
  );
  const Pics = <K extends keyof Avatar>({ label, k, list, crop, names }: { label: string; k: K; list: readonly Avatar[K][]; crop?: 'face'; names?: Record<string, string> }): ReactNode => (
    <fieldset><legend>{label}</legend><div className="pics">
      {list.map((v) => <button type="button" key={String(v)} aria-pressed={a[k] === v} onClick={() => set({ [k]: v })}><Doll avatar={{ ...preview, [k]: v }} label="" {...(crop ? { crop } : {})} /><span>{names?.[String(v)] ?? cap(String(v))}</span></button>)}
    </div></fieldset>
  );
  const Tick = ({ label, k }: { label: string; k: 'lashes' | 'blush' | 'freckles' | 'beautySpot' }) => <label className="check"><input type="checkbox" checked={a[k]} onChange={(e) => set({ [k]: e.target.checked })} />{label}</label>;

  return (
    <Win title="My avatar - make your doll look like you" className="wide">
      <div className="mirror">
        <div className="mirror-glass"><Doll avatar={a} items={worn} opts={game} label="Your doll" /><div className="closeup"><Doll avatar={a} crop="face" label="Close-up of your doll’s face" /></div></div>
        <div className="mirror-tools">
          <div className="tabs" role="group" aria-label="What to change">{(['body', 'hair', 'face', 'makeup'] as const).map((t) => <button type="button" key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{cap(t)}</button>)}</div>
          <div className="mirror-options">
            {tab === 'body' && <>{Colours({ label: 'Skin', list: SKINS, value: a.skin, pick: (v) => set({ skin: v! }), any: true })}{Pics({ label: 'Shape (every item in your closet fits every shape)', k: 'body', list: BODY_IDS })}</>}
            {tab === 'hair' && <>{Object.entries(HAIR_GROUPS).map(([label, list]) => <div key={label}>{Pics({ label, k: 'hair', list, crop: 'face', names: HAIR })}</div>)}{hasFringe(a.hair) && Pics({ label: 'Fringe and parting', k: 'fringe', list: FRINGE_IDS, crop: 'face', names: FRINGE })}{Colours({ label: 'Colour', list: HAIR_COLORS, value: a.hairColor, pick: (v) => set({ hairColor: v! }), any: true })}{Colours({ label: 'Highlights', list: HAIR_COLORS, value: a.streaks, pick: (v) => set({ streaks: v }), none: 'None', any: true })}{a.streaks && Pics({ label: 'Highlight style', k: 'highlights', list: HIGHLIGHT_IDS, crop: 'face', names: HIGHLIGHT })}</>}
            {tab === 'face' && <>{Pics({ label: 'Eyes', k: 'eyes', list: EYE_IDS, crop: 'face' })}{Colours({ label: 'Eye colour', list: EYE_COLORS, value: a.eyeColor, pick: (v) => set({ eyeColor: v! }), any: true })}{Pics({ label: 'Eyebrows', k: 'brows', list: BROW_IDS, crop: 'face' })}<fieldset><legend>Details</legend>{Tick({ label: 'Freckles', k: 'freckles' })}{Tick({ label: 'Beauty spot', k: 'beautySpot' })}</fieldset></>}
            {tab === 'makeup' && <>{Colours({ label: 'Lips', list: LIP_COLORS, value: a.lips, pick: (v) => set({ lips: v! }), any: true })}{Colours({ label: 'Eyeshadow', list: SHADOW_COLORS, value: a.shadow, pick: (v) => set({ shadow: v }), none: 'None' })}<fieldset><legend>Extras</legend>{Tick({ label: 'Long lashes', k: 'lashes' })}{Tick({ label: 'Blush', k: 'blush' })}</fieldset></>}
          </div>
          <div className="row end">{dirty && <button type="button" className="chunky grey" onClick={() => setA(saved)}>Undo changes</button>}<button type="button" className="gloss" disabled={!dirty || busy} onClick={() => { setBusy(true); void game.act(() => api('PUT', '/avatar', a), 'Looking good! Saved.').finally(() => setBusy(false)); }}>Save my doll</button></div>
        </div>
      </div>
    </Win>
  );
}
