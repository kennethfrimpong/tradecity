import { verifyWithJwks } from 'hono/jwt';
import type { Config } from './config.ts';

type Keys = NonNullable<Parameters<typeof verifyWithJwks>[1]['keys']>;

export function adminAccessVerifier({ issuer, audience }: NonNullable<Config['adminAccess']>) {
  let cached: { keys: Keys; expires: number } | undefined;
  let loading: Promise<Keys> | undefined;

  function publicKeys() {
    if (cached && cached.expires > Date.now()) return Promise.resolve(cached.keys);
    loading ??= fetch(`${issuer}/cdn-cgi/access/certs`, {
      redirect: 'error',
      signal: AbortSignal.timeout(3000),
    }).then(async response => {
      if (!response.ok) throw new Error('Access keys are unavailable');
      const { keys } = await response.json() as { keys?: Keys };
      if (!Array.isArray(keys) || !keys.length) throw new Error('Access did not return any signing keys');
      cached = { keys, expires: Date.now() + 300_000 };
      return keys;
    }).finally(() => { loading = undefined; });
    return loading;
  }

  return async (token: string | undefined) => {
    if (!token || token.length > 8192 || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return null;
    try {
      const claims = await verifyWithJwks(token, {
        keys: await publicKeys(),
        verification: { iss: issuer, aud: audience },
        allowedAlgorithms: ['RS256'],
      });
      if (claims.type !== 'app' || typeof claims.exp !== 'number' || typeof claims.email !== 'string') return null;
      return claims.email.trim().toLowerCase();
    } catch {
      return null;
    }
  };
}
