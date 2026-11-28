# TradeCity · Restaurant prototypes

These early TradeCity prototypes explore three ways to order a Ghanaian meal. They share sample menus and simulated checkout so players can compare the ordering interactions.

| Prototype | First action | Where the play is |
| --- | --- | --- |
| Street Walk | Walk along an illustrated Accra-inspired street and open a restaurant door | Finding and physically entering the kitchen |
| Build a Plate | Open the waakye counter and pick a portion, sides, and shito | Watching the plate change with each choice. Sides can also be dragged onto the plate |
| Food Passport | Pick a restaurant from the neighborhood map | Collecting a restaurant stamp when its demo delivery is complete |

## First playable scope

Aunty Ama’s Waakye and Kojo’s Grill are fictional kitchens with sample prices in Ghana cedis. Both are available via the street and map. The plate builder opens at Aunty Ama’s Waakye. Each order has a choice of portion and shito heat plus optional sides. The review shows itemized choices, a delivery fee, a fictional destination and an estimated window. Players can return to edit before confirming. The delivery simulation moves from kitchen acceptance through cooking, rider pickup, and delivery. Players can replay a prototype or switch from the chooser. The passport remembers earned stamps for the current session.

A live pilot needs confirmed restaurant participation, real menu and price data, availability, delivery coverage and a fulfillment connection that can report confirmed order status.

## Controls and feedback

Use the arrow keys or A and D to walk, Enter to open the nearest door, or tap a storefront to walk there and enter. Menu options and map pins work with mouse, touch and keyboard. Tapping a side always works alongside any drag interaction. Selection feedback includes visible side changes, the selected spice and portion, and the updated total.

## Visual direction and assets

Accra-inspired editorial illustration with a warm cream, forest green and tomato-red palette. The street is side-on, the plate is top-down, and the passport uses an oblique illustrated map. Large readable type and simple status labels sit on solid surfaces.

| Art | Source and purpose | Runtime destination |
| --- | --- | --- |
| Restaurant street | Generated landscape, side-on scenery and prototype preview | `src/assets/street.jpg` |
| Waakye plate | Generated overhead illustration, customization backdrop and prototype preview | `src/assets/plate.jpg` |
| Neighborhood map | Generated aerial illustration, map background and prototype preview | `src/assets/map.jpg` |
| Menu sides | Generated illustration sheet, selector thumbnails and plate overlays | `src/assets/sides.jpg` |
| Walker and controls | CSS silhouette and DOM buttons, positioning and keyboard interaction | `src/style.css`, `src/main.js` |

Compare how quickly each prototype gets you to a plate, which one makes you curious about another kitchen, and which you would use to order again.

## Compare ordering styles in 3D

In the World Atlas, choose Accra, then Arcade crossing. Open the neighborhood map, search for Aunty Ama’s Waakye, and follow the route to the counter. Compare a preset meal in **Menu Picks**, a freeform order in **Build a Plate**, and a ticket-matching order on the **Kitchen Line**. All three use the same prices and demo checkout.
