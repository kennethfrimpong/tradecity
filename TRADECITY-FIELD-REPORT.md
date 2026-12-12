# TradeCity field report · 12 December 2026

## Release status

| Area | Status | What to check |
| --- | --- | --- |
| Original After Dark, store expansion, local clock, shop directory and SEO changes | Earlier live release | Use matching room codes. The expanded set of hunters and practice changes below need the follow-up build. |
| Nkuto Haven | Implemented locally | Open Visit shop, choose Nkuto Haven, walk to the counter, then choose Walk inside. Browse all opens the original catalogue. |
| Hosting | Implemented locally | The dedicated tile opens pricing, including a 24-hour Private City and monthly Clubhouse. The maze is still in All games. |
| Store carousel and account entry | Interactive design proposal | The preview does not send emails, collect money, reserve names or place orders. |
| East Beach, outdoor target field, kart, golf, bowling and arcade updates | Implemented locally | Check sight lines, handling, comfort and frame time on a physical phone. |
| After Dark practice and creature choices | Implemented locally | Join a connected room for unranked practice. Check a full human round with a friend on the same build. |
| Trees, wind, seated traffic, picker, first-play tour, input hints | Implemented locally | Check the busiest intersections on a midrange phone. |
| Controller | Partially verified | Standard gamepad input was simulated in Chrome. Physical DualSense, the whole menu flow and controller disconnects during real matches still need validation. |
| Original character and vehicle studies | Interactive prototypes | Review the 12 models in Atelier. They have not replaced the game characters or vehicles. |
| Audio | Inventory exported | Recording-list.csv separates missing takes from proposals. No paid renders were run. |
| Restaurant experience | Deferred | Review the skincare experiment before designing the food service flow. |

## Nkuto Haven shopping experiment

The walk-through is a separate first-person shop interior in the existing renderer. The multiplayer avatar stays at the counter. Other players do not enter the same interior instance. The larger room has ten product bays, a central planted display and a walkable loop. Tap a shelf or pick Find a shelf to walk there automatically. WASD moves, dragging looks around, E picks up a nearby item, F opens the shelf list and B opens the bag. On touch screens, use the left stick and drag the view. Standard controllers have stick movement and view, Square for shelves, Triangle for the bag and Cross to select. Circle goes back.

Nhyira can bring a trolley, park it or join you later. Up to twelve pieces appear physically in it. The bag tracks quantities independently, up to 20 per available product. Each display uses the product identifier in the local catalogue. The inspection models use more geometry and richer materials than the copies on shelves. Rotate by dragging, switch to the original photos or follow the product link.

Seven items can go into the session bag. Three are marked sold out. Prices and stock are catalogue data and may differ at checkout. The bag survives switching to the in-game catalogue and returning, until the page is reloaded. It does not transfer to WooCommerce. Only the merchant can confirm final prices, stock, shipping and payment. No live plugin, purchases or changes to Nkuto Haven were made.

