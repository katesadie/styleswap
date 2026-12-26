/** A demo account with a full closet and three friends, so visitors can play at once. */
import { randomBytes, randomUUID } from 'node:crypto';
import { DEFAULT_AVATAR, POSES, type Avatar, type ItemSpec } from '../shared/catalog.ts';
import { describe } from '../shared/describe.ts';
import type { Look } from '../shared/schemas.ts';
import { dressMe, type Theme } from '../shared/wear.ts';
import { newFriendCode } from './auth.ts';
import type { Db } from './db.ts';

export const CLOSETS: { name: string; avatar: Partial<Avatar>; items: string[] }[] = [
  { name: 'Demo Doll', avatar: { hair: 'long', hairColor: '#7d4a2c', fringe: 'side', eyeColor: '#3f8f5b', shadow: '#f59ac6' }, items: [
    'pink baby tee with a white butterfly', 'white tank top', 'black strappy cami with lace', 'navy striped jersey', 'purple hoodie with a star', 'red plaid flannel shirt',
    'flared blue jeans', 'baggy light blue jeans', 'denim mini skirt', 'pink pleated skirt', 'camo cargo pants', 'baby blue floral dress', 'black maxi skirt',
    'cropped denim jacket', 'leopard print fur jacket', 'pink knee high platform boots', 'white sneakers with pink', 'chunky black platform boots', 'hot pink heels',
    'pink handbag', 'brown shoulder bag', 'pink shield sunglasses', 'black beret', 'burgundy beanie', 'gold heart necklace', 'black choker', 'studded belt', 'white knee socks'] },
  { name: 'Thandi', avatar: { skin: '#7c472b', hair: 'bigcurls', hairColor: '#2a2024', streaks: '#a0633d', highlights: 'balayage', fringe: 'middle', eyes: 'almond', eyeColor: '#4a2c1e', lips: '#8d3a3f', body: 'curvy' }, items: [
    'orange halter top', 'white corset', 'zebra print mini skirt', 'brown leather flared pants', 'gold satin slip dress', 'black blazer', 'emerald satin maxi dress', 'cowboy boots', 'gold heels', 'cream tote bag with cherries', 'gold chain belt', 'brown sunglasses', 'cowboy hat'] },
  { name: 'Mia', avatar: { skin: '#f6cfb5', hair: 'pigtails', hairColor: '#e0b766', streaks: '#f27bb5', highlights: 'tips', fringe: 'full', eyes: 'doe', eyeColor: '#3f86c4', shadow: '#7fc4f2', body: 'slim' }, items: [
    'lilac tube top', 'tie dye tank top', 'white shirt', 'pink velour track pants', 'pink velour zip up hoodie', 'lavender ruffle mini skirt', 'silver puffer jacket', 'fluffy pink boots', 'pink leg warmers', 'black fishnets', 'lilac shoulder bag', 'pink cap with a star', 'silver star necklace'] },
  { name: 'Alex', avatar: { skin: '#d99c72', hair: 'short', hairColor: '#4d2f24', fringe: 'side', eyes: 'sleepy', eyeColor: '#80522d', body: 'broad', lashes: false, blush: false, lips: '#a86a4e', brows: 'bold' }, items: [
    'black baggy tee with a skull', 'green polo shirt', 'striped long sleeve tee', 'black baggy jeans', 'khaki long cargo shorts', 'black leather jacket', 'olive coat', 'black high tops', 'black beanie', 'blue bucket hat', 'black crossbody bag', 'studded belt'] },
];
/** Dresses a demo friend from their own closet. */
export async function demoLook(db: Db, userId: string, theme: Theme = 'party'): Promise<Look> {
  const closet = await db.query<{ id: string; name: string; spec: ItemSpec }>('select id, name, spec from items where owner_id = $1', [userId]);
  return { items: dressMe(closet, theme).map(({ name, spec }) => ({ name, spec })), tucked: false, bootsOver: true, pose: POSES[Math.floor(Math.random() * POSES.length)]! };
}
const title = (s: string) => s[0]!.toUpperCase() + s.slice(1);

