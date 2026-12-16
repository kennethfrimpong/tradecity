// node tools/product-studies/build.mjs output-directory bag.jpg hat.jpg slide.jpg ring.png cabinet.webp
import {build} from 'esbuild';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
const [dest,...inputs]=process.argv.slice(2);
const items=[
  {
    "store": "Sélune",
    "title": "STAUD · Moon Bag",
    "note": "Saddle cowhide. Based on the listed 11.4 × 13 × 3.15 inch size. The handle closure and suede lining are inferred.",
    "align": [
      92,
      50,
      50
    ],
    "bg": "#f9f9f7",
    "shade": "bottom:9%;width:55%",
    "url": "https://staud.clothing/products/moon-bag-tan"
  },
  {
    "store": "Reed & Loom",
    "title": "Colorful Standard · Remade Wool Beanie",
    "note": "Burned Orange. The model follows the laid-flat photograph. I estimated a 21 cm width and the depth of the folded cuff.",
    "align": [
      89.6,
      51.3,
      44
    ],
    "bg": "#fff",
    "shade": "bottom:10%;width:76%;opacity:.14",
    "url": "https://clothbase.com/items/703105fc_colorful-standard-remade-wool-beanie_colorful-standard"
  },
  {
    "store": "Velor",
    "title": "adidas · Adilette",
    "note": "Adiblue / White. The side profile sets the toe rise and strap angle. The 27 cm length, inner footbed and underside are estimates.",
    "align": [
      97.5,
      50,
      58
    ],
    "bg": "#fff",
    "shade": "bottom:35%;width:84%",
    "url": "https://www.consortium.co.uk/adidas-adilette-adiblue-white-adiblue.html"
  },
  {
    "store": "Oréva",
    "title": "Mejuri · Charlotte Bold Ring",
    "note": "18k gold vermeil. The band width is 9.35 mm. I estimated the finger opening, the flute count and the taper at the back.",
    "align": [
      151,
      50,
      53.5
    ],
    "bg": "#f8f8f8",
    "shade": "bottom:25%;width:72%;height:17%;left:54%",
    "url": "https://mejuri.com/products/charlotte-bold-ring"
  },
  {
    "store": "Casa Sola",
    "title": "Kartell · Componibili Classic",
    "note": "Red, three modules. Modelled at 32 cm across and 58.5 cm high. Try opening the doors. Interior tracks and shelf thicknesses are estimates.",
    "align": [
      125,
      50.4,
      69.1
    ],
    "bg": "#fff",
    "shade": "bottom:6%;width:39%",
    "url": "https://www.kartell.com/ie/en/ktie/shop/product/componibili-classic/kar0496710"
  }
];
if(inputs.length!==items.length)throw Error('Supply five local reference images, in order');
for(const [i,item] of items.entries()){
  const mime=['jpeg','jpeg','jpeg','png','webp'][i];
  item.src='data:image/'+mime+';base64,'+readFileSync(inputs[i]).toString('base64');
}
const entry='tools/product-studies/viewer.mjs';
const result=await build({entryPoints:[entry],bundle:true,minify:true,write:false,format:'iife'});
const html=readFileSync('tools/product-studies/study.html','utf8').replace('PRODUCTS',()=>JSON.stringify(items)).replace('/*STUDIO*/',()=>result.outputFiles[0].text);
mkdirSync(dest,{recursive:true});
writeFileSync(join(dest,'Compare.html'),html);
