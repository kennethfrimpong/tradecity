# Garden Court product comparisons

Run from the project root with five local reference photos in the order below. Originals and comparison HTML are kept outside the application. The generated HTML embeds the reference photos for offline private review. Keep it out of the public deployment.

```sh
node tools/product-studies/build.mjs /path/to/output moon.jpg beanie.jpg adilette.jpg charlotte.png componibili.webp
```

Open Compare.html with WebGL 2 enabled. Drag the right-hand canvas, zoom, reset, or open the cabinet doors. Save model exports the selected neutral pose in metres as GLB. The live model uses geometry and procedurally generated microtextures. The original image is displayed only on the left. Studio lighting, contact shadows, bump effects and interactive controls belong to the viewer. The exported door nodes are individually movable. These are review assets, with no connection to a checkout or live inventory.

## References and assumptions

- [STAUD · Moon Bag](https://staud.clothing/products/moon-bag-tan). Saddle cowhide. Based on the listed 11.4 × 13 × 3.15 inch size. The handle closure and suede lining are inferred. [Size source](https://www.bloomingdales.com/shop/product/staud-moon-leather-saddle-bag?ID=4542478).
- [Colorful Standard · Remade Wool Beanie](https://clothbase.com/items/703105fc_colorful-standard-remade-wool-beanie_colorful-standard). Burned Orange. The model follows the laid-flat photograph. I estimated a 21 cm width and the depth of the folded cuff.
- [adidas · Adilette](https://www.consortium.co.uk/adidas-adilette-adiblue-white-adiblue.html). Adiblue / White. The side profile sets the toe rise and strap angle. The 27 cm length, inner footbed and underside are estimates.
- [Mejuri · Charlotte Bold Ring](https://mejuri.com/products/charlotte-bold-ring). 18k gold vermeil. The band width is 9.35 mm. I estimated the finger opening, the flute count and the taper at the back.
- [Kartell · Componibili Classic](https://www.kartell.com/ie/en/ktie/shop/product/componibili-classic/kar0496710). Red, three modules. Modelled at 32 cm across and 58.5 cm high. Try opening the doors. Interior tracks and shelf thicknesses are estimates. [Size source](https://d3e3fqq6kzpqdh.cloudfront.net/es/datasheet/COMPONIBILI.pdf).

Verify unseen surfaces, sizes, materials and merchant permissions before publication. The display meshes are high-detail studies. Optimise and profile separate shelf models before rendering many copies in the mall.

## Additional in-game studies

The following independent display models extend the original comparison set. They use approximate surfaces and omit some decorative marks.

- [Longchamp Le Pliage Original L](https://www.longchamp.com/products/tote-bag-l-L1899089P68.html)
- [Polo Ralph Lauren Classic Fit Mesh Polo](https://www.ralphlauren.com/hidden-men-polo-shirts/the-iconic-classic-fit-mesh-polo/0043023118.html)
- [Birkenstock Arizona](https://www.birkenstock.com/us/arizona-natural-leather-oiled/arizona-core-oiledleather-0-eva-u_7888.html)
- Cartier LOVE classic bracelet
- [IKEA LACK side table](https://www.ikea.com/gb/en/p/lack-side-table-white-30449908/)