export async function createDemo(db: Db): Promise<string> {
  return db.tx(async (t) => {
    const ids: string[] = [];
    const items: Record<string, string>[] = [];
    for (const c of CLOSETS) {
      const id = randomUUID();
      // "!" is never a valid hash, so nobody can log in to these with a password.
      await t.query('insert into users (id, username, display_name, password_hash, friend_code, avatar, is_demo) values ($1,$2,$3,$4,$5,$6,true)',
        [id, `demo_${randomBytes(5).toString('hex')}`, c.name, '!', newFriendCode(), JSON.stringify({ ...DEFAULT_AVATAR, ...c.avatar })]);
      ids.push(id);
      const mine: Record<string, string> = {};
      for (const text of c.items) {
        const [row] = await t.query<{ id: string }>('insert into items (owner_id, name, description, spec, wears) values ($1,$2,$3,$4,$5) returning id', [id, title(text), text, JSON.stringify(describe(text).spec), (text.length * 7) % 9]);
        mine[text] = row!.id;
      }
      items.push(mine);
    }
    const [me, thandi, mia, alex] = ids as [string, string, string, string];
    await t.query('insert into friendships values ($1,$2,true), ($3,$1,true), ($4,$1,false)', [me, thandi, mia, alex]);
    await t.query(`insert into borrows (item_id, borrower_id, from_day, until_day, note) values ($1,$2,current_date + 3,current_date + 5,'For Saturday, pretty please?')`, [items[0]!['leopard print fur jacket'], thandi]);
    const [o] = await t.query<{ id: string }>(`insert into outfits (owner_id, name) values ($1,'Mall day') returning id`, [me]);
    for (const n of ['pink baby tee with a white butterfly', 'denim mini skirt', 'pink knee high platform boots', 'pink handbag']) await t.query('insert into outfit_items values ($1,$2)', [o!.id, items[0]![n]]);
    // A party to plan for, a memory to look back on, and a photo waiting for you.
    const [party] = await t.query<{ id: string }>(`insert into events (host_id, title, day, start_time, place, dress_code) values ($1,'Thandi’s Y2K birthday',current_date + 6,'19:00','Thandi’s place','Low-rise, high shine') returning id`, [thandi]);
    for (const p of [thandi, mia]) await t.query(`insert into event_guests values ($1,$2,'going',$3)`, [party!.id, p, JSON.stringify(await demoLook(t, p))]);
    const mine: Look = { items: ['pink baby tee with a white butterfly', 'denim mini skirt', 'pink knee high platform boots', 'pink handbag'].map((n) => ({ name: title(n), spec: describe(n).spec })), tucked: false, bootsOver: true, pose: 'hip' };
    const snap = async (owner: string, caption: string, scene: string, ago: number, people: [string, Look | null][]) => {
      const [p] = await t.query<{ id: string }>('insert into photos (owner_id, caption, scene, day) values ($1,$2,$3,current_date - $4::int) returning id', [owner, caption, scene, ago]);
      for (const [n, [who, look]] of people.entries()) await t.query('insert into photo_people (photo_id, user_id, place, look, avatar) select $1, id, $3, $4::jsonb, case when $4::jsonb is null then null else avatar end from users where id = $2', [p!.id, who, n, look ? JSON.stringify(look) : null]);
    };
    await snap(me, 'Mall day!', 'mall', 9, [[thandi, await demoLook(t, thandi, 'denim')], [me, mine], [mia, await demoLook(t, mia, 'pink')]]);
    await snap(mia, 'Booth pics?', 'booth', 0, [[mia, { ...(await demoLook(t, mia, 'pink')), pose: 'peace' }], [me, null]]);
    return me;
  });
}

/** Demo accounts last a day. */
export const clearOldDemos = (db: Db) => db.query(`delete from users where is_demo and created_at < now() - interval '1 day'`);
