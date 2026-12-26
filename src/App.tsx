import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Item, State } from '../shared/schemas.ts';
import { putOn, takeOff } from '../shared/wear.ts';
import { api, ApiError } from './api.ts';
import { Closet } from './screens/Closet.tsx';
import { DressUp } from './screens/DressUp.tsx';
import { FriendsScreen } from './screens/Friends.tsx';
import { Mirror } from './screens/Mirror.tsx';
import { Welcome } from './screens/Welcome.tsx';

export type Tab = 'dress' | 'closet' | 'mirror' | 'friends';
const TABS: [Tab, string][] = [['dress', 'Dress up'], ['closet', 'My closet'], ['mirror', 'Mirror'], ['friends', 'Friends']];

export interface Game {
  state: State;
  /** Own items plus anything a friend has agreed to lend. */
  wardrobe: Item[];
  worn: Item[];
  tucked: boolean;
  wear(i: Item): void;
  remove(id: string): void;
  setLook(items: Item[], tucked?: boolean): void;
  refresh(): Promise<void>;
  /** Runs a server action, reloads, and reports problems. */
  act(work: () => Promise<unknown>, done?: string): Promise<boolean>;
  say(message: string): void;
  go(tab: Tab): void;
  friendName(ownerId: string): string | null;
}

const lookKey = (id: string) => 'closet-look-' + id;
interface Look { items: Item[]; tucked: boolean }

export function App() {
  const [state, setState] = useState<State | null | 'loading'>('loading');
  const [tab, setTab] = useState<Tab>(() => (TABS.find(([t]) => '#' + t === location.hash)?.[0] ?? 'dress'));
  const [look, setLookState] = useState<Look>({ items: [], tucked: false });
  const [toast, setToast] = useState<{ text: string; bad: boolean } | null>(null);
  const timer = useRef(0);
  const loadedFor = useRef('');
  const tries = useRef(0);

  const notify = useCallback((text: string, bad = false) => {
    clearTimeout(timer.current);
    setToast({ text, bad });
    timer.current = window.setTimeout(() => setToast(null), bad ? 6000 : 3000);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const s = await api<State>('GET', '/state');
      setState(s);
      const live = new Map([...s.items, ...s.borrows.map((b) => b.item)].map((i) => [i.id, i]));
      const friends = new Set(s.friends.friends.map((f) => f.id));
      // Keep the doll in step with edits, deletions and ended friendships.
      const sync = (items: Item[]) => items.flatMap((i) => { const now = live.get(i.id); return now ? [now] : friends.has(i.ownerId) ? [i] : []; });
      if (loadedFor.current !== s.me.id) {
        loadedFor.current = s.me.id;
        let saved: Look | null = null;
        try { saved = JSON.parse(localStorage.getItem(lookKey(s.me.id)) ?? 'null') as Look | null; } catch { /* start fresh */ }
        const first = s.outfits.at(-1);
        setLookState(saved ? { items: sync(saved.items), tucked: saved.tucked } : { items: first?.items ?? [], tucked: first?.tucked ?? false });
      } else setLookState((l) => ({ ...l, items: sync(l.items) }));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) { loadedFor.current = ''; setState(null); }
      else if (!loadedFor.current && tries.current++ < 12) setTimeout(() => void refresh(), 1000); // the server may still be starting
      else { setState((s) => (s === 'loading' ? null : s)); notify((e as Error).message, true); }
    }
  }, [notify]);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    const onHash = () => { const t = TABS.find(([t]) => '#' + t === location.hash); if (t) setTab(t[0]); };
    const onFocus = () => { if (loadedFor.current) void refresh(); };
    addEventListener('hashchange', onHash); addEventListener('focus', onFocus);
    return () => { removeEventListener('hashchange', onHash); removeEventListener('focus', onFocus); };
  }, [refresh]);
  const me = state && state !== 'loading' ? state.me.id : null;
  useEffect(() => { if (me && loadedFor.current === me) localStorage.setItem(lookKey(me), JSON.stringify(look)); }, [look, me]);

  const act = useCallback(async (work: () => Promise<unknown>, done?: string) => {
    try { await work(); await refresh(); if (done) notify(done); return true; }
    catch (e) { notify((e as Error).message, true); if (e instanceof ApiError && [401, 404, 409].includes(e.status)) void refresh(); return false; }
  }, [notify, refresh]);

  const game = useMemo<Game | null>(() => {
    if (!state || state === 'loading') return null;
    const loans = state.borrows.filter((b) => b.borrower.id === state.me.id && (b.status === 'approved' || b.status === 'lent')).map((b) => b.item);
    const wardrobe = [...state.items, ...new Map(loans.map((i) => [i.id, i])).values()];
    const go = (t: Tab) => { location.hash = t; setTab(t); };
    return {
      state, wardrobe, worn: look.items, tucked: look.tucked, refresh, act, go,
      wear: (i) => setLookState((l) => ({ ...l, items: putOn(l.items, i) })),
      remove: (id) => setLookState((l) => ({ ...l, items: takeOff(l.items, id) })),
      setLook: (items, tucked) => setLookState((l) => ({ items, tucked: tucked ?? l.tucked })),
      say: (m) => notify(m),
      friendName: (id) => (id === state.me.id ? null : (state.friends.friends.find((f) => f.id === id)?.displayName ?? 'a friend')),
    };
  }, [state, look, refresh, act, notify]);

  const waiting = game ? game.state.friends.incoming.length + game.state.borrows.filter((b) => b.status === 'requested' && b.owner.id === game.state.me.id).length : 0;

  return (
    <>
      {state === 'loading' && <p className="loading">Loading your closet…</p>}
      {state === null && <Welcome onIn={refresh} />}
      {game && (
        <div className="desktop">
          <main>
            {tab === 'dress' && <DressUp game={game} />}
            {tab === 'closet' && <Closet game={game} />}
            {tab === 'mirror' && <Mirror game={game} />}
            {tab === 'friends' && <FriendsScreen game={game} />}
          </main>
          <nav className="taskbar" aria-label="Main">
            <strong className="logo">Closet Clique</strong>
            {TABS.map(([t, label]) => (
              <a key={t} href={'#' + t} className="task" aria-current={tab === t ? 'page' : undefined}>
                {label}{t === 'friends' && waiting > 0 && <span className="badge" aria-label={`${waiting} waiting for you`}>{waiting}</span>}
              </a>
            ))}
            <span className="who">{game.state.me.isDemo ? 'Demo, deleted after a day' : game.state.me.displayName}</span>
            <button type="button" className="task" onClick={() => void act(() => api('POST', '/logout'))}>{game.state.me.isDemo ? 'Leave demo' : 'Log out'}</button>
          </nav>
        </div>
      )}
      <div className="toast-area" role="status">{toast && <p className={'toast' + (toast.bad ? ' bad' : '')}>{toast.text}</p>}</div>
    </>
  );
}
