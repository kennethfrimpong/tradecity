# Garden Court production assets

Run the commands from the repository root. The shipped assets in `src/assets/showrooms` let the game run without modelling tools or third-party requests.

## Rebuilding

1. To edit the solid display furniture, use [Sculta](https://github.com/wrong-nebula/sculta) from an isolated install of `sculta-3d@0.4.7`. Run `node tools/showrooms/fixtures.mjs /path/to/node_modules/.bin/sculta`. This turns the strict solid models into indexed geometry for the console, vessel, plinth and pedestal foot.
2. To repack materials, download the 1K diffuse and OpenGL normal JPEGs linked below. Keep the names `<asset>_diff_1k.jpg` and `<asset>_nor_gl_1k.jpg`. Run `node tools/showrooms/finishes.mjs /path/to/textures`. Keep tile order and the mean red-channel values in sync with `src/niche-optics.js`.
3. After any change to world geometry or its ordering, run `node tools/showrooms/bake.mjs` with a C++17 compiler available as `c++`. This runs the same layout code as the game and bakes light into room atlases. A niche ID argument limits a rebuild to one room. Inspection-only geometry can change independently.
4. Run `node --test tools/niche-stores.test.mjs tools/mall-width.test.mjs` and `npm run build`. In a WebGL browser, walk into each unit, verify that the display aligns with its shadow, inspect each item, rotate it, and open then cancel the brand form. Shader compilation errors require a browser check.

Only opaque static fixtures are in the floor reflection. It uses a reduced resolution and updates at most once per 90 ms in the active store. Retail lighting is baked. Gem reflections in the inspector approximate a studio using up to three internal bounces.

## Scan sources

[Poly Haven CC0 licence](https://polyhaven.com/license). Maps appear in the following atlas order.

- [american_walnut_veneer](https://polyhaven.com/a/american_walnut_veneer)
- [herringbone_parquet](https://polyhaven.com/a/herringbone_parquet)
- [marble_01](https://polyhaven.com/a/marble_01)
- [marble_tiles](https://polyhaven.com/a/marble_tiles)
- [knitted_fleece](https://polyhaven.com/a/knitted_fleece)
- [velour_velvet](https://polyhaven.com/a/velour_velvet)
- [brown_leather](https://polyhaven.com/a/brown_leather)
- [quatrefoil_jacquard_fabric](https://polyhaven.com/a/quatrefoil_jacquard_fabric)

## Product studies

These products informed the original sample models. The mock collections imply no partnership or inventory.

### Sélune

The fitted bodice gives way to a gathered skirt. A turned neck cap and side sash sit above the pleats.

- [Oscar de la Renta · silk faille gown](https://encore.oscardelarenta.com/product/spring-2009-silk-faille-gown-black---d5df491c-747b-50a5-ae79-ba10828cfd9c)

### Reed & Loom

The contrast trim follows the V-neck down to the buttons. Twisted cable rows follow the cloth, with folds along the sleeves.

- [TOTEME · cable cardigan](https://toteme.com/en-us/products/cable-cardigan-dark-navy)

### Velor

The upper tapers through the arch and lifts at the toe. Crossed laces follow the curved tongue above a stitched sole.

- [Grenson · Sneaker 1](https://www.grenson.com/sneaker-1-mens-sneakers-in-white-calf-leather-and-white-rubber-sole?sku=111442G090)

### Oréva

A halo and four prongs frame the green centre stone. The inspection view traces light through the cut as you turn the ring.

- [Tiffany · Soleste](https://www.tiffany.com/engagement/engagement-rings/platinum-diamond-engagement-rings-44825670.html)
- [Loewe · Puzzle Edge](https://www.loewe.com/usa/en/women/bags/puzzle/small-puzzle-edge-bag-in-classic-calfskin/A510P60XAC-2530.html)
- [Blue Nile · sapphire halo](https://www.bluenile.com/jewelry/necklaces/14k-white-gold-blue-sapphire-and-diamond-halo-necklace-item-61467)

### Casa Sola

Exposed timber supports, angled chair legs and piped cushions sit alongside a modular sofa and pleated lamp.

- [Cassina · Capitol Complex](https://www.cassina.com/ww/en/products/product-page.capitol-complex-armchair.html)
- [Molteni&C · Paul sofa](https://molteni.it/us/download/document/4132bdaa8d1785a6d46ae20bdf7f28f48fc10f10#page=4)
- [Flos · Rosy Angelis](https://flos.com/en/us/rosy-angelis/M-rosy-angelis.html)
