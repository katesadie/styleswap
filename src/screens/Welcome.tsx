import { useMemo, useState, type FormEvent } from 'react';
import { DEFAULT_AVATAR, type Avatar } from '../../shared/catalog.ts';
import { describe } from '../../shared/describe.ts';
import { api } from '../api.ts';
import { Doll, Win } from '../ui.tsx';

const CAST: [Partial<Avatar>, string[]][] = [
  [{ skin: '#7c472b', hair: 'afro', hairColor: '#2a2024', streaks: '#7d4a2c', highlights: 'balayage', body: 'curvy', eyes: 'almond', fringe: 'middle' }, ['orange halter top', 'flared blue jeans', 'gold chain belt', 'brown sunglasses', 'gold heels']],
  [{ skin: '#f6cfb5', hair: 'pigtails', hairColor: '#e0b766', streaks: '#f27bb5', fringe: 'full', eyeColor: '#3f86c4', shadow: '#7fc4f2' }, ['pink baby tee with a white heart', 'denim ruffle mini skirt', 'pink knee high platform boots', 'pink handbag']],
  [{ skin: '#d99c72', hair: 'short', hairColor: '#4d2f24', body: 'broad', eyes: 'sleepy', lashes: false, blush: false, lips: '#a86a4e' }, ['black baggy tee with a skull', 'camo cargo pants', 'black high tops', 'burgundy beanie']],
];

export function Welcome({ onIn }: { onIn: () => Promise<void> }) {
  const [mode, setMode] = useState<'login' | 'signup'>('signup');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const cast = useMemo(() => CAST.map(([a, items]) => ({ avatar: { ...DEFAULT_AVATAR, ...a }, items: items.map((t) => describe(t).spec) })), []);

  async function enter(path: string, body?: unknown) {
    setBusy(true); setError('');
    try { await api('POST', path, body); if (path === '/signup') location.hash = 'avatar'; await onIn(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void enter('/' + mode, Object.fromEntries(new FormData(e.currentTarget)));
  };
  return (
    <main className="welcome">
      <Win title="Welcome" className="welcome-win">
        <div className="cast">{cast.map((c, i) => <Doll key={i} avatar={c.avatar} items={c.items} opts={{ pose: (['hip', 'peace', 'stand'] as const)[i]! }} label="A doll in a 2000s outfit" />)}</div>
        <div className="welcome-form">
          <h1>StyleSwap</h1>
          <p>Fill a digital wardrobe with clothes you really own, dress a doll that looks like you, swap with friends and plan what to wear out.</p>
          <button type="button" className="gloss big" disabled={busy} onClick={() => void enter('/demo')}>Try it without an account</button>
          <form onSubmit={submit}>
            <h2>{mode === 'signup' ? 'Or make your own closet' : 'Log in'}</h2>
            {mode === 'signup' && <label>Your name<input name="displayName" required maxLength={30} autoComplete="nickname" /></label>}
            <label>Username<input name="username" required maxLength={20} autoComplete="username" autoCapitalize="none" spellCheck={false} /></label>
            <label>Password<input name="password" type="password" required minLength={mode === 'signup' ? 8 : 1} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} /></label>
            {error && <p className="error" role="alert">{error}</p>}
            <div className="row">
              <button className="chunky blue" disabled={busy}>{mode === 'signup' ? 'Create closet' : 'Log in'}</button>
              <button type="button" className="link" onClick={() => { setMode(mode === 'signup' ? 'login' : 'signup'); setError(''); }}>{mode === 'signup' ? 'I already have one' : 'I’m new here'}</button>
            </div>
          </form>
        </div>
      </Win>
    </main>
  );
}
