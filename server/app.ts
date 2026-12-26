import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import { DEFAULT_AVATAR } from '../shared/catalog.ts';
import * as schema from '../shared/schemas.ts';
import type { Borrow, EventInfo, Friends, Item, Look, Me, Outfit, Person, Photo, State } from '../shared/schemas.ts';
import { checkPassword, DUMMY_HASH, hashPassword, hashToken, newFriendCode, newToken } from './auth.ts';
import type { Db } from './db.ts';
import { createDemo, demoLook } from './seed.ts';

type Env = { Variables: { userId: string } };
const COOKIE = 'closet_session';
const DAYS = 30;
const fail = (status: 400 | 401 | 403 | 404 | 409 | 429, message: string): never => { throw new HTTPException(status, { message }); };

const ITEM = `i.id, i.owner_id as "ownerId", i.name, i.description, i.spec, i.wears`;
const person = (t: string) => `json_build_object('id', ${t}.id, 'username', ${t}.username, 'displayName', ${t}.display_name, 'avatar', ${t}.avatar)`;
/** True when $me and the other user have accepted each other. */
const FRIENDS = (me: string, other: string) => `exists (select 1 from friendships f where f.accepted and ((f.requester_id = ${me} and f.addressee_id = ${other}) or (f.addressee_id = ${me} and f.requester_id = ${other})))`;

export interface Options { secureCookies?: boolean; attemptsPerMinute?: number }

