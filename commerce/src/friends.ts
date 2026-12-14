import { z } from 'zod';
import type { Route } from './app.ts';
import type { Sql, Tx } from './db.ts';
import { limit, requireUser } from './auth.ts';
import { badRequest, conflict, forbidden, notFound } from './lib/errors.ts';

export const reservedHandle=/^(guest|admin|moderator|tradecity|support)(?:[0-9_]|$)/i;
export const handle = z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,24}$/, 'Use 3–24 letters, numbers or underscores.');
const roomCode = z.string().trim().toUpperCase().regex(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/);
const mainKey = z.number().int().positive().max(2_147_483_647);
const orderPair = (a: number, b: number) => [Math.min(a, b), Math.max(a, b)] as const;

async function contact(sql: Sql | Tx, lookup: string) {
  const [profile] = await sql<{ id:number; allowRequests:boolean }[]>`
    select user_id as id, allow_requests as "allowRequests" from friend_profiles where handle=${lookup}`;
  if (!profile) throw notFound('Player not found. Check their exact username.');
  return profile;
}

async function pair(tx: Tx, me: number, other: number) {
  if (me === other) throw badRequest('same_player', 'Choose another player.');
  const [first, second] = orderPair(me, other);
  // Lock in a consistent order before mutating the relationship, even if no request exists yet.
  const locked = await tx`select user_id from friend_profiles where user_id in (${first}, ${second}) order by user_id for update`;
  if (locked.length !== 2) throw forbidden('Set up your Friends username first.');
  return [first, second] as const;
}

