# Studio audience report

14 December 2026 · Local build

## Reading the dashboard

In Studio, open **Audience**. Select a UTC date range, a region or a country. The map and ranked list show city entries, unique visitors or active visitors. Select a country again to clear it. Select a visitor in the table to see their other entries in the same period and geography.

| Business question | Measure |
| --- | --- |
| How many visitors did we reach? | Unique visitors counts signed-in accounts and persistent guest browsers once in the selected scope. All time uses recorded history. |
| Who actually played? | Active visitors counts those identities with at least one visit carrying a valid room activity receipt. Select Today, Last 7 days or Last 30 days for a daily, weekly or monthly view. |
| How many people are online? | Connected now counts live room connections worldwide when the report loads. |
| How many have accounts? | Registered accounts covers the platform including merchants and admins. Signed in counts distinct email accounts at city entry within the selected period. Guest browsers and unidentified entries are separate. |
| What did they do? | Activities rank visits that included each activity. A visitor who plays three games of Ludo in one visit adds one to Ludo. Activities overlap. Shopping interest and counter visits are separate from orders and revenue. |

Visit identity is fixed at entry. A guest who signs up mid-visit generates no second entry. One person using several browsers, clearing storage or later signing in may count more than once. Shared guest browsers can undercount. Country comes from the proxy header at entry. Regions are groups of countries. Travel can put the same visitor in multiple countries, so worldwide totals are deduplicated independently. Map geometry uses [Natural Earth](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries/) country boundaries simplified for the Studio bundle. No external map service receives a visitor record.

## Interpreting activity

A short-lived key connects a homepage open, entry setup, loading and the playable scene in a tab. Direct entrants can skip the homepage. Homepage only, setup only and loading only describe the last reported stage, including attempts still in progress. A load without a completion report can mean abandonment, lost connectivity or a loading failure. Consult client health for failure reports. The page path is dated by its first report, and the visit by the time the city becomes ready. Midnight crossings may put them on different days.

The client skips reporting when Do Not Track or Global Privacy Control is set. Visitors with reporting blocked, scripts disabled or network failures may be missing. Automated browser indicators and recognizable crawler user agents put a journey in the suspected group. Both false positives and false negatives are possible.

The server signs evidence of movement or match participation after three seconds. The API checks its age, signature and visit binding and credits a visit once. A valid receipt proves the server observed qualifying activity. Automated clients may be active too. A customer browsing without moving may remain unconfirmed. Device-side activity samples are directional business metrics. Do not use them as financial evidence, proof of identity or automatic grounds for a ban.

## Storage and operations

Apply migration 022 before rolling out the new API and web client. The commerce and global rooms services must share the existing room signing secret. Check that the trusted ingress overwrites the country header. No new external analytics service is required. Studio uses the existing admin authorization and private responses.

The migration imports historical daily identities into worldwide counts. Those records predate the new bot flags and include no attributable country, exact visit count or activity. Historical room connections by country remain separate under Rooms. The scheduled cleanup prunes detail in batches after 90 UTC days. Daily and lifetime aggregates retain pseudonymous identifiers for deduplication. Visit reports omit raw IP addresses, device IDs, private invite codes, exact coordinates and contact details.

The dashboard limits report concurrency to two per API process. Each SQL statement has a 2.5 second timeout and parallel query workers are disabled for that transaction. A private 30-second cache holds at most 80 responses. Pages use a cursor with 30 rows. Interest counts and lifetime entry totals advance with writes. Distinct counting, journey breakdowns and visitor grouping still depend on the size of the selected data set.

Run `cd commerce && node scripts/bench-audience.ts` for a disposable 100,000-visit database. Timings reflect one local PGlite process. No shared-host throughput or production response-time guarantee follows from that test.

## Verification results

- 179 app and room checks, 75 commerce checks and 9 operations tests passed. The commerce type check and production build passed. Vite still warns about large chunks.
- The 100,000-visit sample gave a 38 ms seven-day query, a 2 ms cached repeat, a 115 ms all-time query, a 4 ms recent log and a 42 ms grouped visitor list over the retained detail. Times include the local API. The sample does not reproduce simultaneous orders or gameplay.
- The dashboard used synthetic API results for 1,349 visits. Selecting Ghana narrowed 921 worldwide visitors to 252, with 168 showing server activity. The visitor history check returned two visits for one guest. The 390-pixel viewport had no horizontal page overflow.
- A separate phone-sized Chrome check traced one shared journey from the homepage to the entry screen, loading, the rendered city and a shopping report at Nkuto Haven. Analytics writes were intercepted locally. Server receipts and API handling were tested separately with temporary services.
- Pulse, spectator recovery and score corrections are covered in [the multiplayer roadmap](MULTIPLAYER-ROADMAP.md). The tested physics preloading change was discarded after six runs per build showed no consistent benefit.
- No production migration was applied. Real traffic, a physical phone and a DualSense still need deployment testing.

## 15 December 2026 · Audience follow-up

The 14 December release delivered the initial audience dashboard. This follow-up is local. Migration 023 adds indexes on historical identity dates and recorded activities. It creates no new identifiers. Deploy the commerce API with the migration before serving the new client. Existing visits have no store-specific actions to backfill.

### Using Studio

- **Overview** shows the map, daily visits and top activities. Select a country on the map or list. The selection carries across tabs along with dates, region and type. Refresh preserves those settings. Results may be cached for 30 seconds.
- **Entry & returns** shows progression from the homepage to active play. Select All visitors to include visitors who left before their identity was known. Each step includes visits reaching a later step even if a report went missing. The denominator is homepage journeys excluding suspected bots. Direct arrivals appear separately. The last stage requires a room receipt linked to the same journey.
- **New and returning** compares each visitor in the selection with their first recorded UTC day worldwide. Returning means their first day predates the selected period. Visited on 2+ days counts distinct visitors seen on multiple days within the selection, including newcomers. Reloading on the same day cannot inflate this measure. These are estimates of accounts and guest browsers. Unidentified visitors are excluded.
- **Shopping** counts visits with each action once. Select a row to open the matching visit log. Nkuto Haven counts opening the collection or a shelf, inspecting an item, adding to the bag and clicking a store link. Waakye Wura tracks the ordering menu, additions to orders and checkout starts. In-game dining stays separate. Test baskets and checkout starts have dedicated rows. A checkout or link click does not establish payment. Check Orders for confirmed purchases handled in TradeCity.
- **Visit log** supports visits, unique visitors and visitors with server activity. The detailed rows, entry paths and returns analysis cover at most the latest 90 UTC days. All-time summaries and store action totals can exceed the retained log. Select a name to inspect that visitor within the current filters.

### Local checks

The disposable 100,000-visit benchmark measured a 33 ms seven-day overview, a 1 ms cached repeat, an 89 ms all-time overview and 42 ms for seven-day entry and return analysis. The 90-day analysis took 143 ms. Results vary with hardware, time of day and traffic. The overview no longer requests visit details or computes return history on initial load.

Chrome with synthetic data at 1280 × 850 and 390 × 844 checked all four tabs, country selection, drill-down, refresh and grouped visitors. A separate phone-width check opened the actual shop screens with stubbed inventory, rendering hooks and payment services. It observed the four Nkuto Haven actions and three Waakye Wura demo actions. No live order or merchant navigation was involved.

The container builds now repair restrictive source permissions and run a read and syntax check as the node user. A local file-mode rehearsal checked both sets of inputs under restrictive permissions while keeping sample uploads and environment files private. Docker Desktop was stopped, so image builds still need verification.