export function createApp(db: Db, { secureCookies = false, attemptsPerMinute = 10 }: Options = {}) {
  const app = new Hono<Env>();

  app.onError((e, c) => {
    if (e instanceof HTTPException) return c.json({ error: e.message || 'Something went wrong.' }, e.status);
    console.error(e);
    return c.json({ error: 'Something went wrong on our side. Please try again.' }, 500);
  });
  app.use('/api/*', bodyLimit({ maxSize: 32 * 1024 }));
  app.use('/api/*', async (c, next) => {
    c.header('Cache-Control', 'no-store');
    c.header('X-Content-Type-Options', 'nosniff');
    // Only our own pages can send this header, which blocks cross-site requests.
    if (c.req.method !== 'GET' && c.req.header('x-closet') !== '1') fail(403, 'Request blocked.');
    await next();
  });

  async function body<S extends z.ZodType>(c: Context, s: S): Promise<z.output<S>> {
    const r = s.safeParse(await c.req.json().catch(() => null));
    if (r.success) return r.data;
    return fail(400, r.error.issues[0]?.message ?? 'Please check what you entered.');
  }
  const id = (c: Context) => { const r = z.uuid().safeParse(c.req.param('id')); return r.success ? r.data : fail(404, 'Not found.'); };

  /* ----- Accounts ----- */
  const attempts = new Map<string, { n: number; reset: number }>();
  function limit(key: string) {
    const now = Date.now();
    if (attempts.size > 5000) for (const [k, v] of attempts) if (v.reset < now) attempts.delete(k);
    const a = attempts.get(key);
    if (!a || a.reset < now) attempts.set(key, { n: 1, reset: now + 60_000 });
    else if (++a.n > attemptsPerMinute) fail(429, 'Too many tries. Wait a minute and try again.');
  }
  async function startSession(c: Context, userId: string) {
    const token = newToken();
    await db.query('delete from sessions where expires_at < now()');
    await db.query(`insert into sessions values ($1, $2, now() + interval '${DAYS} days')`, [hashToken(token), userId]);
    setCookie(c, COOKIE, token, { httpOnly: true, sameSite: 'Lax', secure: secureCookies, path: '/', maxAge: DAYS * 86400 });
  }

  app.post('/api/signup', async (c) => {
    limit('signup');
    const b = await body(c, schema.signup);
    const hash = await hashPassword(b.password);
    const [u] = await db.query<{ id: string }>('insert into users (username, display_name, password_hash, friend_code, avatar) values ($1,$2,$3,$4,$5) on conflict (username) do nothing returning id',
      [b.username, b.displayName, hash, newFriendCode(), JSON.stringify(DEFAULT_AVATAR)]);
    if (!u) return fail(409, 'That username is taken.');
    await startSession(c, u.id);
    return c.json({ ok: true }, 201);
  });
  app.post('/api/login', async (c) => {
    const b = await body(c, schema.login);
    limit('login:' + b.username);
    const [u] = await db.query<{ id: string; password_hash: string }>('select id, password_hash from users where username = $1 and not is_demo', [b.username]);
    const good = await checkPassword(b.password, u?.password_hash ?? DUMMY_HASH);
    if (!u || !good) return fail(401, 'That username and password don’t match.');
    await startSession(c, u.id);
    return c.json({ ok: true });
  });
  app.post('/api/demo', async (c) => {
    limit('demo');
    await startSession(c, await createDemo(db));
    return c.json({ ok: true }, 201);
  });
  app.post('/api/logout', async (c) => {
    const t = getCookie(c, COOKIE);
    if (t) await db.query('delete from sessions where token_hash = $1', [hashToken(t)]);
    deleteCookie(c, COOKIE, { path: '/' });
    return c.json({ ok: true });
  });

  /* ----- Everything below needs a login ----- */
  app.use('/api/*', async (c, next) => {
    const t = getCookie(c, COOKIE);
    const [s] = t ? await db.query<{ user_id: string }>('select user_id from sessions where token_hash = $1 and expires_at > now()', [hashToken(t)]) : [];
    if (!s) return fail(401, 'Please log in.');
    c.set('userId', s.user_id);
    await next();
  });

  async function outfitsOf(me: string): Promise<Outfit[]> {
    // An item from a former friend silently drops out of the outfit.
    return db.query<Outfit>(`select o.id, o.name, o.tucked, o.boots_over as "bootsOver", coalesce((select json_agg(json_build_object('id', i.id, 'ownerId', i.owner_id, 'name', i.name, 'description', i.description, 'spec', i.spec, 'wears', i.wears))
      from outfit_items oi join items i on i.id = oi.item_id where oi.outfit_id = o.id and (i.owner_id = $1 or ${FRIENDS('$1', 'i.owner_id')})), '[]') as items
      from outfits o where o.owner_id = $1 order by o.created_at desc`, [me]);
  }
  async function friendsOf(me: string): Promise<Friends> {
    const rows = await db.query<{ who: Person; accepted: boolean; mine: boolean }>(`select ${person('u')} as who, f.accepted, f.requester_id = $1 as mine
      from friendships f join users u on u.id = case when f.requester_id = $1 then f.addressee_id else f.requester_id end
      where $1 in (f.requester_id, f.addressee_id) order by u.display_name`, [me]);
    const pick = (f: (r: (typeof rows)[number]) => boolean) => rows.filter(f).map((r) => r.who);
    return { friends: pick((r) => r.accepted), incoming: pick((r) => !r.accepted && !r.mine), outgoing: pick((r) => !r.accepted && r.mine) };
  }
  const borrowsOf = (me: string) => db.query<Borrow>(`select b.id, json_build_object('id', i.id, 'ownerId', i.owner_id, 'name', i.name, 'description', i.description, 'spec', i.spec, 'wears', i.wears) as item,
      ${person('o')} as owner, ${person('w')} as borrower, b.from_day::text as "from", b.until_day::text as "until", b.note, b.status
      from borrows b join items i on i.id = b.item_id join users o on o.id = i.owner_id join users w on w.id = b.borrower_id
      where $1 in (i.owner_id, b.borrower_id) order by b.created_at desc limit 100`, [me]);
  /** Events hosted by you or a friend, from two months ago onwards. */
  const eventsOf = (me: string) => db.query<EventInfo>(`select e.id, e.title, e.day::text as day, e.start_time as time, e.place, e.dress_code as "dressCode", ${person('h')} as host,
      coalesce((select json_agg(json_build_object('person', ${person('u')}, 'status', g.status, 'look', g.look) order by u.display_name) from event_guests g join users u on u.id = g.user_id where g.event_id = e.id), '[]') as guests
      from events e join users h on h.id = e.host_id where (e.host_id = $1 or ${FRIENDS('$1', 'e.host_id')}) and e.day > current_date - 60 order by e.day, e.start_time`, [me]);
  const photosOf = (me: string) => db.query<Photo>(`select p.id, p.owner_id as "ownerId", p.caption, p.scene, p.day::text as day, p.event_id as "eventId", p.event_title as "eventTitle",
      (select json_agg(json_build_object('id', u.id, 'displayName', u.display_name, 'avatar', coalesce(x.avatar, u.avatar), 'look', x.look) order by x.place) from photo_people x join users u on u.id = x.user_id where x.photo_id = p.id) as people
      from photos p where exists (select 1 from photo_people x where x.photo_id = p.id and x.user_id = $1) order by p.day desc, p.created_at desc limit 200`, [me]);
  const itemsOf = (owner: string) => db.query<Item>(`select ${ITEM} from items i where i.owner_id = $1 order by i.created_at desc`, [owner]);

  app.get('/api/state', async (c) => {
    const me = c.get('userId');
    const [u] = await db.query<Me>('select id, username, display_name as "displayName", friend_code as "friendCode", avatar, is_demo as "isDemo" from users where id = $1', [me]);
    const [items, outfits, borrows, friends, events, photos] = await Promise.all([itemsOf(me), outfitsOf(me), borrowsOf(me), friendsOf(me), eventsOf(me), photosOf(me)]);
    return c.json({ me: u!, items, outfits, borrows, friends, events, photos } satisfies State);
  });
  app.put('/api/avatar', async (c) => {
    await db.query('update users set avatar = $2 where id = $1', [c.get('userId'), JSON.stringify(await body(c, schema.avatar))]);
    return c.json({ ok: true });
  });

  /* ----- Closet ----- */
  app.post('/api/items', async (c) => {
    const b = await body(c, schema.newItem), me = c.get('userId');
    const [n] = await db.query<{ n: number }>('select count(*)::int as n from items where owner_id = $1', [me]);
    if (n!.n >= 500) fail(409, 'Your closet is full (500 items).');
    const [i] = await db.query<Item>(`insert into items as i (owner_id, name, description, spec) values ($1,$2,$3,$4) returning ${ITEM}`, [me, b.name, b.description, JSON.stringify(b.spec)]);
    return c.json(i!, 201);
  });
  app.put('/api/items/:id', async (c) => {
    const b = await body(c, schema.newItem);
    const [i] = await db.query<Item>(`update items as i set name = $3, description = $4, spec = $5 where i.id = $1 and i.owner_id = $2 returning ${ITEM}`, [id(c), c.get('userId'), b.name, b.description, JSON.stringify(b.spec)]);
    return i ? c.json(i) : fail(404, 'That item isn’t in your closet.');
  });
  app.delete('/api/items/:id', async (c) => {
    const [out] = await db.query(`select 1 from borrows b join items i on i.id = b.item_id where b.item_id = $1 and i.owner_id = $2 and b.status = 'lent'`, [id(c), c.get('userId')]);
    if (out) fail(409, 'A friend still has this item. Mark it as returned first.');
    const gone = await db.query('delete from items where id = $1 and owner_id = $2 returning id', [id(c), c.get('userId')]);
    return gone.length ? c.json({ ok: true }) : fail(404, 'That item isn’t in your closet.');
  });

  /** Your own clothes and your friends' are fair game; anyone else's are not. */
  async function wearable(q: Db, me: string, ids: string[]) {
    const items = await q.query<{ name: string; spec: Item['spec'] }>(`select i.name, i.spec from items i where i.id = any($2::uuid[]) and (i.owner_id = $1 or ${FRIENDS('$1', 'i.owner_id')})`, [me, ids]);
    if (items.length !== ids.length) fail(404, 'One of those items isn’t available any more.');
    return items;
  }
  const freeze = async (q: Db, me: string, l: z.output<typeof schema.newLook>): Promise<Look> =>
    ({ items: await wearable(q, me, [...new Set(l.itemIds)]), tucked: l.tucked, bootsOver: l.bootsOver, pose: l.pose });

  app.post('/api/outfits', async (c) => {
    const b = await body(c, schema.newOutfit), me = c.get('userId');
    const ids = [...new Set(b.itemIds)];
    const outfit = await db.tx(async (t) => {
      await wearable(t, me, ids);
      const [o] = await t.query<{ id: string }>('insert into outfits (owner_id, name, tucked, boots_over) values ($1,$2,$3,$4) returning id', [me, b.name, b.tucked, b.bootsOver]);
      await t.query('insert into outfit_items select $1, unnest($2::uuid[])', [o!.id, ids]);
      return o!;
    });
    return c.json(outfit, 201);
  });
  app.delete('/api/outfits/:id', async (c) => {
    const gone = await db.query('delete from outfits where id = $1 and owner_id = $2 returning id', [id(c), c.get('userId')]);
    return gone.length ? c.json({ ok: true }) : fail(404, 'Outfit not found.');
  });
  app.post('/api/outfits/:id/wear', async (c) => {
    const [o] = await db.query('select 1 from outfits where id = $1 and owner_id = $2', [id(c), c.get('userId')]);
    if (!o) fail(404, 'Outfit not found.');
    await db.query('update items set wears = wears + 1 where owner_id = $2 and id in (select item_id from outfit_items where outfit_id = $1)', [id(c), c.get('userId')]);
    return c.json({ ok: true });
  });

  /* ----- Friends ----- */
  const areFriends = async (a: string, b: string, q: Db = db) => (await q.query<{ ok: boolean }>(`select ${FRIENDS('$1::uuid', '$2::uuid')} as ok`, [a, b]))[0]!.ok;

  app.post('/api/friends', async (c) => {
    const me = c.get('userId');
    limit('friend:' + me);
    const { code } = await body(c, schema.friendCode);
    const compact = code.replace(/[^A-Z0-9]/g, '');
    const [u] = await db.query<{ id: string }>('select id from users where friend_code = $1', [`${compact.slice(0, 4)}-${compact.slice(4)}`]);
    if (!u) return fail(404, 'Nobody has that friend code. Check it with your friend.');
    if (u.id === me) fail(400, 'That’s your own code. Send it to a friend!');
    // If they already asked you, entering their code accepts.
    const [accepted] = await db.query('update friendships set accepted = true where requester_id = $2 and addressee_id = $1 returning 1', [me, u.id]);
    if (!accepted) await db.query('insert into friendships values ($1,$2,false) on conflict do nothing', [me, u.id]);
    return c.json({ accepted: !!accepted }, 201);
  });
  app.post('/api/friends/:id/accept', async (c) => {
    const ok = await db.query('update friendships set accepted = true where requester_id = $1 and addressee_id = $2 returning 1', [id(c), c.get('userId')]);
    return ok.length ? c.json({ ok: true }) : fail(404, 'That request has gone.');
  });
  app.delete('/api/friends/:id', async (c) => {
    const me = c.get('userId'), other = id(c);
    await db.tx(async (t) => {
      const between = `from borrows b join items i on i.id = b.item_id where ((i.owner_id = $1 and b.borrower_id = $2) or (i.owner_id = $2 and b.borrower_id = $1))`;
      if ((await t.query(`select 1 ${between} and b.status = 'lent'`, [me, other])).length) fail(409, 'One of you still has the other’s clothes. Sort out returns first.');
      await t.query(`update borrows set status = 'cancelled' where id in (select b.id ${between} and b.status in ('requested','approved'))`, [me, other]);
      await t.query('delete from friendships where (requester_id = $1 and addressee_id = $2) or (requester_id = $2 and addressee_id = $1)', [me, other]);
    });
    return c.json({ ok: true });
  });
  app.get('/api/friends/:id/closet', async (c) => {
    if (!(await areFriends(c.get('userId'), id(c)))) fail(403, 'You can only see the closets of accepted friends.');
    return c.json(await itemsOf(id(c)));
  });

  /* ----- Borrowing ----- */
  const clash = async (q: Db, itemId: string, from: string, until: string) =>
    (await q.query(`select 1 from borrows where item_id = $1 and status in ('approved','lent') and from_day <= $3::date and until_day >= $2::date`, [itemId, from, until])).length > 0;

  app.post('/api/borrows', async (c) => {
    const b = await body(c, schema.newBorrow), me = c.get('userId');
    const status = await db.tx(async (t) => {
      const [i] = await t.query<{ owner_id: string; is_demo: boolean }>('select i.owner_id, u.is_demo from items i join users u on u.id = i.owner_id where i.id = $1', [b.itemId]);
      if (!i || i.owner_id === me || !(await areFriends(me, i.owner_id, t))) return fail(404, 'You can only borrow from accepted friends.');
      if (await clash(t, b.itemId, b.from, b.until)) fail(409, 'Someone else has it on those days. Try other dates.');
      // Nobody is behind a demo friend, so they always say yes.
      const s = i.is_demo ? 'approved' : 'requested';
      await t.query('insert into borrows (item_id, borrower_id, from_day, until_day, note, status) values ($1,$2,$3,$4,$5,$6)', [b.itemId, me, b.from, b.until, b.note, s]);
      return s;
    });
    return c.json({ status }, 201);
  });
  const MOVES = {
    approve: { by: 'owner', from: ['requested'], to: 'approved' }, decline: { by: 'owner', from: ['requested'], to: 'declined' },
    lend: { by: 'owner', from: ['approved'], to: 'lent' }, return: { by: 'owner', from: ['lent'], to: 'returned' },
    cancel: { by: 'borrower', from: ['requested', 'approved'], to: 'cancelled' },
  } as const;
  app.post('/api/borrows/:id/:move', async (c) => {
    const move = Object.hasOwn(MOVES, c.req.param('move')) ? MOVES[c.req.param('move') as keyof typeof MOVES] : fail(404, 'Not found.');
    const me = c.get('userId'), borrowId = id(c);
    await db.tx(async (t) => {
      const [b] = await t.query<{ item_id: string; status: string; borrower_id: string; owner_id: string; f: string; u: string }>('select b.item_id, b.status, b.borrower_id, i.owner_id, b.from_day::text as f, b.until_day::text as u from borrows b join items i on i.id = b.item_id where b.id = $1 for update of b', [borrowId]);
      if (!b || (move.by === 'owner' ? b.owner_id : b.borrower_id) !== me) return fail(404, 'Request not found.');
      if (!(move.from as readonly string[]).includes(b.status)) fail(409, 'That request has already changed. Refresh to see it.');
      if (move.to === 'approved' && (await clash(t, b.item_id, b.f, b.u))) fail(409, 'You’ve already promised it to someone else on those days.');
      await t.query('update borrows set status = $2 where id = $1', [borrowId, move.to]);
    });
    return c.json({ ok: true });
  });

  /* ----- Events ----- */
  app.post('/api/events', async (c) => {
    const b = await body(c, schema.newEvent), me = c.get('userId');
    const id = await db.tx(async (t) => {
      const [n] = await t.query<{ n: number }>('select count(*)::int as n from events where host_id = $1 and day >= current_date', [me]);
      if (n!.n >= 50) fail(409, 'You already have 50 events coming up.');
      const [e] = await t.query<{ id: string }>('insert into events (host_id, title, day, start_time, place, dress_code) values ($1,$2,$3,$4,$5,$6) returning id', [me, b.title, b.day, b.time, b.place, b.dressCode]);
      await t.query(`insert into event_guests values ($1,$2,'going',null)`, [e!.id, me]);
      // Demo friends always turn up.
      const demos = await t.query<{ id: string }>(`select u.id from users u where u.is_demo and ${FRIENDS('$1', 'u.id')}`, [me]);
      for (const d of demos) await t.query(`insert into event_guests values ($1,$2,'going',$3)`, [e!.id, d.id, JSON.stringify(await demoLook(t, d.id))]);
      return e!.id;
    });
    return c.json({ id }, 201);
  });
  app.delete('/api/events/:id', async (c) => {
    const gone = await db.query('delete from events where id = $1 and host_id = $2 returning id', [id(c), c.get('userId')]);
    return gone.length ? c.json({ ok: true }) : fail(404, 'Only the host can delete an event.');
  });
  app.post('/api/events/:id/rsvp', async (c) => {
    const b = await body(c, schema.rsvp), me = c.get('userId'), eventId = id(c);
    await db.tx(async (t) => {
      const [e] = await t.query(`select 1 from events e where e.id = $2 and (e.host_id = $1 or ${FRIENDS('$1', 'e.host_id')})`, [me, eventId]);
      if (!e) fail(404, 'Event not found.');
      const look = b.look ? JSON.stringify(await freeze(t, me, b.look)) : null;
      // Leaving the look out keeps the posted one; null takes it down. Not going always does.
      await t.query(`insert into event_guests values ($1,$2,$3,$4) on conflict (event_id, user_id) do update set status = excluded.status, look = case when $3 = 'no' then null when $5::boolean then excluded.look else event_guests.look end`,
        [eventId, me, b.status, b.status === 'no' ? null : look, b.look !== undefined]);
    });
    return c.json({ ok: true });
  });

  /* ----- Photos ----- */
  app.post('/api/photos', async (c) => {
    const b = await body(c, schema.newPhoto), me = c.get('userId');
    const others = [...new Set(b.peopleIds)].filter((p) => p !== me);
    if (!others.length) fail(400, 'Choose at least one friend.');
    const photo = await db.tx(async (t) => {
      let title: string | null = null;
      const looks = new Map<string, unknown>();
      if (b.eventId) {
        // Posting a look to an event is what makes someone available for its photos.
        const guests = await t.query<{ user_id: string; look: unknown; title: string }>(`select g.user_id, g.look, e.title from event_guests g join events e on e.id = g.event_id where e.id = $1 and g.status <> 'no' and g.look is not null`, [b.eventId]);
        for (const g of guests) looks.set(g.user_id, g.look);
        title = guests[0]?.title ?? null;
        if (!looks.has(me)) fail(403, 'Post your own look to the event first.');
        if (others.some((p) => !looks.has(p))) fail(409, 'Someone you chose hasn’t posted a look yet.');
      } else {
        for (const p of others) if (!(await areFriends(me, p, t))) fail(403, 'You can only take photos with accepted friends.');
        if (!b.look) return fail(400, 'Put some clothes on first.');
        looks.set(me, await freeze(t, me, b.look));
        for (const d of await t.query<{ id: string }>('select id from users where is_demo and id = any($1::uuid[])', [others])) looks.set(d.id, await demoLook(t, d.id));
      }
      const [p] = await t.query<{ id: string }>('insert into photos (owner_id, event_id, event_title, caption, scene) values ($1,$2,$3,$4,$5) returning id', [me, b.eventId, title, b.caption, b.scene]);
      for (const [place, who] of [me, ...others].entries()) {
        const look = looks.get(who);
        await t.query('insert into photo_people (photo_id, user_id, place, look, avatar) select $1, u.id, $3, $4::jsonb, case when $4::jsonb is null then null else u.avatar end from users u where u.id = $2', [p!.id, who, place, look ? JSON.stringify(look) : null]);
      }
      return p!;
    });
    return c.json(photo, 201);
  });
  app.post('/api/photos/:id/join', async (c) => {
    const l = await body(c, schema.newLook), me = c.get('userId'), photoId = id(c);
    await db.tx(async (t) => {
      const look = await freeze(t, me, l);
      const ok = await t.query('update photo_people x set look = $3, avatar = u.avatar from users u where u.id = x.user_id and x.photo_id = $1 and x.user_id = $2 returning 1', [photoId, me, JSON.stringify(look)]);
      if (!ok.length) fail(404, 'You’re not in that photo.');
    });
    return c.json({ ok: true });
  });
  /** The person who took it deletes it for everyone; anyone else just steps out of it. */
  app.delete('/api/photos/:id', async (c) => {
    const args = [id(c), c.get('userId')];
    const gone = await db.query('delete from photos where id = $1 and owner_id = $2 returning id', args);
    if (!gone.length && !(await db.query('delete from photo_people where photo_id = $1 and user_id = $2 returning 1', args)).length) fail(404, 'You’re not in that photo.');
    return c.json({ ok: true });
  });

  app.all('/api/*', () => fail(404, 'Not found.'));
  return app;
}
