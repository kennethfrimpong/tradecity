# TradeCity QA and release readiness

14 December 2026 · Local working tree based on `bac7140`

## Release decision

Ready for a staging rehearsal. The changes are local. The public website, live rooms, merchant sites, production data and payment settings were left alone. The main reasons to rehearse before rollout are the new database migration, the room admission protocol, and the container replacement procedure.

**253 automated checks passed** across 172 game, client and room tests, 72 commerce tests and 9 operational recovery tests. No Node tests were skipped. Commerce TypeScript checks, the production web build and Git whitespace checks passed. The browser observations and two load runs are separate from the 253 checks.

## 1. App QA and bug fixes

- Reproduced the room code being covered by the shopping controls at 390 × 844. The store measures the location badges as they resize. The toolbar cleared the code by 10 pixels in the repeat test.
- Two shoppers could arrive almost on top of each other at Nkuto Haven. The room now rotates six entry positions. Adjacent visitors start on opposite sides of the aisle, facing slightly inward. The client checks collisions, rejects blocked spots and leaves people who have started walking alone. Positions can repeat after six arrivals.
- A failed 3D startup could leave a progress bar and a voice connection message covering the error. The loading screen now offers a focused reload button. A forced WebGL initialization failure in Chrome verified the recovery screen. Reload cannot fix a device that lacks WebGL support.
- Tested direct guest arrival, the cart, controller prompts, visibility and returning from a simulated cached page. Both clients showed their partner in the same room with zero horizontal page overflow. These were two windows in one test Chrome profile, so both used the saved guest appearance. The separate socket test used two distinct guest identities.

## 2. Mobile and desktop performance

- Automatic quality can step down twice under sustained load. The light setting caps pixel ratio at 0.8, disables shadows, and reduces nearby lights and crowd range. It steps back up gradually. High and Battery Saver remain explicit choices.
- Racing now increases render resolution again after sustained headroom. It previously only decreased. Hidden pages, interrupted frames and ad transitions reset timing. Also removed a duplicate hint refresh and repeated writes of the same shop visibility state.
- In the last paired local run, the time from character selection to the first revealed store frame was 7.86 seconds at phone size and 10.20 seconds at desktop size. These were sequential visits in development Chrome with the first scene still open. They are observations, not production load times or a comparison between device classes.
- The production build still warns about JavaScript bundles over 500 kB, including the visit, world and people bundles. Further work should measure downloads, asset decoding and shader compilation separately on actual phones before prioritising additional splitting. There is no verified hardware FPS gain yet.

## 3. Multiplayer across 22 activities

The test depth differs by activity. The automated game suite exercises rules, simulations and server sessions. The live two-client browser check focused on shared city visibility and reconnects. A real WebSocket test also joined by room code and compared a Ludo turn on both clients.

| Activities | Coverage from the suite |
| --- | --- |
| Air Hockey, Table Tennis, Foosball | Opposite controls, observer state, duplicate input and departures |
| Darts, Free Throw, Archery | Turn ownership, score calculation, shared results and rematches |
| Pulse, Speedboat Racing | Timing, repeated taps, six seats, gates and race outcomes |
| Go-Kart Racing, Bowling | Shared controls, race progress, lane separation and replay timing |
| Lakeside Golf, 8-Ball Pool | Four-player golf turns, stale shots, pool turns and settling |
| Chess, Oware, Ludo | Clocks, sowing and captures, paired turns, move revisions and NPC seats |
| Checkers, Dominoes, Kite & Calabash, Dots and Boxes | Separate lobbies, hidden hands, legal moves, scoring and extra turns |
| Pilolo, Hedge Maze, City Hunter | Shared objectives, position checks, teammate exits, role visibility and tagging |

Reconnect backoff now resets after welcome. A failed handshake no longer repeatedly restarts at one second. Delays include jitter and cap the base at 15 seconds. Page restoration tries the same room code. A simulation of page hide and restore succeeded with the other client still connected. Recovery is subject to room availability and each game's own seat and resignation rules.

## 4. Defensive review

- Fixed the arena membership check to use the server's actual seated-table state. Blocked overlapping maze, arena and board sessions. Duplicate joins no longer rebroadcast the whole arena. Only accepted commands advance the input sequence.
- Added admission accounting before handing connections to workers, timeouts for unnamed arrivals, basic message shape checks and slow-connection limits. Movement updates yield to reliable game events when a socket is backed up.
- Added strict, size-limited diagnostics. The production event logger accepts selected fields and omits raw provider messages, payment references, order codes, request URLs and stack traces. Tested the production formatter separately.
- This was a focused defensive review of the implementation. It does not certify every action as cheat-proof. Free walking still needs to support legitimate fast travel. Individual competitive activities keep their own movement checks. Network-level flood protection, production proxy settings and a full independent review remain outside this pass.

