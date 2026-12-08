# Private City and Clubhouse: technical plan for Codex

Written 2026-12-08. Product decisions are final (the owner made them); the technical choices below are recommendations. Where this plan says "verify", read the code or the vendor docs first. Nothing here has been built.

## 1. Product (final)

| Tier | Price | What it is |
|---|---|---|
| Free | $0 | Play now, join a friend, visit shops, and join private rooms as an invited guest. |
| Private City | $3.99 per event | An invite-only copy of the whole city for up to 24 people, including the host. The host picks time of day, music and meeting spot. The link works for 24 hours from the moment the host opens it, even when the city is empty. |
| Clubhouse | $9.99 per month | The same 24 seats, plus a reusable link, a saved setup, recurring events, and co-hosts who can open the room. |
| Creators & businesses | Talk to us | Custom packages (branded venues, sponsored events, reporting). Invoiced outside Polar. A "Talk to us" form only, no checkout. |

Not in scope: paid coins, décor or party kits and any placement editor, family tier, founder pack, 3-pack, annual price, member discounts, Spotify or Apple Music connections, a Pro tier, ad or sponsorship billing.

Rules:
- All in-game purchases are in USD, the same in every country, through Polar. Paystack is only for Ghana vendors selling shop or restaurant orders to customers. Real shop orders never use these products.
- Guests never need an account or to pay. Hosts sign in (email code sign-in already exists in `commerce/src/auth.ts`).
- Hosts confirm they are 18 or older when buying.
- A "city" is a private instance of the whole map. The existing pavilions (`garden-reception`, `palm-after-dark`) become optional meeting spots, not the product.

## 2. What already exists (verified by reading code on 2026-12-08)

- `commerce/` (TypeScript, Node 24, Hono, Postgres through `postgres`, migrations `001`–`007` in `commerce/migrations`). `auth.ts` has `requireUser` and `limit`. `boutique.ts` sells 17 items through Paystack in cedis, gated by `TRADECITY_PREVIEW`. `POST /boutique/host` returns a short-lived HMAC token (`grant()` signed with `BOUTIQUE_ROOM_KEY`).
- `server/rooms.mjs`: a cluster master plus workers. The WebSocket upgrade handler (about lines 215–250) accepts `?invite=`, `?code=` and `?host=`. `hostedRooms` maps `owner:theme` to a worker, `hostClaims` stops token replay, `newRoom(host)` creates a room, and `removeEmptyRoom` deletes a hosted room when the last player leaves. `CAPACITY` defaults to 24, `INVITE_SEATS` to 4 (applies to public rooms only). The `welcome` message carries `theme`. Removing a player exists only through the ops API (about line 467).
- `src/online-street.js` reads `roomInvite`, `host` and `roomCode` from the URL fragment and builds the WebSocket URL. It calls `onTheme(message.theme)` on `welcome`.
- `src/visit.js`: `setRoomTheme(theme)` places a pavilion and forces the clock for `palm-after-dark` (about line 1919). `?hour=` pins the clock. In dev, `globalThis.__TC_DEBUG__` exposes the scene.
- `src/boutique-models.js` `hostedPavilion()` places small pavilions at fixed positions: Garden Reception at (37.4, 77.2) and Palm Court at (34.6, 57.9). Palm Court sits in a narrow alley, is dark, and needs a better spot.
- Hide-and-seek, maze and park events run per room inside the workers. Untested inside a hosted room.
- Ambient shoppers are simulated per client (not shared).

## 3. Architecture

A **reservation record in commerce** is the source of truth for a city (owner, code, config, expiry). The rooms server keeps the live room, creates it on demand when someone joins with a valid code, and may close it when empty. Rejoining before expiry recreates it from the record. Nothing about a city lives only in rooms-server memory.

```
Host ── Polar checkout ──► Polar ──webhook──► commerce (passes, subscriptions)
Host ── POST /cities ─────► commerce (consumes pass or checks Clubhouse) ──► city record + code
Guest ── link with code ──► rooms master ── GET /internal/cities/:code ──► commerce
                            └─ routes to the worker holding the city room, or creates it
```

### 3.1 Data (migration `008_private_cities.sql`)

- `polar_events(id text primary key, type text, received_at, payload jsonb)`: webhook idempotency; ignore an `id` already seen.
- `city_passes(id, user_id, polar_order_id unique, status ('unused'|'opened'|'refunded'), created_at, opened_at)`.
- `subscriptions(user_id, polar_subscription_id unique, plan 'clubhouse', status, current_period_end, cancel_at_period_end)`.
- `private_cities(id, kind ('event'|'club'), owner_user_id, code unique, config jsonb, capacity default 24, status ('open'|'ended'|'expired'), opens_at, expires_at null for club, pass_id null for club, created_at, updated_at)`.
- `city_cohosts(city_id, user_id, primary key (city_id, user_id))`.
- `city_events(id, city_id, title, starts_at, recurrence ('none'|'weekly'), created_by)`: Clubhouse recurring events, minimal.
- `business_enquiries(id, name, email, organisation, message, created_at)`.

