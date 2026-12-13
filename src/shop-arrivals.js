import { courtyard, courtyardName, districtRoad, stalls, waakyeDoorway, waakyeShop } from './district.js';
import { businesses } from './high-street.js';
import { exchange, exchangeShops } from './garden-layout.js';
import { arcadeShopfrontX, mallLevels, mallName, mallShops } from './mall-layout.js';
import { pavementTraders } from './pavement-layout.js';
import { terraceShops } from './terrace-shops.js';

function arrival(shop, location, x, z, yaw, y = 0) {
  return {
    id: `shop-${shop.id}`, x, y, z, yaw, pitch: .12, location, shop,
    get name() { return shop.name; },
    get category() { return shop.category; },
  };
}

const { left, right, z } = waakyeDoorway;
export const shopArrivals = [
  arrival(waakyeShop, districtRoad, (left + right) / 2, z + 2.18, 0),
  ...mallShops.map(shop => {
    const floor = mallLevels[shop.level];
    const location = (shop.location ?? mallName) + ' · ' + floor.name;
    if(shop.flagship)return arrival(shop,location,shop.bounds.left+1.66,shop.z,Math.PI/2,floor.y);
    return shop.gallery
      ? arrival(shop, location, shop.x, shop.face - shop.side * 1.35, shop.side > 0 ? Math.PI : 0, floor.y)
      : arrival(shop, location, shop.wing * (arcadeShopfrontX - 1.15), shop.z, shop.wing * Math.PI / 2, floor.y);
  }),
  ...businesses.map(shop => {
    // Relay Fix opens onto a narrow pavement, just past the kerb.
    const [x, z] = shop.at(shop.doorU, shop.id === 'east-11' ? -.8 : -1.35);
    return arrival(shop, shop.location ?? districtRoad, x, z, shop.dir > 0 ? 0 : Math.PI);
  }),
  ...courtyard.map(shop => arrival(shop, courtyardName, shop.point[0] + shop.side * .55, shop.z, -shop.side * Math.PI / 2)),
  ...exchangeShops.map(shop => arrival(shop, exchange.name, shop.x, shop.z + shop.front * 4.55, shop.front > 0 ? 0 : Math.PI)),
  ...terraceShops.map(shop => arrival(shop, shop.location, shop.x - 3.35, shop.z, Math.PI / 2)),
  ...stalls.map(shop => arrival(shop, 'Market Lane', shop.point[0], shop.point[1] - 1.25, Math.PI)),
  ...pavementTraders.map(shop => arrival(shop, shop.id.startsWith('lantern-') ? 'Lantern Row' : 'Agoo Lane',
    shop.point[0], shop.point[1] - (shop.id === 'lantern-coconut' ? .25 : .8), Math.PI)),
];
