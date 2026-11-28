# TradeCity · 3D business district

TradeCity (tradecity.app) is a shopping app that lets players explore local businesses in a playable city. In Osu, players can browse goods at pavement stalls or in shop interiors, compare prices, review a basket and confirm a demo purchase. The neighborhood map also helps them find services such as mobile money and public transport.

Select Accra in the World Atlas, then choose Market Lane, Arcade crossing, Palm Court or Garden Exchange on the Osu map to enter the same walkable district.

## Walking and interacting

On desktop, use WASD to walk, hold Shift to jog, and drag with the mouse to look. Press E or use the on-screen prompt when a shop, stall or counter is within reach. On a phone, use the lower-left joystick and drag the scene to look. The optional sound toggle enables footsteps and changes the ambient mix when the player moves indoors.

## Restaurant counter

Aunty Ama’s Waakye is visible from the pavement and reachable through an open door. Players can walk past the tables to the serving counter and back outside.

The counter offers three ways to make an order.

| Mode | What the player does |
| --- | --- |
| Menu Picks | Choose a named combination with a set price, portion, sides and shito. |
| Build a Plate | Drag a serving from a pan or select an ingredient and tap the plate. Two scoops make a large portion. Two ladles make the shito hot. |
| Kitchen Line | Advance a tray through scoops, sides, shito and a final ticket check. Return to any previous station to correct the tray. Switch tickets to try another combination. |

Taking a ticket from Adwoa, Kwame or Esi sets up their meal on the Kitchen Line. Each mode carries its exact choices into the same order review, with itemized prices, delivery fee, total and a sample destination. Confirmation starts the simulated delivery tracker.

## Scene and materials

