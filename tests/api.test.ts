import { beforeAll, describe, expect, it } from 'vitest';
import { makeSpec, DEFAULT_AVATAR } from '../shared/catalog.ts';
import type { State } from '../shared/schemas.ts';
import { createApp } from '../server/app.ts';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { PGlite } from '@electric-sql/pglite';
import { openDb, openHostedDb } from '../server/db.ts';

let app: ReturnType<typeof createApp>;
/** STORE=hosted runs everything through the driver used online, over a real connection. */
beforeAll(async () => {
  const hosted = async () => {
    const server = new PGLiteSocketServer({ db: await PGlite.create(), port: 54329, host: '127.0.0.1' });
    await server.start();
    return openHostedDb('postgres://postgres:postgres@127.0.0.1:54329/postgres?sslmode=disable', 1);
  };
  app = createApp(process.env.STORE === 'hosted' ? await hosted() : await openDb(), { attemptsPerMinute: 1000 });
}, 40_000);

class Client {
  cookie = '';
  async call(method: string, path: string, body?: unknown, headers: Record<string, string> = { 'x-closet': '1' }) {
    const r = await app.request('/api' + path, { method, headers: { ...headers, cookie: this.cookie, 'content-type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const set = r.headers.get('set-cookie');
    if (set) this.cookie = set.split(';')[0]!;
    return { status: r.status, body: (await r.json()) as any };
  }
  state = async () => (await this.call('GET', '/state')).body as State;
}
let n = 0;
async function user() {
  const c = new Client();
  const username = `user_${++n}`;
  expect((await c.call('POST', '/signup', { username, displayName: username, password: 'test-password' })).status).toBe(201);
  return { c, ...(await c.state()).me };
}
const item = async (c: Client, name = 'Tee') => (await c.call('POST', '/items', { name, description: '', spec: makeSpec('tshirt') })).body.id as string;
async function friends() {
  const a = await user(), b = await user();
  await a.c.call('POST', '/friends', { code: b.friendCode.toLowerCase().replace('-', ' ') });
  await b.c.call('POST', `/friends/${a.id}/accept`);
  return { a, b };
}
const days = { from: '2027-03-01', until: '2027-03-03' };

describe('accounts', () => {
  it('logs in, rejects bad passwords and logs out', async () => {
    const u = await user(), c = new Client();
    expect((await c.call('POST', '/login', { username: u.username, password: 'wrong' })).status).toBe(401);
    expect((await c.call('POST', '/login', { username: 'nobody', password: 'wrong' })).status).toBe(401);
    expect((await c.call('POST', '/login', { username: u.username.toUpperCase(), password: 'test-password' })).status).toBe(200);
    const old = c.cookie;
    await c.call('POST', '/logout');
    c.cookie = old;
    expect((await c.call('GET', '/state')).status).toBe(401);
  });
  it('refuses duplicate names, short passwords and requests from other sites', async () => {
    const u = await user(), c = new Client();
    expect((await c.call('POST', '/signup', { username: u.username, displayName: 'x', password: 'test-password' })).status).toBe(409);
    expect((await c.call('POST', '/signup', { username: 'fresh', displayName: 'x', password: 'short' })).status).toBe(400);
    expect((await u.c.call('POST', '/items', {}, {})).status).toBe(403);
  });
  it('limits password guessing', async () => {
    const strict = createApp(await openDb(), { attemptsPerMinute: 3 });
    const go = () => strict.request('/api/login', { method: 'POST', headers: { 'x-closet': '1' }, body: JSON.stringify({ username: 'x', password: 'y' }) });
    for (let i = 0; i < 3; i++) expect((await go()).status).toBe(401);
    expect((await go()).status).toBe(429);
  }, 40_000);
  it('never sends password hashes', async () => {
    const { a } = await friends();
    expect(JSON.stringify(await a.c.state())).not.toMatch(/password|hash/i);
  });
});

describe('closets', () => {
  it('adds, edits and removes items', async () => {
    const { c } = await user();
    const id = await item(c);
    expect((await c.call('PUT', `/items/${id}`, { name: 'New', spec: makeSpec('jeans') })).body.spec.type).toBe('jeans');
    expect((await c.call('DELETE', `/items/${id}`)).status).toBe(200);
    expect((await c.state()).items).toEqual([]);
  });
  it('rejects invalid items and avatars', async () => {
    const { c } = await user();
    for (const over of [{ color: 'red' }, { type: 'spaceship' }, { extra: 1 }]) expect((await c.call('POST', '/items', { name: 'x', spec: { ...makeSpec('tshirt'), ...over } })).status).toBe(400);
    expect((await c.call('PUT', '/avatar', { ...DEFAULT_AVATAR, hair: 'snakes' })).status).toBe(400);
    expect((await c.call('PUT', '/avatar', { ...DEFAULT_AVATAR, hair: 'afro' })).status).toBe(200);
    expect((await c.state()).me.avatar.hair).toBe('afro');
  });
  it('keeps strangers out', async () => {
    const a = await user(), b = await user();
    const id = await item(a.c);
    expect((await b.c.call('GET', `/friends/${a.id}/closet`)).status).toBe(403);
    expect((await b.c.call('PUT', `/items/${id}`, { name: 'Mine now', spec: makeSpec('tshirt') })).status).toBe(404);
    expect((await b.c.call('DELETE', `/items/${id}`)).status).toBe(404);
    expect((await b.c.call('POST', '/outfits', { name: 'x', itemIds: [id], tucked: false })).status).toBe(404);
    expect((await b.c.call('POST', '/borrows', { itemId: id, ...days })).status).toBe(404);
  });
});

describe('friends', () => {
  it('needs the other person to accept', async () => {
    const a = await user(), b = await user();
    await a.c.call('POST', '/friends', { code: b.friendCode });
    expect((await a.c.call('GET', `/friends/${b.id}/closet`)).status).toBe(403);
    expect((await a.c.call('POST', `/friends/${b.id}/accept`)).status).toBe(404);
    expect((await b.c.state()).friends.incoming).toHaveLength(1);
    await b.c.call('POST', `/friends/${a.id}/accept`);
    expect((await a.c.call('GET', `/friends/${b.id}/closet`)).status).toBe(200);
  });
  it('drops a former friend’s clothes from outfits', async () => {
    const { a, b } = await friends();
    const mine = await item(a.c), theirs = await item(b.c);
    await a.c.call('POST', '/outfits', { name: 'Mix', itemIds: [mine, theirs], tucked: true });
    expect((await a.c.state()).outfits[0]!.items).toHaveLength(2);
    await b.c.call('DELETE', `/friends/${a.id}`);
    expect((await a.c.state()).outfits[0]!.items.map((i) => i.id)).toEqual([mine]);
    expect((await a.c.call('GET', `/friends/${b.id}/closet`)).status).toBe(403);
  });
});

describe('borrowing', () => {
  it('goes from request to return, with each step belonging to one person', async () => {
    const { a, b } = await friends();
    const id = await item(b.c);
    await a.c.call('POST', '/borrows', { itemId: id, ...days, note: 'please' });
    const loan = (await b.c.state()).borrows[0]!;
    const move = (c: Client, m: string) => c.call('POST', `/borrows/${loan.id}/${m}`).then((r) => r.status);
    expect(loan).toMatchObject({ status: 'requested', from: days.from, until: days.until });
    expect(await move(a.c, 'approve')).toBe(404);
    expect(await move((await user()).c, 'approve')).toBe(404);
    expect(await move(b.c, 'lend')).toBe(409);
    expect(await move(b.c, 'approve')).toBe(200);
    expect(await move(b.c, 'lend')).toBe(200);
    expect((await b.c.call('DELETE', `/items/${id}`)).status).toBe(409);
    expect((await a.c.call('DELETE', `/friends/${b.id}`)).status).toBe(409);
    expect(await move(b.c, 'return')).toBe(200);
    expect(await move(b.c, 'constructor')).toBe(404);
  });
  it('will not promise one item to two people on the same day', async () => {
    const { a, b } = await friends();
    const other = await user();
    await other.c.call('POST', '/friends', { code: b.friendCode });
    await b.c.call('POST', `/friends/${other.id}/accept`);
    const id = await item(b.c);
    await a.c.call('POST', '/borrows', { itemId: id, ...days });
    await other.c.call('POST', '/borrows', { itemId: id, from: '2027-03-03', until: '2027-03-04' });
    const [second, first] = (await b.c.state()).borrows;
    expect((await b.c.call('POST', `/borrows/${first!.id}/approve`)).status).toBe(200);
    expect((await b.c.call('POST', `/borrows/${second!.id}/approve`)).status).toBe(409);
    expect((await other.c.call('POST', '/borrows', { itemId: id, from: '2027-03-04', until: '2027-03-04' })).status).toBe(201);
    expect((await other.c.call('POST', '/borrows', { itemId: id, from: '2027-03-09', until: '2027-03-01' })).status).toBe(400);
  });
});

describe('events', () => {
  const party = { title: 'Party', day: '2027-03-01', time: '19:00', place: 'Here', dressCode: 'Pink' };
  const look = (itemIds: string[]) => ({ itemIds, tucked: false, bootsOver: true, pose: 'wave' });
  it('is for friends of the host, who can post a look', async () => {
    const { a, b } = await friends(), stranger = await user();
    const { id } = (await a.c.call('POST', '/events', party)).body;
    expect((await stranger.c.state()).events).toEqual([]);
    expect((await stranger.c.call('POST', `/events/${id}/rsvp`, { status: 'going' })).status).toBe(404);
    const tee = await item(b.c, 'Party tee');
    expect((await b.c.call('POST', `/events/${id}/rsvp`, { status: 'going', look: look([tee]) })).status).toBe(200);
    expect((await stranger.c.call('POST', '/outfits', { name: 'x', itemIds: [tee], tucked: false })).status).toBe(404);
    const guest = async () => (await a.c.state()).events[0]!.guests.find((g) => g.person.id === b.id);
    expect(await guest()).toMatchObject({ status: 'going', look: { pose: 'wave', items: [{ name: 'Party tee' }] } });
    await b.c.call('DELETE', `/items/${tee}`);
    await b.c.call('POST', `/events/${id}/rsvp`, { status: 'maybe' });
    expect(await guest()).toMatchObject({ status: 'maybe', look: { items: [{ name: 'Party tee' }] } });
    await b.c.call('POST', `/events/${id}/rsvp`, { status: 'no' });
    expect(await guest()).toMatchObject({ status: 'no', look: null });
    expect((await b.c.call('DELETE', `/events/${id}`)).status).toBe(404);
    expect((await a.c.call('DELETE', `/events/${id}`)).status).toBe(200);
  });
  it('rejects nonsense', async () => {
    const { c } = await user();
    for (const bad of [{ day: 'tomorrow' }, { title: ' ' }, { time: '25:00' }]) expect((await c.call('POST', '/events', { ...party, ...bad })).status).toBe(400);
  });
  it('makes photos only from posted looks, and keeps them after the event is deleted', async () => {
    const { a, b } = await friends();
    const { id } = (await a.c.call('POST', '/events', party)).body;
    const snap = () => a.c.call('POST', '/photos', { caption: 'Us', scene: 'party', eventId: id, peopleIds: [b.id], look: null }).then((r) => r.status);
    expect(await snap()).toBe(403);
    await a.c.call('POST', `/events/${id}/rsvp`, { status: 'going', look: look([await item(a.c)]) });
    expect(await snap()).toBe(409);
    await b.c.call('POST', `/events/${id}/rsvp`, { status: 'going', look: look([await item(b.c)]) });
    expect(await snap()).toBe(201);
    await a.c.call('DELETE', `/events/${id}`);
    expect((await b.c.state()).photos[0]).toMatchObject({ eventId: null, eventTitle: 'Party', people: [{ id: a.id }, { id: b.id }] });
  });
});

describe('photos with friends', () => {
  it('waits for each friend, and lets them leave', async () => {
    const { a, b } = await friends(), stranger = await user();
    const pose = async (c: Client) => ({ itemIds: [await item(c)], tucked: false, bootsOver: false, pose: 'peace' });
    const make = async (peopleIds: string[]) => a.c.call('POST', '/photos', { caption: 'BFFs', scene: 'booth', eventId: null, peopleIds, look: await pose(a.c) });
    expect((await make([stranger.id])).status).toBe(403);
    const { id } = (await make([b.id])).body;
    expect((await b.c.state()).photos[0]!.people.map((p) => !!p.look)).toEqual([true, false]);
    expect((await stranger.c.call('POST', `/photos/${id}/join`, await pose(stranger.c))).status).toBe(404);
    expect((await b.c.call('POST', `/photos/${id}/join`, await pose(b.c))).status).toBe(200);
    expect((await a.c.state()).photos[0]!.people.every((p) => p.look)).toBe(true);
    await b.c.call('DELETE', `/photos/${id}`);
    expect((await b.c.state()).photos).toEqual([]);
    expect((await a.c.state()).photos[0]!.people).toHaveLength(1);
    await a.c.call('DELETE', `/photos/${id}`);
    expect((await a.c.state()).photos).toEqual([]);
  });
});

describe('demo', () => {
  it('gives each visitor a private closet with friends', async () => {
    const x = new Client(), y = new Client();
    await x.call('POST', '/demo'); await y.call('POST', '/demo');
    const [s, t] = [await x.state(), await y.state()];
    expect(s.items.length).toBeGreaterThan(20);
    expect(s.friends).toMatchObject({ friends: [{ displayName: 'Mia' }, { displayName: 'Thandi' }], incoming: [{ displayName: 'Alex' }] });
    expect(s.me.id).not.toBe(t.me.id);
    expect(s.events[0]!.guests).toHaveLength(2);
    expect(s.photos).toHaveLength(2);
    const closet = (await x.call('GET', `/friends/${s.friends.friends[0]!.id}/closet`)).body;
    expect((await x.call('POST', '/borrows', { itemId: closet[0].id, ...days })).body.status).toBe('approved');
    expect((await y.call('GET', `/friends/${s.friends.friends[0]!.id}/closet`)).status).toBe(403);
  });
});
