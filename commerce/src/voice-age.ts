import { createHmac, randomUUID } from 'node:crypto';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import type { Route } from './app.ts';
import { limit, requireUser } from './auth.ts';
import { badRequest, forbidden, HttpError } from './lib/errors.ts';
import { sameText } from './lib/secrets.ts';

function settings() {
  const { KWS_AUTH_ORIGIN:auth, KWS_API_ORIGIN:api, KWS_CLIENT_ID:id, KWS_CLIENT_SECRET:secret,
    KWS_ADULT_WEBHOOK_SECRET:webhook } = process.env;
  if (!auth || !api || !id || !secret || !webhook) return null;
  try {
    const origins = [auth, api].map(value => new URL(value));
    if (origins.some(url => url.protocol !== 'https:' || url.href !== `${url.origin}/`)) return null;
    return { auth:origins[0].origin, api:origins[1].origin, id, secret, webhook };
  } catch { return null; }
}

export function voiceAgeAvailable(preview: boolean) {
  return !preview && Boolean(settings());
}

const payload = z.object({ reference:z.uuid() });
const adultEvent = z.object({ payload:z.object({ status:z.object({verified:z.literal(true)}), externalPayload:z.string().max(200) }) });

export const voiceAgeRoutes: Route = (app, deps) => {
  const { sql, now } = deps;
  app.post('/voice/age-check', async c => {
    const user = requireUser(c), config = settings();
    if (deps.config.preview || !config) throw new HttpError(503,'age_unavailable','Age verification is unavailable. You can still use Friends only voice.');
    if (!user.email) throw badRequest('email_required','Age verification needs a verified email address.');
    const { country } = z.object({country:z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/)}).parse(await c.req.json());
    const [verified] = await sql`select 1 from voice_age_checks where user_id=${user.id}`;
    if (verified) return c.json({ verified:true });
    const reference=randomUUID(), at=now();
    await sql.begin(async tx => {
      await tx`select id from users where id=${user.id} for update`;
      await limit(tx,deps,`voice-age:${user.id}`,3,24*3600_000);
      await tx`delete from voice_age_attempts where user_id=${user.id} and expires_at<=${at}`;
      await tx`insert into voice_age_attempts(reference,user_id,expires_at) values(${reference},${user.id},${new Date(at.getTime()+48*3600_000)})`;
    });
    try {
      const auth = await fetch(`${config.auth}/auth/realms/kws/protocol/openid-connect/token`, {
        method:'POST', redirect:'error', signal:AbortSignal.timeout(5000),
        headers:{ authorization:`Basic ${Buffer.from(`${config.id}:${config.secret}`).toString('base64')}` },
        body:new URLSearchParams({grant_type:'client_credentials',scope:'verification'}),
      });
      if (!auth.ok) throw Error('KWS authentication failed');
      const { access_token } = z.object({access_token:z.string().min(1)}).parse(await auth.json());
      const email = await fetch(`${config.api}/v1/verifications/send-email`, {
        method:'POST', redirect:'error', signal:AbortSignal.timeout(5000),
        headers:{authorization:`Bearer ${access_token}`,'content-type':'application/json'},
        body:JSON.stringify({email:user.email,location:country,language:'en',userContext:'adult',externalPayload:JSON.stringify({reference})}),
      });
      if (!email.ok) throw Error('KWS request failed');
    } catch {
      throw new HttpError(502,'age_delivery_failed','Could not send the age-check email. Try again later.');
    }
    return c.json({ sent:true });
  });

  app.post('/webhooks/kws/adult', bodyLimit({maxSize:8192}), async c => {
    const config=settings();
    if (deps.config.preview || !config) throw forbidden();
    const signature = c.req.header('x-kws-signature') ?? '';
    const parts = signature.split(',').map(part=>part.trim());
    const timestamp = parts.find(part=>part.startsWith('t='))?.slice(2) ?? '';
    const digest = parts.find(part=>part.startsWith('v1='))?.slice(3) ?? '';
    const raw = await c.req.text();
    const expected = createHmac('sha256',config.webhook).update(`${timestamp}.${raw}`).digest('hex');
    if (!/^\d{1,16}$/.test(timestamp) || !/^[a-f0-9]{64}$/.test(digest) || !sameText(digest,expected)) throw forbidden();
    let event, reference;
    try {
      event = adultEvent.parse(JSON.parse(raw));
      ({ reference } = payload.parse(JSON.parse(event.payload.externalPayload)));
    } catch { throw badRequest('invalid_age_result','Invalid verification result.'); }
    const at=now();
    await sql.begin(async tx => {
      const [attempt] = await tx<{user_id:number}[]>`delete from voice_age_attempts where reference=${reference} and expires_at>${at} returning user_id`;
      if (!attempt) return;
      await tx`insert into voice_age_checks(user_id,provider,reference,verified_at) values(${attempt.user_id},'epic-kws',${reference},${at}) on conflict(user_id) do nothing`;
    });
    return c.json({ ok:true });
  });
};