The architecture, signs and serving station were built for this visit. Rapier moves the player and street pedestrians over the road, kerbs and threshold. A cook serves behind the counter and a diner sits beside the window. The textured characters use MakeHuman system assets. Walking and jogging use retargeted Carnegie Mellon motion capture. [Character assets](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) · [Motion capture](https://mocap.cs.cmu.edu/) The kitchen and street are fictional. The environment uses photographic surface materials from Poly Haven under its CC0 license. Both color and normal textures are stored in `src/assets/visit/`.

| Asset | Use in the scene |
| --- | --- |
| [Worn Asphalt](https://polyhaven.com/a/worn_asphalt) | Asphalt across the road |
| [Concrete Floor 01](https://polyhaven.com/a/concrete_floor_01) | Paving, curbs, and the stormwater channel |
| [Plastered Wall](https://polyhaven.com/a/plastered_wall) | Painted exterior and interior masonry |
| [Granite Tile 04](https://polyhaven.com/a/granite_tile_04) | Restaurant flooring and tiled counter base |

The street uses a photographic sky. The serving station uses a wood surface, and the produce stall and dining room use optimized plants, crates, bananas and chairs. [Full asset credits](../../public/credits.txt)

## Live restaurant pilot

A participating Ghanaian restaurant can provide photos of the street, doorway, interior and counter, a walkthrough, and its approved menu. With the partner’s input, rebuild the scene around the actual layout and connect prices, availability, kitchen acceptance, and delivery updates for one service area. Real ordering and delivery require that partner connection.

## Osu Arcade shopping centre

Across the zebra crossing, Osu Arcade opens into a planted atrium with three playable floors, eleven counters, a glass-railed bridge on Level 1, and seating on the Food Terrace.

| Floor | Shops |
| --- | --- |
| G · High Street | Melcom, Woodin, EPP Books Services, and Telefonika |
| 1 · Style & Home | KIKI Clothing, Skin Gourmet, Casa Trasacco, and Decathlon |
| 2 · Food Terrace | Papaye, Pizzaman Chickenman, and Osu Coffee Bar |

Follow the signs at the back of the atrium to the switchback stairs or the lift. At the lift, press **E** or tap **Use the lift** and choose a floor. The doors open, the avatar walks in, and the cab travels to the selected floor before the avatar steps out. Shoppers visit counters, pause at the railings, and sit on the terrace.

Open **Map**, tap the minimap, or press **M**. The map starts with nearby places and named landmarks. Search by name, item, or activity, or use **Shop**, **Eat**, **Services**, **Things to do**, and **Transport**. For example, search for running shoes to find Decathlon, or use **Things to do** to find the Palm Gardens loop and Aunty Ama’s waakye counter.

Select a place to see what you can do there, its walking distance, and the route. **Guide me** starts walking, including lift transfers. **Set waypoint** keeps the route visible while you walk yourself. For an upstairs shop, the street preview shows the way to the lift, and **View Level** shows the route from the lift to the shop. Use **You** to center on your position, **Fit** to see the entire map, or drag and zoom to inspect a neighborhood or floor. On arrival, the guide shows what to do at the destination.

The live minimap stays in view while you walk. It keeps the district north-up and turns the player arrow as the avatar changes direction. It switches to the current floor plan inside Osu Arcade, marks the stairs and lift, and draws the active walking route in gold. Tap the minimap to open the neighborhood directory.

The stores use the following references for merchandise, displays and service. TradeCity adapts them to its own compact floor plans.

| Store | In-game fixtures | Reference |
| --- | --- | --- |
| Melcom | Pantry gondolas with shelf labels, produce crates, a bank of chillers and a checkout scanner | [Melcom retail feature and ad, pp. 14–15](https://penresa.com/storage/2024/10/PENRESA_FORBES-2024-GHANA_38pags-v_10-ONLINE.pdf) |
| Woodin | Folded wax prints, fabric bolts, hanging samples and a cutting counter with a measuring rule | [Woodin at Junction Mall](https://thejunctionmall.com.gh/woodin/) · [Woodin boutiques](https://woodinfashion.com/store-locator/) |
| EPP Books Services | Tall bookcases organized by category, a table with books laid flat and a reading bench | [EPP’s Legon Mall shop photo](https://squidmag.ink/comic-book-hunt-accra/) |
| Telefonika | Demo phones on islands, boxed accessories on wall displays and a device checkout | [Telefonika’s shop photos](https://telefonika.com/collections/frontpage) |
| KIKI Clothing | Ready-to-wear rails, dress forms, a fitting curtain and focused lighting | [KIKI Clothing collections](https://kikiclothing.com/collections) · [Shop walkthrough](https://www.youtube.com/watch?v=jWxPtoubKMo) |
| Skin Gourmet | Lit shelves of jars, tester trays and a raw-ingredient display | [Skin Gourmet Ghana product and packaging references](https://skingourmet.com/) |
| Casa Trasacco | A staged living room with a sofa, lamp, coffee table and wall samples | [Trasacco Group retail](https://www.trasaccogroup.com/retail) · [Casa Trasacco showroom](https://springtail-cricket-kjpa.squarespace.com/shopping-accra-listings/casa-trasacco) |
| Decathlon | Running shoe wall, try-on bench and dedicated team-sports displays | [Decathlon at Junction Mall](https://thejunctionmall.com.gh/decathlon/) · [Decathlon Ghana](https://decathlon.com.gh/) |
| Papaye | Menu boards, a hot-food case and separate order and collection points | [Papaye menu and branches](https://www.papayegroup.com/) · [Oxford Street branch photos](https://www.corner.inc/place/pDHYoVLb3WGf) |
| Pizzaman Chickenman | Steel prep surfaces, a deck oven, pizza boxes and an order pickup rack | [Pizzaman Chickenman menu](https://www.pizzamanchickenman.com/) · [Ring Road branch walkthrough](https://www.youtube.com/watch?v=fXVnrxEyvPs) |
| Osu Coffee Bar | An espresso bar, pastry case, warm pendants and a bench with a small table | [Jamestown Coffee Company’s Accra café](https://www.jamestowncoffeeco.com/) |

The storefront layouts, merchandise, and prices are illustrative demo content. Players can edit quantities, review a shop’s basket, and confirm a simulated counter pickup. The production artwork for six new tenants appears in the shop windows and browse screens. [KIKI Clothing](https://kikiclothing.com/pages/about-us) · [Skin Gourmet](https://skingourmet.com/contact-us/) · [Casa Trasacco](https://www.smacafrica.com/contact/locations/) · [Decathlon Ghana](https://decathlon.com.gh/pages/contact-us-decathlon-ghana) · [Papaye](https://www.papayegroup.com/branches) · [Pizzaman Chickenman](https://www.pizzamanchickenman.com/)

The clock uses Accra time. Sun direction, daylight, sky brightness and street lamps change over the course of the day. The walking blend uses the character’s measured ground speed and limits how quickly the body turns.

Pedestrians use five walking styles with different step lengths, foot lift, posture, and arm swing. Mensah uses quick steps, Efua takes a longer, looser stride, and Akosua keeps her steps short and steady under the fruit basin. Shoppers who pick up a bag or parcel reduce the swing of the arm holding it.

Pedestrians round corners where the path leaves them room. In open space, each person can take a slightly different line between stops. They ease off their pace before tight turns, look toward the new direction, and lift and replant their feet during close pivots. When passing someone, they keep to the side they chose until they have room to return to their route.

## Sharing the street

**People** opens a four-seat OhMyGame room. Players choose a name and one of five character looks. They can join an available block or enter a friend’s room code. Other players appear with nameplates and animated movement. Three ambient shoppers visit High Street when exploring alone. As players join, those shoppers leave when they reach a shop interior and return as room seats empty. The upper-level shoppers and the restaurant’s cook, diner and ticket customers continue their routines. Pedestrian motion, plates and shop baskets run locally. The room shares player presence and movement.

## Street life and camera

Choose Arcade crossing to start opposite Aunty Ama’s. Abena staffs the yellow MTN MoMo kiosk to the left of the kitchen. Yaw has a FanMilk cart to the right, and Akosua carries oranges along the arcade pavement. Approach a seller and use the greeting prompt. Two private cars, a taxi and a trotro use the main road. Traffic follows the vehicle ahead and yields to the local player. A rider walks to the trotro when its sliding door opens. A goat and a sheep move and idle along the pavement. Vehicles and animals are simulated locally.

Efua walks from the arcade to Yaw’s cart and comes back with a FanIce. Mensah visits the arcade and stops at Abena’s window with his phone. Both check traffic at the kerb and cross at the zebra stripes. Drivers beyond their braking distance stop at the painted line. Drivers already too close pass first. Traffic moves again after the walkers reach the other kerb.

Couples stroll along the arcade pavement and through Palm Court. They close the gap when one falls behind, give passers-by room, and pause to talk. One arcade shopper carries a rubber bag. Earrings, sunglasses, backpacks and crossbody bags are worn with different outfits.

WASD and the joystick take their initial direction from the camera. The camera swings behind the direction of travel while a held input keeps its course. Drag to look around. Character pivots, acceleration, body lean and gait blending respond to movement. Following a map route to a vendor turns the view toward the service window or cart on arrival.

When the player stops, their avatar settles into a staggered stance and shifts weight between planted feet. The shoulders relax, the chest moves with breathing, and the avatar turns their head toward the camera’s viewing direction while standing.

## Phone preview

In the editor game, open **People** and select **Play on my phone**. Scan the QR code or enter its address on a phone connected to the same Wi-Fi. Keep the editor preview running. The local phone build supports solo play and NPCs. **Stop Wi-Fi preview** ends sharing.

## Market Lane

A side lane east of the arcade opens onto a small trading court. Afia sells produce by the bowl under a parasol. Efe sets cotton prints out on a mat. Both are searchable by name or product, with walking directions and a simulated stall pickup. The kitchen, mall, mobile money window and transport stops share the same directory.

Afia’s customer looks down at the stock and approaches the seller. Afia loads the produce one item at a time into an open rubber bag, gathers its handles and passes the filled bag to the customer. Efe hands over a wrapped parcel, which her customer carries to the taxi rank. These exchanges continue while the player browses a shop. Crowd activity and traffic run on each device.

At the arcade stop, a rider grips the rail, climbs the steps, ducks through the doorway, and takes a seat. At the taxi rank, the shopper reaches for the rear door, steps in and sits with their parcel. The doors close before departure. Riders remain seated while the vehicles travel and step out on the next circuit, then walk away. The trotro doorway and bench draw on photographs and a study of passenger seating in Accra. [Roadside trotro reference](https://etheses.whiterose.ac.uk/id/eprint/28077/1/Samuel%20Adjei%20Appiah%20Thesis.pdf) · [Accra seating study](https://ugspace.ug.edu.gh/server/api/core/bitstreams/6dac15bc-f918-4280-93de-6e6627fe49db/content)

Akosua balances her pan over a cloth ring at the crown of her head. Her hand can steady the rim as she changes pace. The scene uses an authored carry pose layered over existing motion capture. A filmed loading, turn and sale with a willing Ghanaian hawker would give the animator the missing reference for the weight shift and hand release.

## Palm Court

The gateway behind Market Lane leads to two food counters and three service businesses. Kojo’s Grill serves tilapia and banku. Naa’s Kitchen serves red red, jollof and drinks. Abla’s Alterations, Cedi Barber Shop and Kofi’s Phone Repair offer their own bookable items in the demo basket. Search by business, product or service, then walk up to the counter to browse or order. Food purchases end with a simulated pickup receipt and service orders end with a demo request.

Five people staff the storefronts and seven pedestrians run errands in the court and Market Lane. They steer around nearby people, slow toward stops, look at goods, collect lunch bags, check phones and gesture when another pedestrian joins them. Vendors use work aprons and headwraps alongside shirts, trousers, prints, caps, braids and close-cropped styles. The clothing draws on contemporary street photography by Accra photographers and market-worker documentation. [Accra street sellers photo essay](https://commons.wikimedia.org/wiki/Commons:Wiki_Loves_Africa_2017/photo_essay/female_street_sellers_in_Accra) · [Makola Market photo essay](https://aperture.org/editorial/the-queens-of-accras-makola-market/) · [WIEGO market-worker photographs](https://www.wiego.org/wp-content/uploads/2020/07/Informal%20Workers%20in%20the%20COVID-19%20Crisis_WIEGO_July_2020.pdf)

A parent pushes a blue pram around the court and stops to check on the baby. The wheels turn with travel and the parent keeps their hands on the handle while walking. At Naa’s Kitchen, Sena puts her takeaway carton into a reusable tote. Other customers leave with paper bags, which sway from their handles as they walk.

## Garden Exchange and Palm Gardens

Walk through the new gateway at the back of Palm Court or arrive at **Garden Exchange** from the World Atlas. The covered concourse connects four walk-in shops. Each has a staffed counter, a searchable catalog and a demo basket.

| Shop | What to browse |
| --- | --- |
| Volt Cycle Works | Bicycles on display, helmets, bells and bottle cages |
| Clay & Cane | Woven baskets, ceramic mugs and incense dishes |
| Sankofa Print Lab | Osu map prints, postcards and sketchbooks |
| Greenroom Plants | Houseplants, terracotta pots and potting mix |

Cross the path to **Palm Gardens** for a planted lawn, benches and a shade pavilion with game tables. At the park sign, press **E** or tap **Start garden loop**. Follow five checkpoints back to the start. The minimap points to the next checkpoint and the HUD shows your progress. Shoppers browse the Exchange and meet along the park paths. Players in the same district room can use the park as a meetup spot.

Keep the park open for everyday use. A recurring craft market or a small evening event can give shops and the park a reason to share a calendar.

## TradeCity game identity

The City Blocks mark appears beside the TradeCity wordmark at the World Atlas and in the browser tab. The Market Stamp explores a storefront seal for shop materials. Night Routes explores a neon treatment for recreation and evening events. These are original logo options developed from the TradeCity name. [Logo directions](../../.ohmygame/media/files/chop-street-3d/tradecity-logo-directions.png)

## World Atlas and expansion

Drag to pan and scroll or pinch to zoom. The map buttons also zoom and fit the entire world. When the map has keyboard focus, the arrow keys pan, plus and minus zoom, and Home fits the world. Select Accra’s gold marker or the city button to open the Osu street plan and choose an arrival point. The neighborhood map links back to the World Atlas.

The terrain uses Natural Earth shaded relief and borders, restyled in a Robinson projection. Accra is the first playable city. Each city entry supplies its coordinates, district map, world entry point, local time and currency, and available arrival points. A new city's local partners would supply its businesses, streets, transit, voices and gestures. Within Accra, add a connected block when it gives players a new errand or a new way to reach an existing business. [Natural Earth terrain](https://www.naturalearthdata.com/downloads/50m-raster-data/50m-cross-blended-hypso/) · [Boundary data](https://www.naturalearthdata.com/downloads/110m-cultural-vectors/)

## Realism assessment

Rockstar’s developers describe individual casting, awareness and moods alongside consistent character art. For this smaller district, the relevant test is whether a player can watch somebody and understand why they went there and what changed. A parcel leaving with its buyer and a driver waiting for a passenger make the outcome visible. The entry poses use joint targets with blended animations, and hand closure and regripping still need work. [Rockstar developers on GTA VI’s NPCs](https://www.techradar.com/gaming/everything-from-industrial-to-scruffy-to-decadent-to-dangerous-we-get-to-design-all-of-that-gta-6-devs-share-the-process-of-crafting-every-individual-npc-and-the-world-they-inhabit)

Research with Accra traders documents variation in where and how they work. The district represents a mobile fruit seller, fixed pavement displays, kiosks, and enclosed shops. The positions, wares and prices in Market Lane are illustrative. Ghanaian head porter research informed the basin and pad. Review the seller’s loaded walk with a local practitioner before calling it authentic. [Accra vendor study](https://www.wiego.org/wp-content/uploads/2019/09/Anyidoho-informal-formal-linkages-market-vendors-Accra.pdf) · [Ghanaian head porter research](https://www.nacsw.org/Publications/Proceedings2013/KorangOkrahRGirlsFINAL.pdf)

The private cars use Vinish.Dev’s Sport Sedan and Compact Crossover. The taxi uses the Five-Door City Car with a hinged rear door and a two-tone livery based on photographs from Accra. The trotro has a custom body, steel wheels and a sliding passenger door. Wheel rotation follows ground speed, the brake lights respond to traffic, and headlamps come on in low light. A trotro mate handling fares and recorded street sound would add character to transport. Physical-handset profiling and a participating merchant’s live stock, payment and fulfillment are still needed for a business pilot. [Sedan](https://vinish.dev/free-3d-models/realistic-cars) · [Five-Door City Car](https://vinish.dev/free-3d-models/city-and-micro-cars#city-five-door) · [Crossover](https://vinish.dev/free-3d-models/pickups-and-suvs#compact-crossover) · [Accra taxi photograph](https://commons.wikimedia.org/wiki/File:Taxi-accra.jpg)
