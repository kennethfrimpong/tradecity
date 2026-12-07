import { accraBrands } from './accra-brand-catalog.js';
import { brandImage } from './accra-brand-media.js';
import { h } from './business/kit.js';
import './shop-colors.css';

const hexColor = value => /^#[a-f\d]{6}$/i.test(value ?? '');

function onColor(color) {
  const luminance = [.2126, .7152, .0722].reduce((total, weight, index) => {
    const channel = parseInt(color.slice(1 + 2 * index, 3 + 2 * index), 16) / 255;
    const linear = channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
    return total + weight * linear;
  }, 0);
  return 1.05 / (luminance + .05) >= 4.5 ? '#ffffff' : '#000000';
}

export function shopIdentity(shop) {
  const catalog = accraBrands[shop.id];
  const matchingBrand = catalog && (!shop.real ||
    shop.real.name.trim().toLocaleLowerCase() === catalog.name.toLocaleLowerCase());
  const brand = matchingBrand ? catalog : null;
  const color = [brand?.color, shop.brand, shop.color].find(hexColor) ?? '#5d4fa3';
  const accent = [brand?.accent, shop.accent, shop.trim].find(hexColor) ?? '#ffffff';
  return { color, accent, ink: onColor(color), logo: brand?.logo ? brandImage(brand.logo) : null, logoWide: brand?.logoWide };
}

export function applyShopIdentity(element, identity) {
  element.classList.add('shop-themed');
  element.style.setProperty('--shop-brand', identity.color);
  element.style.setProperty('--shop-accent', identity.accent);
  element.style.setProperty('--shop-on-brand', identity.ink);
}

export function shopHeading(identity, ...copy) {
  return h('div.shop-identity',
    identity.logo ? h('img.shop-brand-logo', { src: identity.logo, alt: '', width: 64, height: 64, 'data-wide': identity.logoWide }) : null,
    h('div.shop-identity-copy', copy));
}
