import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import type {Route} from './app.ts';
import {clientIp,limit,requireAdmin} from './auth.ts';
import {badRequest,forbidden,HttpError,notFound} from './lib/errors.ts';
import {readableCode,sameText} from './lib/secrets.ts';

const regionId=z.string().regex(/^[a-z0-9][a-z0-9-]{0,23}$/);
const roomCode=z.string().regex(/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{14}$/);
const capacity=z.number().int().min(1).max(512);
const regional=z.object({
  id:regionId,label:z.string().trim().min(1).max(40),capacity,
  key:z.string().min(32).max(256),
  socket:z.url().refine(value=>{
    const url=new URL(value);
    return url.protocol==='wss:'&&url.pathname==='/rooms'&&!url.username&&!url.password&&!url.port&&
      !url.search&&!url.hash&&url.hostname.endsWith('.tradecity.app');
  }),
});
const roomSettings=z.object({
  name:z.string().trim().min(2).max(48).regex(/^[^\p{Cc}\p{Cf}]+$/u),
  region:regionId,capacity,voice:z.boolean(),
});

function roomRegions() {
  const localCapacity=Number(process.env.ROOMS_MAX_CUSTOM_CAPACITY??96);
  const local={id:'global',label:'Global',capacity:capacity.parse(localCapacity),socket:null,key:process.env.ROOMS_REGION_KEY??''};
  let extra:z.infer<typeof regional>[];
  try{extra=z.array(regional).max(20).parse(JSON.parse(process.env.ROOMS_REGIONS??'[]'));}
  catch{throw new Error('ROOMS_REGIONS must be a valid regional directory.');}
  const regions=[local,...extra];
  if(new Set(regions.map(region=>region.id)).size!==regions.length||
      new Set(extra.map(region=>region.socket)).size!==extra.length||
      new Set(regions.filter(region=>region.key).map(region=>region.key)).size!==regions.filter(region=>region.key).length){
    throw new Error('Room regions require unique IDs, WebSocket endpoints, and credentials.');
  }
  return new Map(regions.map(region=>[region.id,region]));
}

export const studioRoomRoutes:Route=(app,deps)=>{
  const regions=roomRegions(), {sql,now}=deps;
  const viewRegions=()=>[...regions.values()].filter(region=>region.key.length>=32).map(({id,label,capacity})=>({id,label,capacity}));
  const checkCapacity=(region:string, seats:number)=>{
    const server=regions.get(region);
    if(server&&server.key.length<32)throw new HttpError(503,'room_region_unavailable','The region’s directory connection is unavailable.');
    if(!server||seats>server.capacity)throw badRequest('room_capacity','Choose a configured region and a capacity it supports.');
  };

  app.get('/admin/studio-rooms',async c=>{
    requireAdmin(c);
    const rooms=await sql`select id, name, code, region, capacity, voice, created_at as "createdAt"
      from studio_rooms where ended_at is null order by created_at desc`;
    return c.json({rooms,regions:viewRegions()});
  });
  app.post('/admin/studio-rooms',async c=>{
    const operator=requireAdmin(c), input=roomSettings.parse(await c.req.json());
    checkCapacity(input.region,input.capacity);
    await limit(sql,deps,`studio-room:${operator.id}`,30,3600_000);
    const [room]=await sql`insert into studio_rooms(id,code,name,region,capacity,voice,created_at,created_by)
      values(${randomUUID()},${readableCode(14)},${input.name},${input.region},${input.capacity},${input.voice},${now()},${operator.id})
      returning id,code,name,region,capacity,voice`;
    return c.json(room,201);
  });
  app.patch('/admin/studio-rooms/:id',async c=>{
    requireAdmin(c);
    const id=z.uuid().parse(c.req.param('id'));
    const input=roomSettings.omit({region:true}).parse(await c.req.json());
    const [room]=await sql`select region from studio_rooms where id=${id} and ended_at is null`;
    if(!room)throw notFound('Room not found.');
    checkCapacity(room.region,input.capacity);
    const [updated]=await sql`update studio_rooms set name=${input.name},capacity=${input.capacity},voice=${input.voice}
      where id=${id} and ended_at is null returning id,code,name,region,capacity,voice`;
    if(!updated)throw notFound('Room not found.');
    return c.json(updated);
  });
  app.post('/admin/studio-rooms/:id/end',async c=>{
    requireAdmin(c);
    const id=z.uuid().parse(c.req.param('id'));
    const [room]=await sql`update studio_rooms set ended_at=coalesce(ended_at,${now()}) where id=${id} returning id`;
    if(!room)throw notFound('Room not found.');
    return c.json({ok:true});
  });

  app.get('/room-directory/:code',async c=>{
    const code=roomCode.parse(c.req.param('code'));
    await limit(sql,deps,`room-entry:${clientIp(c)}`,600,60_000);
    const [room]=await sql`select region from studio_rooms where code=${code} and ended_at is null`;
    const region=regions.get(room?.region);
    if(!region||region.key.length<32)throw notFound('This room is unavailable.');
    return c.json({socket:region.socket});
  });
  app.get('/internal/studio-rooms/:region/:code',async c=>{
    const id=regionId.parse(c.req.param('region'));
    const region=regions.get(id);
    const token=c.req.header('authorization')??'';
    if(!region||region.key.length<32||!sameText(token,`Bearer ${region.key}`))throw forbidden();
    const code=roomCode.parse(c.req.param('code'));
    const [room]=await sql<{code:string;name:string;capacity:number;voice:boolean}[]>`
      select code,name,capacity,voice from studio_rooms where code=${code} and region=${id} and ended_at is null`;
    if(!room)throw notFound('This room is unavailable.');
    return c.json({...room,capacity:Math.min(region.capacity,room.capacity),region:id,kind:'custom',
      settings:{hour:14,meetingSpot:'games-terrace'},expiresAt:new Date(now().getTime()+120000)});
  });
};