`config` (validated with zod): `{ hour: 8|14|18|21.5 as presets (also allow a number 0–24), musicTrack: id from the music list, meetingSpot: 'mall-crossing'|'games-terrace'|'maze-gate'|'garden-pavilion'|'palm-court', streetLife: 'busy'|'quiet' }`. Keep presets in one shared module imported by both client and server so they cannot drift.

Rules: one open Private City per pass; a pass is consumed when opened and `expires_at = opened_at + 24h`. One Clubhouse per user in v1; it is `open` while the subscription is `active` (or canceled but before `current_period_end`).

### 3.2 Commerce API (new `commerce/src/cities.ts`, `polar.ts`)

- `GET /cities/me`: my unused passes, Clubhouse status, open cities (with join URLs).
- `POST /polar/checkout {product: 'private-city'|'clubhouse', adult: true}`: requires user; creates a Polar checkout (verify in docs: `POST /v1/checkouts/` with `products`, `success_url`, `external_customer_id` set to the user id, `customer_email`, `metadata`); returns `{url}`. Rate-limited.
- `POST /webhooks/polar`: verify the signature from the raw body (Polar uses Standard Webhooks headers; verify in docs), store in `polar_events`, then handle `order.paid` (create `city_passes` row if the product is Private City), `order.refunded` (mark the pass `refunded`; if it was already opened, end that city), `subscription.active/updated/canceled/revoked` (upsert `subscriptions`). Confirm exact event names against Polar's docs. Return 200 only after the database write; 5xx makes Polar retry.
- `POST /cities {config}`: requires an unused pass (consumed in the same transaction, row-locked as `boutique.ts` does with `for update`) or an active Clubhouse. Creates the record with a random code (10 chars, unambiguous alphabet, reuse `roomCodeAlphabet` ideas from rooms.mjs). Returns `{ id, code, joinUrl, hostToken }`.
- `PUT /cities/:id/config`: host or co-host. Validates config. Pushes the change to the rooms server (see 3.3).
- `POST /cities/:id/end`: host only. Sets `ended`, tells the rooms server.
- `POST /cities/:id/token`: host or co-host; returns a fresh short-lived token for joining as host/co-host.
- `POST /cities/:id/cohosts {email}` and `DELETE …/:userId` (Clubhouse only).
- `POST/GET/DELETE /cities/:id/events` (Clubhouse only): title, start time, weekly or none. Show the next event on the join page with an `.ics` download. No notifications in v1.
- `GET /internal/cities/:code`: for the rooms server only, authenticated with a shared service key (env `ROOMS_SERVICE_KEY`, not the browser). Returns `{ status, expiresAt, config, ownerId, cohostIds }`.
- `POST /enquiries`: the "Talk to us" form, rate-limited, stored in `business_enquiries`, optional email through `notify.ts`.
- Preview mode: add a Polar stand-in like the existing Paystack stand-in (`PAYSTACK_BASE_URL` check in `config.ts`) so the preview and tests never call the real Polar. Config: `POLAR_ACCESS_TOKEN`, `POLAR_WEBHOOK_SECRET`, `POLAR_PRODUCT_PRIVATE_CITY`, `POLAR_PRODUCT_CLUBHOUSE`, `POLAR_SERVER` (`sandbox|production`).

### 3.3 Rooms server (`server/rooms.mjs`)

- New join parameter `?city=<code>`, handled like `?code=` but backed by the commerce lookup (cache a successful lookup for about 30 seconds). Reject expired, ended or unknown codes with a clear close code (add `4005` expired, `4006` ended) that the client turns into a friendly screen.
- The master keeps `cityRooms: code → worker`. A worker creates `newRoom({ kind:'city', code, config })` on demand. City rooms hold `CAPACITY` (24) with no reserved invite seats. Guests need no ticket.
- Hosts and co-hosts join with a signed token, reusing the `grant()` / `checkBoutique(token, kind)` pattern with a new kind `city-host` (claims: cityId, code, userId, role, expires about 120 s, single-use `claim`). Roles are kept per player in the worker.
- Expiry: a master timer (next to the `hostClaims` cleanup around line 307) ends event cities at `expires_at`. The worker tells everyone "This event has ended", closes sockets with `4006`, and deletes the room.
- `welcome` adds `city: { code, role, config, expiresAt }`.
- Config changes arrive on the existing internal channel (ops port or a master message); workers broadcast `city-config` to the room.
- Host controls, validated by role on the server (never trust the client): `city-mute {id}`, `city-remove {id}`, `city-lock {on}`, `city-end`, `city-announce {text}` (sanitize with the same `clean`-style rule, length cap, rate limit). A removed player is blocked from rejoining until the city ends. A locked city refuses new joins. Before building mute, read how voice is routed (`canUseVoice`, `voiceAccount`, `FEATURES_URL`, `server/VOICE-PILOT.md`) and choose the mechanism.
- Keep the legacy `?host=` pavilion path working until the boutique migration (phase 7), then remove it.