The interior design is original. The open planted centre takes a cue from the courtyard at [A&C Corner in Accra](https://www.tsaidesignstudio.com/architecture/ac-corner). Repeated bays draw on the material rhythm of [Aesop Wall Street](https://www.aesop.com/stores/us/ny/new-york/06119.html). The contrast between task lighting and ambient light follows the approach at [Dermalogica London](https://www.targetti.com/en/Projects/Dermalogica-Flagship-Store). The clear headers and quick shelf finder take cues from [Superdrug](https://www.hl-display.com/uk/bespoke-displays/superdrug-lightbox/) and [Boots](https://www.household-design.com/work/boots/).

## Home, discovery and conversion

Keep Play now, Visit shop and Join a friend in fixed positions. Keep the hosting tile visible and let visitors see one-off and recurring prices before account setup. Give repeat hosts a shortcut to their Clubhouse. Keep public play free. The rotating hero concept pauses for user interaction and reduced motion. Paid offers should be labelled Sponsored. Show Accra delivery only for people who have selected a compatible delivery area. Lead with global sellers for unknown delivery locations. The sample carousel includes both for review. Check sellable stock before advertising a product. Track product visits and completed orders separately from exposure.

For new players, show a name preview and let them reserve a unique handle by verifying an email. Check availability atomically at verification and preserve any invite, destination and bag. Keep Continue as guest visible. Offer to retain an achievement or connect a friend after play. Existing display names are editable and are not unique handles. This needs a separate handle claim in account storage. Count verified accounts, guest sessions and returning signed-in players separately. Check that the change improves reservations without reducing completed joins.

## Testing notes

The production build passed with a bundle-size warning. The gameplay and room test run passed 118 tests. A further four tests cover showroom product linkage, bag behaviour, routes and model bounds. Three commerce ad placement tests passed. The routing check exercised 242 combinations including cart clearance. The showroom was opened in local Chrome, two products were added, and the bag survived the catalogue round trip. Standalone scripts were syntax checked. The separate offline Chrome test was blocked when automatic approval review ran out of workspace credits.

The 793 m kart lap used a desktop Mac running Chrome with a 390 × 844 viewport at 2× density. The seven sampling windows averaged about 60 FPS, with 95th percentile frame times of about 18–19 ms. A simulated viewport cannot measure physical phone thermal throttling, network jitter or a full room. Controller input tests used synthetic Gamepad API states on representative activities. Store controller bindings still need device validation.

## What to try together on the earlier release

Use two devices. Open [After Dark](https://tradecity.app/?city=tradecity&arrival=market-hide-seek&enter=1&online=1&play=1), check the room code and share the lobby invite. One person gathers players. The second joins. The host starts. Each player can choose a creature in case they become a seeker. Roles rotate on replay.

Sunset Arena is the main meeting point. The old Market Lane entrance still works. The hide phase lasts 55 seconds. Players have five minutes to survive. Two to four players get one seeker, five to eight get two. The server groups players in the first available lobby in their room. Simultaneous hunts use separate visibility and voice groups within that room. This keeps ordinary visitors and other hunts out of the match. Local pedestrians continue their routines. They do not give away positions.

Hiders keep their outfits. Only nearby teammates get name tags. Try crouching, sitting or lying behind something low. Stand by moving. Seekers receive intermittent eight-direction hints, with coarser sound directions near movement. A warning precedes a power and a cooldown follows it. The Bell Widow has a sustained rush, the Hollow Porter can reach farther in clear sight and the Echo has a short, fast lunge. There is no voice cloning. A tagged player is out and sees a four-second-delayed view of the lead seeker. If a player leaves mid-round, the match ends unranked.

The [new shop directory](https://tradecity.app/shops/) explains real shopping, delivery coverage and how to find sellers. Four counters each at Arena Row, Marina Market and Fountain Walk open the existing shops. The branches share inventory with their existing merchants. The release adds 11 ad faces and makes 16 previously unregistered signs editable in Studio. All new entries start empty. No live campaign was purchased or changed.

## Playing and learning

The local update replaces the initial quiz with a short spotlight tour of the controls, score and exit. Skip dismisses it. The browser remembers completion. Append `&tutorial=1` to a direct game link to see the tour again.

The homepage and search metadata now lead with shops, meeting people and shared activities. Local day and time follow the device, with room themes and match lighting able to override the scene. The homepage footer, guest Friends form and game lobby navigation have spacing fixes. Google chooses its own [site name](https://developers.google.com/search/docs/appearance/site-names) and [search snippet](https://developers.google.com/search/docs/appearance/snippet) after crawling. Check the updated sitemap and inspect /shops/ after deployment.

## Game-by-game decisions for the local build

The following references informed the design review. A product description establishes a visible feature. It does not establish how that studio implements its engine. The code here is original. Fixed timesteps follow the principle in [Box2D’s simulation notes](https://box2d.org/documentation/md_simulation.html). The arcade uses game-specific JavaScript calculations.

| Game | Change or review priority | Reference |
| --- | --- | --- |
| Air hockey | A moving mallet transfers speed and direction. Extra control sensitivity and corner recovery for the CPU. | [Puck physics](https://store.steampowered.com/app/4676260/) and [open simulation](https://github.com/HudsonNock/Air-Hockey-Sim) |
| Table tennis | Gravity, net, side spin, topspin and return timing after a bounce. Forward and back vary the return. | [Eleven Table Tennis](https://www.meta.com/experiences/pcvr/eleven-table-tennis/1995434190525828/) and [TTwin](https://github.com/Awerito/TTwin) |
| Foosball | Eight sliding rows. An angled foot can trap, block or strike. The closest friendly row kicks. | [Digital foosball](https://store.steampowered.com/app/5300190/) and [mechanical notes](https://github.com/iwsdk-adventures/foosball/blob/main/mechanical_spec.md) |
| Free throw | Hold or flick, follow a dotted flight path, and score only on a downward crossing. The basket and collision volume move together from attempt three. | [Hoop Shot](https://pitipit.com/games/hoop-shot-basketball) and [3D basketball](https://github.com/popcornylu/basketball-3d) |
| Darts | Hold and release with aim drift, marked impacts, three attempts per visit, four visits to clear 101, double finish and bust rollback. | [Darts of Fury](https://apps.apple.com/gb/app/darts-of-fury-pvp-multiplayer/id1098189391) and [scorer](https://github.com/klemenstraeger/darts-scorer) |
| Pulse | Centre timing with increasing tempo, five attempts and a quick tour. | [Rhythm prototype](https://github.com/ShmortGuac/new-rhythm-game) |
| Archery | Dedicated East Field. Four distance stages with three attempts apiece, and a visible flight animation. | [Stage reference](https://appdrum.com/how-to-play-archery-in-gamepigeon-923/) |
| Speedboat racing | East Beach has 11 gates, an 84-second scripted rival, islands, wake and grip loss. Surface waves and hull probes use the same four wave components. A shark stalks and charges during both free riding and racing. Solo time trial with no rival collision. | [Crest buoyancy](https://docs.crest.waveharmonic.com/Components/Physics/FloatingObject.html) and [Ocean3D](https://github.com/Ocean3D-Org/ocean3d-lite/blob/main/README.md) |
| Karting | Steering and pedal response build over time. A 3.2-second visual coast separates crossing the line from results. | [SuperTuxKart tuning](https://github.com/supertuxkart/stk-code/blob/master/data/stk_config.xml) |
| Bowling | Dedicated alignment camera, broad 3D lane guide, and a wider delivery view showing the player. See the control comparison below. | [PBA physics](https://probowling.com/advanced-ball-physics-and-customization/) |
| Hide & Seek | The new choices include Ironclaw and Nightweaver. Practise on either team against NPCs. | [Innersloth design notes](https://www.innersloth.com/new-game-mode-hide-n-seek-is-here-emergency-meeting-35/amp/) |

The following activities share the revised first-play experience. Their existing game engines remain in place, with the golf changes called out below.

| Game | What to teach or check | Reference |
| --- | --- | --- |
| Chess | Legal destinations and a knight’s first move | [Lichess](https://lichess.org/en) |
| Oware | When the final seed captures, including the starvation exception | [PlayStrategy](https://playstrategy.org/library/oware) |
| Ludo | Bringing out a token and choosing a move | [Ludo example](https://github.com/Sandeshkadel/LudoKing) |
| Checkers | Required captures and continuing jumps. Variants differ. | [Lidraughts](https://lidraughts.org/variant/standard) |
| Dominoes | Recognising open ends | [Rule reference](https://www.opensourcesports.io/rules/dominoes) |
| Dots and Boxes | Completing a box grants another turn | [Open implementation](https://github.com/Trothing/Dots-and-Boxes) |
| Kite & Calabash | Matching a suit or rank before special cards | [Card game reference](https://github.com/han-tyumi/naibi) |
| Pool | Legal first contact before judging power | [Pooltool](https://github.com/ekiefl/pooltool) |
| Golf | Zoomable view, larger guide, carry pose, distinct navigation buttons and a wedge for sand. The raised first tee uses the local ground height for admission. | [OpenFairway](https://github.com/digitalhand/openfairway) |
| Maze | Visiting markers before the exit | [Maze example](https://github.com/SkillsCampMbz2026/escape-the-maze) |
| Pilolo | Recognising the collectible and knowing when to return | [Treasure hunt example](https://treasurehuntexplore.com/) |

## Bowling controls

| Style | How it plays | Status |
| --- | --- | --- |
| Forward flick | Slide to line up, flick forward for speed and bend the last part to hook. | Available. My mobile pick. [Bowling Crew](https://bowlingcrew.zendesk.com/hc/en-us/articles/4414078735761-Basic-control-principles), [open bowling example](https://github.com/iliagrigorevdev/bowling) |
| Hold and release | Aim first, then release Roll at the desired power. | Available for touch and pointer. |
| Precision | Use left and right for aim, up and down for hook, then Space. | Available. My desktop pick. |
| Single press | Use the current settings and tap Roll. | Available for players who prefer no gesture timing. |
| Three presses | Lock aim, power and release in sequence. | Candidate for switch input or optional ranked skill mode. |
| Motion | Swing a compatible controller. | Research option only. [Nintendo Switch Sports](https://www.nintendo.com/us/store/products/nintendo-switch-sports-114528/) |
| Sim controls | Independent release rotation, ball material and lane oil. | Future option for longer matches. [PBA](https://probowling.com/advanced-ball-physics-and-customization/) |

## Fair play and operations

The room server checks role, phase, reach, sight lines, movement, floor height and power cooldown. It filters position snapshots and team voice and delays spectator frames. Kart controls are checked per seat for range, rate and sequence. Older clients still have a compatibility path. Place and game state checks are defensive work guided by [OWASP’s WebSocket recommendations](https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html). This was a defensive review. Cheating remains possible. The exported city geometry must be refreshed after static layouts change. See `tools/hunt-cover.js`. Local solo scores should never authorize money or valuable rewards.

## ElevenLabs recording list

The recording audit found 1,420 voice entries and 123 effect takes on disk. There are 56 missing crowd lines and eight missing kart and lane takes. The review adds 33 proposed lines and 100 effect briefs, including nine lines for Nhyira. New proposals are separate from the paid generator. Use `node tools/audio-review.mjs DESTINATION` to export both CSVs to an existing directory. For proposed effects, take is the requested number of variants. For existing entries it is the take index. Existing lines are keyed by subtitle. Reuse recorded product dialogue where appropriate. Keep spoken hints optional and respect voice and sound sliders.

| Area | Sounds to record |
| --- | --- |
| Hunt | Shell clicks, leg skitter, bells cutting out, lantern creak, Echo footsteps, near-miss breathing, shutter slap, last hider and a short caught cue |
| Water | Idle, three overlapping load loops, prop wash, gate passing, hull slap, loss of balance, large splash and surface bubbles |
| Kart and bowling | Motor load and lift-off, tyre scrub, kerb chatter, coast, lane roll, pin cascade, single pin, sweep, spare and strike reactions |
| Arcade | Puck on plastic and rail, goal chute, paddle rubber, hollow table bounce, net brush, rod bearings and wooden blocks |
| Targets | Ball on rim, backboard, nylon swish, floor bounce, dartboard beds, wire click, outdoor target score and Pulse timing grades |
| Boards, pool and golf | Seed clusters, felt, dice, tile, card and wood variations. Distinct rail, pocket, turf, sand and cup hits |
| City | Shop door, pickup handoff, cafe beds, distant traffic, market voices, maze and Pilolo pickups |
| Finish | Short, medium and big crowd cheers, close-loss sigh, draw cue and clean rematch transition |

| Nkuto Haven | Nhyira’s greeting, opt-in and exit lines, wheels on stone, caster stops, shelf pickup by material, bag additions, removal, gallery and ambient room tone |
