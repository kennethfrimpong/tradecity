# Xsolla sandbox

TradeCity uses its own sign-in and Xsolla Pay Station. Two catalog entries are configured in the TradeCity project. Private City Pass costs $3.99 USD and Clubhouse renews monthly at $9.99 USD.

## Run locally

Keep the project credentials in `.env.xsolla-sandbox` in this directory. Use the `XSOLLA_*` variables listed in `.env.example`. Both the commerce service and the rooms service need the same `BOUTIQUE_ROOM_KEY`. Set `ROOMS_FEATURES_URL=http://127.0.0.1:8787/api/features` for the rooms service.

From this directory, start commerce with `node --env-file-if-exists=.env --env-file=.env.xsolla-sandbox src/server.ts`. Run the rooms server and Vite as usual. Open **Host a private city** in the lobby, sign in by email, and use Xsolla test cards. Sandbox tokens and callbacks are accepted by the sandbox service.

## Connect the callback

Deploy a sandbox commerce service with outbound access to Xsolla. Set `PUBLIC_ORIGIN` to the sandbox game origin. The existing isolated friends preview network has no outbound Internet access.

Once the sandbox origin serves HTTPS, set the Xsolla project's **Settings → Webhooks** URL to `https://<sandbox-origin>/api/webhooks/xsolla`. Preserve the `Authorization` header and the original request body at the reverse proxy. Keep `/api/internal/cities/*` on the private network used by the rooms server.

Verify a test purchase and refund for each product with Xsolla. The return URL opens the housing panel and shows payment status from TradeCity's database. Only a verified webhook can grant access.

## Deploy on `onerun`

The sandbox Compose project lives at `/opt/tradecity-xsolla-sandbox`. The game at `tradecity.app` runs on the existing game stack. Cloudflare and Coolify's Traefik route `sandbox.tradecity.app` to the separate sandbox stack. Site access requires HTTP Basic authentication. The exact path `/api/webhooks/xsolla` is public so Xsolla can deliver signed events.

```sh
ssh onerun
cd /opt/tradecity-xsolla-sandbox
docker compose ps
```

For an update, sync the release source into `release/`. Keep `config/` and the Postgres volume in place. Build the frontend and the API and rooms images, then update the image tags in `compose.yml` to the new release. Start the updated services and wait for the health checks.

```sh
docker compose up -d --wait --wait-timeout 90
curl -fsS http://127.0.0.1:18887/api/health
```

Confirm the sandbox site still prompts for authentication and the webhook rejects unsigned requests. Use a Xsolla test purchase and refund to verify that TradeCity grants and revokes room access.

## Enable live payments

Complete the [Xsolla licensing agreement and tax interview](https://developers.xsolla.com/virtual-goods/own-ui/server-side-token-generation/launch/) and confirm the two catalog items are enabled at their advertised prices. Configure verified sign-in on the public commerce service. Its API key, signing secret, catalog IDs, and database belong in the production service environment. Set `PUBLIC_ORIGIN=https://tradecity.app` and leave `XSOLLA_SANDBOX=off` there. Configure the live Xsolla project's callback at `https://tradecity.app/api/webhooks/xsolla` and route the room server's private requests to the same commerce service.

Set `XSOLLA_LIVE=on` on that production commerce service and restart it when the account and routing are ready. Confirm `/api/cities/status` reports `enabled: true` and `sandbox: false`, and that checkout redirects to `https://secure.xsolla.com/`.
