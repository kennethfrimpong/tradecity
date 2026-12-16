# TradeCity on Android, iPhone and iPad

Product and engineering proposal · 16 December 2026 · Frimpong Studios

## Decision

Build **TradeCity Ludo** first on Android and iOS. Prove that a friend in the browser city and a friend on each mobile platform can start, finish and resume the same game. Ship **TradeCity Bowling** second to prove the 3D experience. Use **TradeCity** as the full city, shopping and social app. Keep Sports and Racing as discovery categories in the city. Give each sport its own release decision.

Someone opening Ludo from an invitation should see the table, their friends and the open seat. Someone opening TradeCity can walk up to that same table. Both see the same moves. A person with only Ludo installed can play indefinitely without installing the city.

## Names players will see

- **Store title** uses “TradeCity + game” for familiar games. Put the game first in the icon artwork and use the short game name under the icon. Keep the same title on both platforms. Use a small consistent four-tile Market Square mark and a distinct silhouette for each game. The die, bowling pin and Oware seeds should be identifiable without text.
- **Original titles** can use “Title by TradeCity”. Keep City Hunter as a working title pending a name and trademark check in launch markets. The publisher identity should be consistent with Frimpong Studios and the enrolled developer accounts.
- **Search** gets the local game name in the subtitle or short description. Examples include “Oware · Play Mancala online”, “Checkers with friends” and “Dame” in markets that use it. Keep one listing per product per platform with localized text and screenshots. Check name availability, local meanings and icon similarity before reserving IDs. Both stores allow up to 30 characters for an app name. [Apple](https://developer.apple.com/help/app-store-connect/reference/app-information/app-and-compliance-information) · [Google Play](https://support.google.com/googleplay/android-developer/answer/9859152)
- **Identifiers** use stable IDs such as `app.tradecity.ludo` on both platforms, subject to availability. Keep display names independent of IDs. Use distinct development and production IDs. Keep one application per platform for every supported screen size.

## Portfolio and release order

These are proposals. Each release needs its own reason to come back. The last column suggests what to test for revenue. Keep matchmaking, invitations and fair rules free.

### First releases

| Priority and store title | First session and reason to return | First paid experiment |
| --- | --- | --- |
| 1 · TradeCity Ludo | Play a quick match, join friends, pass the phone or practise offline. Return for family rematches, daily positions and personal stats. | Personalized photo boards and dice finishes |
| 2 · TradeCity Bowling | Play a frame with a swipe, challenge a friend to ten frames, practise a spare. Rotate skill challenges and track best series. | Ball finishes, signature celebrations and branded lanes |
| 3 · TradeCity | Visit a shop, explore the city, join a friend, host a gathering. Return for new merchants, events and friends. | Hosting, pets, transport and merchant partnerships |
| 4 · TradeCity Oware | Choose a pit, watch the sowing, review a capture. Return for puzzles, stronger rivals and turn-based challenges. | Carved boards, seed sets and themed rooms |
| 5 · TradeCity 8-Ball Pool | Practise a shot or join a rack. Return for table leagues and trick-shot puzzles. | Cue designs and cloth styles with identical physics |
| 6 · TradeCity Golf | Start at the tee, play a short round, save a scorecard. Return for rotating pin positions, friend groups and course challenges. | Club finishes, apparel and hosted outings |
| 7 · City Hunter by TradeCity | Enter a hunt directly, alternate sides with a party and learn each creature. Return for changing city events and team challenges. | Creature appearances and victory sequences without gameplay advantages |

### Separate games to validate next

Each row is an independent Android and iOS candidate. First test the proposed hook in the city and record repeat play. Sequence these by measured demand and device performance.

| Working title | Experience that would earn a release | Paid experiment |
| --- | --- | --- |
| TradeCity Kart Racing | Time trials, ghosts, online grids and track mastery | Liveries and helmets |
| TradeCity Speedboats | Open-water exploration, races, changing conditions and survival runs | Hull designs and wake colours |
| TradeCity Table Tennis | Return drills, singles seasons and live rallies with responsive network play | Paddle finishes and venues |
| TradeCity Darts | Multiple scoring formats, checkout practice and pub leagues | Flight artwork and themed boards |
| TradeCity Air Hockey | Local two-player tablet play, online duels and daily trick banks | Striker designs and arenas |
| TradeCity Foosball | One-handed assists, doubles and club fixtures | Team kits and table finishes |
| TradeCity Archery | Scored rounds, target challenges and friend competitions | Venue themes and scorecard styles |
| TradeCity Free Throw | Timed streaks, moving baskets and daily court challenges | Courts, jerseys and ball designs |
| TradeCity Chess | Play by invitation, solve positions and review games | Board art and optional analysis features |
| TradeCity Checkers | Regional rules selected before matching, puzzles and leagues | Piece sets and boards |
| TradeCity Dominoes | Social tables, partner play and multiple rule sets | Tile designs and hosted clubs |

### Keep in the city until the concept grows

| Working title | Test before investing in a store release |
| --- | --- |
| TradeCity Dots and Boxes | Daily boards, asynchronous duels and local pass-and-play |
| TradeCity Hedge Maze | Fresh weekly mazes, ghost runs and cooperative exploration |
| TradeCity Pilolo | Group scavenger hunts with hosts, varied search areas and recurring events |
| Pulse by TradeCity | A rights-cleared music catalogue, timing calibration and a sustained challenge schedule |

This covers the [21 current games](src/game-directory.js) plus the city. Keep a single public match pool per compatible region, ruleset and skill range. Separate apps should increase the available players at a table. A separate queue per store listing would make quiet hours worse. Review each release for meaningful independent functionality under [Apple sections 4.2 and 4.3](https://developer.apple.com/app-store/review/guidelines/) and [Google Play’s repetitive content policy](https://support.google.com/googleplay/android-developer/answer/9899034?hl=en).

## How Ludo should work

1. **Start.** An invite previews the host, players, rules, time setting and open seat. A normal launch offers Resume when eligible, Play now, Invite friends and Practice. Keep guest play available. Offer name reservation after a good match or when saving a friend.
2. **Play.** Keep the board square, all four rails visible and controls in a stable region. A single move plays automatically. Show numbered possibilities after a roll. A shared square opens full-size numbered choices with Back. Preserve the selected square when the window changes shape. Explain reverse and side captures in context. Use visual, spoken and optional vibration cues for captures and finishing.
3. **End.** Show results, highlights, Rematch and Invite. After a group rematch, occasionally offer private hosting to the organizer. Suppress after dismissal, during play and for existing hosts. Use board sponsorship only when visible and log placement, campaign and app once per qualifying exposure.
4. **Leave and return.** Save the game reference, seat, last confirmed revision and unsubmitted UI selection. Rejoin from the server snapshot. Never re-roll on resume. After the grace period offer a free seat or spectating with a clear explanation. Keep offline practice and local play separate from ranked records.

## Adaptive layouts

Measure usable window bounds after safe areas, bars, keyboards and any separating hinges. Recalculate during a session. Use Android width classes as planning bands, with independent height checks. Use point dimensions, safe areas and the actual scene on iOS and iPadOS. Keep native units and CSS coordinates distinct and test the bridge at multiple display densities. [Android window sizes](https://developer.android.com/develop/ui/compose/layouts/adaptive/use-window-size-classes) · [Fold postures](https://developer.android.com/develop/ui/compose/layouts/adaptive/foldables/learn-about-foldables) · [Apple layout](https://developer.apple.com/design/human-interface-guidelines/layout)

| Available space or posture | Board and precision games | Live 3D, sports and city |
| --- | --- | --- |
| Compact portrait under 600 dp | Players above, board edge to edge, action row below. Move history in a sheet. Oware can use a closer board camera with legible seed counts. | Keep the target above the thumb zone. One principal action with secondary tools in a drawer. Portrait bowling gets a long swipe lane. |
| Short landscape under 480 dp high | Board sized by height. Put player status and moves beside it. Show the table camera only with spare space. | Split thumb zones left and right. Inset steering and capture from gesture edges. Keep the horizon, landing preview or pin visible. |
| Medium width 600–839 dp | Use a side panel only if the board remains legible. Otherwise stack it. | Centre the play area. Keep HUD controls near hands. Offer left-handed placement. |
| Expanded width 840–1199 dp | Board plus seating, turn history, invites or scorecard. Local two-player seating can face across the table. | Optional scorecard, shop catalogue or map beside the scene. Preserve aiming scale. |
| Large 1200–1599 and extra large 1600+ dp | Cap board and reading width. Use extra space for table activity and spectators. | Cap render resolution independently from UI size. Keep primary controls within thumb reach and support mouse, keyboard and controller. |
| Book fold with vertical separator | Board wholly in one pane. Players, moves and controls in the other. Swap panes for handedness. | Keep the active camera and all aiming in one pane. Secondary pane for controls, crew and score. |
| Flip or tabletop with horizontal separator | Upper pane for board, lower for decisions, score and turn log. | Upper scene, lower swipe area or driving controls. Preserve touch distance in physical units. |
| Folded, tiny cover display or very narrow split view | Use compact play when feasible. For restricted or unusable screens offer turn status and Resume on supported surfaces. | Offer a safe resume prompt where supported. Never require a precision gesture on a tiny cover display. |

Use the largest uninterrupted pane for critical action. A continuous flat display can use its full area. A visible crease must never hide a destination, button or reticle. If posture data is missing, fall back to one pane with an optional manual split. Never require folding, rotation or an external controller to complete a match on a supported main screen.

**Input baseline.** Design for at least 48 dp on Android and 44 pt on Apple for primary controls. On dense boards, provide equivalent full-size choices and screen-reader labels. Preserve a visible focus ring, predictable D-pad order and remapping for DualSense and Xbox layouts. Offer a tap alternative to swipes, text scaling, captions, reduced motion, optional haptics and non-colour cues. Test right-to-left text without reversing the game’s coordinate system. [Android accessibility](https://developer.android.com/guide/topics/ui/accessibility/apps) · [Apple accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)

## Shared implementation

1. **One repository, separate app builds.** Start with a small bundled Ludo client behind a native Android and iOS host. Evaluate Capacitor with Kotlin and Swift adapters for window posture, safe areas, app lifecycle, haptics, audio focus, controller changes, invitations, notifications and purchases. Ship assets with each app. Load only the selected game. Compare a native rendering prototype if frame pacing falls short on the 3D pilot. Choose after measurements.
2. **Separate game logic from city presentation.** Reuse [rules](src/terrace-rules.js), [destination grouping](src/ludo-destinations.js) and [table service](server/terrace-games.mjs). Extract the Ludo board and roll tray from [the terrace dialog](src/terrace-ui.js). Inject seat identity, moves, sound, sponsor data and navigation. Avoid loading the mall, NPCs, unrelated games or the full voice library on Ludo startup. Add independent product entry points, asset budgets, signing and CI builds.
3. **Join across apps.** Add server-issued join tickets scoped to account or guest, game, room, seat and expiry. Validate capacity, blocks and privacy. Map a remote player to the existing table seat and avatar spectators see. Remain consistent with [chair occupancy](server/table-chairs.mjs), [audience rules](server/table-audience.mjs) and [room reconnects](server/rooms.mjs). A player outside the city must not need to fake walking to a table. Keep voice friends-only and table-scoped. A second device gets an explicit transfer or watch option.
4. **Keep one identity.** One account, friend list, moderation status, avatar and purchase ledger. Store per-app session credentials in platform secure storage. Guests remain local until linked. Offer a confirmed account handoff between apps. Never merge unrelated guests by device fingerprint. Count signed-in people once across apps and report anonymous installations separately.
5. **Routing.** Use distinct HTTPS paths such as `https://tradecity.app/play/ludo/<invite>` for game links and `/city/...` for exploration. Associate each game path with its own app. Provide browser play and a city fallback. Test both apps installed, only one installed, no app installed, cold launches, stale invites and private rooms. Keep credentials out of invite URLs.
6. **Continuity.** Keep the match connection independent of view layout. Give each command an ID and expected revision. On fold, rotation, app suspension or reconnect, reconcile pending commands with the server before presenting actions. Cancel incomplete gestures without firing them. Restore UI selection only when legal. For live racing, test a brief steering assist or safe takeover during interruption. The server owns time and results.
7. **3D quality.** Share venue meshes and animation systems. Stream the venue and nearby scene first, build shaders ahead of play and profile frame time, memory, thermal throttling and touch latency. Use adjustable resolution, shadow and crowd quality. Keep rules, collisions and competitive timing independent of frame rate. Reuse [live arena sessions](server/arena-matches.mjs) where appropriate and verify each game’s authority and reconnect support separately.

## How each app earns

- **First sale.** Test a US$2.99 personalized Ludo board. Let players preview it before paying. Make private photo boards opt-in for guests at that table, provide a default fallback, strip metadata and define deletion and reporting before allowing uploads. Start with curated boards if moderation is unavailable.
- **Repeat revenue.** Test a shared hosting membership only when it gives subscribers recurring value across supported apps. Include recurring private sessions, saved preferences and rotating cosmetics. Joining a friend stays free. Pilot the earlier US$9.99 monthly and US$79.99 annual hypotheses against a lower local tier. Show actual localized store prices and renewal terms. Grant the same benefit only once.
- **Commercial placements.** Offer sponsored boards, lanes and race weekends through the business team. Keep placement pricing on request. Track visible exposure and voluntary opens separately. No interruption during a turn. Suppress third-party interstitials for purchasers. Validate the native ad approach independently of web ads.
- **Checkout.** Default to Apple in-app purchase and Google Play Billing for digital goods, hosting and membership. Verify transactions server-side. Reconcile restoration, expiry, refunds and revocations. Identify an existing subscription and its billing source before offering another. Keep physical merchant orders in their normal checkout and currency, including GHS for Ghanaian shops. Review storefront exceptions before release. [Apple payment rules, section 3.1](https://developer.apple.com/app-store/review/guidelines/) · [Google Play payments policy](https://support.google.com/googleplay/android-developer/answer/9858738?hl=en)
- **Measure contribution.** For each app and country, track net store proceeds plus attributable sponsorship, ads and commission, less refunds, server, voice, moderation, support, acquisition and content costs. Allocate shared membership revenue once. Compare returning players, group rematches and net contribution with the city-only baseline before expanding acquisition.

## Build and release gates

| Milestone | Acceptance check |
| --- | --- |
| Foundation | Two signed internal builds from one revision. Launch directly into offline Ludo without downloading the city. Baseline size, cold start, memory and frame time on a modest Android phone and older supported iPhone. |
| Shared table | Complete a four-seat game with Android, iOS, browser city and an NPC. See the same rolls, captures and result from a city spectator. Transfer a seat, reconnect after network loss and decline an expired invite. |
| Adaptive beta | Run every case below in both directions. Zero duplicate moves, lost seats, inaccessible actions or hidden board edges. Verify physical devices alongside simulators. |
| Commerce beta | Test sandbox buy, restore, refund, interrupted purchase, guest linking, family invite and existing subscription recognition. Verify privacy disclosures, report/block, account deletion and age ratings for each app. |
| Release | Run TestFlight and Play internal or closed tests. Compare first-match completion, day 1 and day 7 returns, invite success, queue time, crashes and support volume by device. Stage rollout with a rollback switch per product. |
| Next release | Bowling proves a responsive 3D game on both platforms. Require repeat interest, reliable matchmaking, sustainable content and a positive contribution forecast before creating another listing. |

**Device test matrix.** Exercise 320×568, 360×780, 390×844 and short landscape windows, 600×960 small tablet, 768×1024 and 1024×1366 tablet, resizable desktop windows, a physical book foldable and a clamshell flip. Sample widths immediately below and above 600, 840, 1200 and 1600 dp. Include notches, gesture bars, external keyboard, phone calls, audio interruptions, low power, offline start, slow connections, large text, reduced motion and controller disconnect. Run a 20-minute heat test per 3D product. Initial targets are smooth 60 fps on capable devices and stable 30 fps on the supported low tier. Establish the supported OS and hardware floor from measurements.

**Critical transition.** Roll a six, open a shared destination, unfold, rotate, resize, choose piece 2, background during its animation and return. Confirm exactly one accepted move, the same captured opponent and no repeat sound or vibration. Repeat with piece 3, check the different route, and verify with a seated browser player. Repeat during an invite, a purchase and a timed match.