### 3.4 Client

- `src/online-street.js`: read `cityCode` from the fragment (same pattern as `roomCode`), add `?city=` to the socket URL, handle `welcome.city`, `city-config`, `city-ended`, close codes 4005/4006.
- `src/visit.js`: replace the `roomTheme==='palm-after-dark'` special case with `applyCityConfig(config)`: pin the hour with `world.setHour` (the `?hour=` code path already shows how), choose the music track, move the player to the meeting spot on first join, and set street life (verify how ambient shoppers are created before promising "quiet"). Keep pavilions as optional decoration at the chosen spot.
- Music: look at `src/music.js` and `credits.txt`; add a stable id to each shared track and a way to switch the track. Everyone in a city hears the same track. A host may also paste a playlist link (Spotify Jam or similar) that is shown to guests as an "Open the playlist" button; nothing is connected or streamed from those services.
- Host UI: a "Host a Private City" panel (time of day, music, meeting spot, street life), a checkout step, a share panel (copy link), host controls (player list with mute and remove, lock, announce, end), and an ended screen. Follow the owner's clear-screen rule: minimal HUD, panels step aside for each other, check at phone size.
- Home page (`src/home-prototypes.js`): add a secondary action "Host a private city" next to "Join a friend", and a small pricing dialog with the four tiers. "Talk to us" opens the enquiry form. Free guests arriving by link skip all of this and land in the city.
- Fix Palm Court: move the pavilion out of the alley and make night lighting read as an evening event.

## 4. Phases and acceptance

0. **Preconditions (owner, not code).** Create the Polar sandbox and products. Ask Polar in writing whether a social game with players of all ages, private community rooms and Ghana-based payouts is allowed (their acceptable-use policy lists advertising and marketplaces as prohibited, and minors and community access were not confirmed). Do not enable production checkout until answered.
1. **Commerce.** Migration, Polar checkout, webhook, passes, subscriptions, cities API, internal lookup, stand-in, tests. *Accept:* a stand-in purchase creates a pass; replaying the same webhook changes nothing; opening a city consumes the pass exactly once under concurrent requests; refunds mark the pass or end the city.
2. **Rooms server.** City rooms by code, on-demand creation, expiry, welcome config, tests in the style of `server/*.test.mjs`. Extend `server/loadtest.mjs`: 24 clients in one city room, including a voice scenario, on onerun's resources (rooms get about 3.5 cores and 3 workers). *Accept:* a city survives everyone leaving and rejoining within 24 hours; expiry ends it within a few seconds; the 24-player test meets the existing server budget, and the results are recorded.
3. **Client join and config.** Guest join by link with no account; time of day, music and meeting spot applied; ended and expired screens. *Accept:* two browsers see the same time of day and track; the guest never signs in.
4. **Host UI and controls.** Setup, share, mute, remove, lock, announce, end, co-hosts. *Accept:* every control is rejected when sent by a non-host; removed players cannot rejoin.
5. **Clubhouse.** Subscription entitlement, reusable code, saved setup, co-hosts, recurring events, cancel at period end keeps access until `current_period_end`.
6. **Surfaces.** Home page action, pricing dialog, Talk to us form, admin view of enquiries in `admin.html`.
7. **Cleanup (separate task).** Move the boutique's cedi/Paystack cosmetics to Polar USD, retire the pavilion rental in the boutique, remove the legacy `?host=` path.

## 5. Working rules for this repo

- The folder is shared with other sessions: commit with a pathspec (`git commit -- paths`); never `git add -A`.
- Read a file fully before rewriting it; never truncate a shared file.
- The dev Mac has very little free disk. Build the site on onerun (a throwaway Node container) as was done for the last deploy; do not run large builds locally.
- Keep real shop orders and these purchases separate (different tables, different payment provider).
- Do not hard-code secrets; use env vars and the existing `lib/secrets.ts` patterns.

## 6. Open questions for the owner

- Refund policy: suggested rule is refund only if the pass is unopened; an opened pass is final. Decide before launch.
- What happens to a Clubhouse when a subscription lapses: suggested 7-day grace, then the code stops working but the saved setup is kept for 90 days.
- Names: "Private City" and "Clubhouse" are used here; the owner has not confirmed them.