export const friendRoutes: Route = (app, deps) => {
  const { sql, now } = deps;

  app.get('/friends', async c => {
    const { id } = requireUser(c);
    const [profile] = await sql`select handle, allow_requests as "allowRequests" from friend_profiles where user_id=${id}`;
    if (!profile) return c.json({ profile:null, connections:[], blocked:[], invites:[] });
    const [connections, blocked, invites] = await Promise.all([
      sql`select f.handle, coalesce(p.display_name, u.name, f.handle) as name,
        case when r.accepted_at is not null then 'friend' when r.requested_by=${id} then 'outgoing' else 'incoming' end as state
        from friendships r join friend_profiles f on f.user_id=case when r.first_id=${id} then r.second_id else r.first_id end
        join users u on u.id=f.user_id left join player_profiles p on p.user_id=u.id
        where ${id} in (r.first_id, r.second_id) order by f.handle`,
      sql`select f.handle from friend_blocks b join friend_profiles f on f.user_id=b.target_id
        where b.owner_id=${id} order by f.handle`,
      sql`select f.handle, coalesce(p.display_name, u.name, f.handle) as name, i.room_code as "roomCode", i.expires_at as "expiresAt"
        from friend_room_invites i join friend_profiles f on f.user_id=i.sender_id join users u on u.id=i.sender_id
        left join player_profiles p on p.user_id=u.id
        where i.recipient_id=${id} and i.expires_at>${now()} order by i.expires_at desc`,
    ]);
    return c.json({ profile, connections, blocked, invites });
  });

  app.put('/friends/profile', async c => {
    const { id } = requireUser(c);
    const input = z.object({ handle, allowRequests:z.boolean() }).parse(await c.req.json());
    if(reservedHandle.test(input.handle)){
      const [prior]=await sql`select handle from friend_profiles where user_id=${id}`;
      if(prior?.handle!==input.handle)throw conflict('handle_taken','Choose another username.');
    }
    await limit(sql, deps, `friend-profile:${id}`, 12, 3600_000);
    try {
      await sql`insert into friend_profiles(user_id, handle, allow_requests) values(${id},${input.handle},${input.allowRequests})
        on conflict(user_id) do update set handle=excluded.handle, allow_requests=excluded.allow_requests`;
    } catch (error) {
      if ((error as {code?:string}).code === '23505') throw conflict('handle_taken','That username is already taken.');
      throw error;
    }
    return c.json({ profile:input });
  });

  app.post('/friends/requests', async c => {
    const { id } = requireUser(c);
    const lookup = handle.parse((await c.req.json()).handle);
    await limit(sql, deps, `friend-request:${id}`, 20, 3600_000);
    await sql.begin(async tx => {
      const { id:other } = await contact(tx, lookup);
      const [first, second] = await pair(tx, id, other);
      const [blocked] = await tx`select 1 from friend_blocks where (owner_id=${id} and target_id=${other}) or (owner_id=${other} and target_id=${id})`;
      const [target] = await tx`select allow_requests from friend_profiles where user_id=${other}`;
      if (blocked || !target.allow_requests) throw forbidden('This player is not accepting requests.');
      const [{ count }] = await tx<{ count:number }[]>`select count(*)::int from friendships
        where first_id in (${id},${other}) or second_id in (${id},${other})`;
      if (count >= 200) throw conflict('friend_limit','The friends or requests list is full.');
      await tx`insert into friendships(first_id,second_id,requested_by,created_at) values(${first},${second},${id},${now()})
        on conflict(first_id,second_id) do nothing`;
    });
    return c.json({ ok:true });
  });

  app.post('/friends/:handle/accept', async c => {
    const { id } = requireUser(c);
    const lookup = handle.parse(c.req.param('handle'));
    await sql.begin(async tx => {
      const { id:other } = await contact(tx, lookup);
      const [first, second] = await pair(tx, id, other);
      const [accepted] = await tx`update friendships set accepted_at=coalesce(accepted_at, ${now()})
        where first_id=${first} and second_id=${second} and requested_by=${other} returning first_id`;
      if (!accepted) throw notFound('That incoming request is no longer available.');
    });
    return c.json({ ok:true });
  });

  async function removeConnection(tx: Tx, first: number, second: number) {
    await tx`delete from friendships where first_id=${first} and second_id=${second}`;
    await tx`delete from friend_room_invites where (sender_id=${first} and recipient_id=${second}) or (sender_id=${second} and recipient_id=${first})`;
  }

  app.delete('/friends/:handle', async c => {
    const { id } = requireUser(c), lookup = handle.parse(c.req.param('handle'));
    await sql.begin(async tx => {
      const { id:other } = await contact(tx, lookup);
      const [first, second] = await pair(tx, id, other);
      await removeConnection(tx, first, second);
    });
    return c.json({ ok:true });
  });

  app.put('/friends/:handle/block', async c => {
    const { id } = requireUser(c), lookup = handle.parse(c.req.param('handle'));
    const { blocked } = z.object({ blocked:z.boolean() }).parse(await c.req.json());
    await sql.begin(async tx => {
      const { id:other } = await contact(tx, lookup);
      const [first, second] = await pair(tx, id, other);
      if (blocked) {
        await tx`insert into friend_blocks(owner_id,target_id) values(${id},${other}) on conflict do nothing`;
        await removeConnection(tx, first, second);
      } else await tx`delete from friend_blocks where owner_id=${id} and target_id=${other}`;
    });
    return c.json({ ok:true });
  });

  app.post('/friends/:handle/invite', async c => {
    const { id } = requireUser(c), lookup = handle.parse(c.req.param('handle'));
    const code = roomCode.parse((await c.req.json()).roomCode);
    await sql.begin(async tx => {
      const { id:other } = await contact(tx, lookup);
      const [first, second] = await pair(tx, id, other);
      const [friend] = await tx`select 1 from friendships where first_id=${first} and second_id=${second} and accepted_at is not null`;
      if (!friend) throw forbidden('Only accepted friends can receive a room invite.');
      await limit(tx, deps, `friend-invite:${id}`, 20, 3600_000);
      const expires = new Date(now().getTime() + 15 * 60_000);
      await tx`insert into friend_room_invites(sender_id,recipient_id,room_code,expires_at) values(${id},${other},${code},${expires})
        on conflict(sender_id,recipient_id) do update set room_code=excluded.room_code, expires_at=excluded.expires_at`;
    });
    return c.json({ ok:true });
  });

  // The signed rooms service asks only for accounts currently in its voice sessions.
  app.post('/internal/voice/friends', async c => {
    const accounts = z.array(mainKey).max(1000).parse((await c.req.json()).accounts);
    const [friends, blocks] = await Promise.all([
      sql<{ first_id:number; second_id:number }[]>`select first_id, second_id from friendships
        where accepted_at is not null and first_id=any(${accounts}::int[]) and second_id=any(${accounts}::int[])`,
      sql<{ owner_id:number; target_id:number }[]>`select owner_id, target_id from friend_blocks
        where owner_id=any(${accounts}::int[]) and target_id=any(${accounts}::int[])`,
    ]);
    return c.json({ friends:friends.map(row=>[row.first_id,row.second_id]), blocks:blocks.map(row=>[row.owner_id,row.target_id]) });
  });
};