The defensive review used the [OWASP WebSocket security guidance](https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html) and [logging guidance](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html).

## 5. Monitoring and performance analytics

- Studio's engagement report gains **Player experience** with load time, sampled FPS, percentage of frames over 50 ms and counts of script, asset, rejected promise, context and startup failures.
- Browser reports use a coarse layout class and area, omit credentials and referrer, and respect Global Privacy Control and Do Not Track. Frames sample for 30 seconds followed by a 90-second pause. Short visits may only report load time. Each error category is counted once per page. Client reports are directional signals and should never determine billing or rewards.
- Migration `021_client_health.sql` stores daily totals with a 90-day cleanup job. Admin access, schema validation, aggregation, expiration and privacy controls have automated coverage. The separate rate limiter uses a daily keyed network hash. No live telemetry was enabled.
- Studio's System and Rooms views expose node capacity, queue pressure, outstanding passes, refusals and skipped movement snapshots. The capacity planner warns when extra rooms alone cannot meet the target. A worker that stops reporting for five seconds leaves the ready pool.

## 6. Controllers

Verified the DualSense and Xbox layouts through simulated standard gamepads in Chrome at 390 × 844 and 1440 × 900. Each displayed 16 mappings and supported guide dismissal, directional focus and disconnect. Stick noise is filtered, invalid axis values are clamped and missing controls remain inactive after remapping. Focus loss and device changes clear held inputs.

The shop now has its own guide. A test caught Cross closing the guide and opening the product browser on the same press. The guide now consumes that press through release. The repeat test left the product browser closed, then R1 parked and recalled the cart. Physical Bluetooth pairing, haptics and input latency on hardware are outstanding.

## 7. Delivery, backup and rollback

The [operations guide](ops/README.md) covers verification, manual promotion, backup schedules, health checks and rollback. CI has read-only repository access. Deployment is operator-triggered and builds a reviewed commit from a clean archive.

The new release path checks manifests and current configuration, saves changed files, checks occupancy, backs up PostgreSQL and uploaded media, and checks the replacement services. Static assets publish before HTML. Application rollback preserves database writes. Nine local recovery tests cover real temporary files and mocked service failures. Docker replacement, GitHub-hosted CI, live backup creation, an isolated PostgreSQL restore and off-host storage have not been exercised. Timers are provided but uninstalled. There is no external alert delivery configured.

## 8. Capacity and queueing

The configurable starting policy is 1,000 occupied connections and 200 waiting per node. This is a provisional operational choice. Standard rooms still reserve four of 24 seats for invitations. Waiting players see their position. The integration test verified a full queue, refusal when full, first-in-first-out admission and single-use passes across a two-worker server.

| Local three-worker movement test | 1,000 clients | 96 clients |
| --- | ---: | ---: |
| Rooms | 50 | 1 |
| Measurement after warmup | 12.08 s | 12.04 s |
| Errors or unexpected closes | 0 | 0 |
| Median / p95 / p99 snapshot gap | 101 / 105 / 108 ms | 101 / 105 / 107 ms |
| Snapshot bytes per player per second | 2,768 | 13,293 |
| Highest sampled tick | 4.26 ms | 4.44 ms |
| Highest sampled worker memory sum | 215 MB | 197 MB |

The crowded room sent about 4.8 times the data per player. Keep normal room sizes small and trial large custom rooms separately. Snapshot gaps measure time between received updates, not network round-trip latency. The local benchmark excluded TLS, voice, downloads, gameplay bursts, other services on onerun and long-session churn. It does not establish production capacity.

## Verification and next steps

Run `bash ops/verify.sh` for the app, commerce, type checks, recovery drills and production build. Run `node server/capacity-check.mjs` separately for the isolated movement test. The latter always creates its own loopback server.

1. Rehearse the migration, container switch, restore into an empty database and rollback on an isolated copy of the hosting environment.
2. Run a real phone and desktop session on different networks with physical controllers, voice and reconnects. Prioritise mixed-input games and a complete shopping trip. Browser testing did not place a real order.
3. After approval, release in a quiet window and watch queue pressure, failed loads and slow frames before increasing capacity.
