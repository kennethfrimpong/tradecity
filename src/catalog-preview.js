import '@fontsource-variable/dm-sans';
import '@fontsource-variable/fraunces';
import './catalog-preview.css';
import { h } from './business/kit.js';
import { tradeCityMark } from './tradecity-mark.js';
import { accraBrands } from './accra-brand-catalog.js';
import { brandImage, catalogImage, catalogThumbnail } from './accra-brand-media.js';
import { applyShopIdentity, shopIdentity } from './shop-identity.js';
import './ui-theme.js';
import { nkutoProductDetails } from './nkuto-dialogue.js';
import { talkId } from './talk-id.js';
import soundManifest from './sound-manifest.json';

const voiceFiles = import.meta.glob('./assets/sound/*.mp3', { query:'?url', import:'default', eager:true });
const designs = { shelf:'The Shelf', index:'Shop Index', kiosk:'Order Kiosk' };
const sortOptions = { featured:'Featured', low:'Price: low to high', high:'Price: high to low', name:'Name: A to Z' };
const brandSettings = {
  'skin-gourmet': {
    categories: ['Shea butter', 'Body oils', 'Gift & lip care'],
    group: product => /box|lip-therapy/.test(product.id) ? 'Gift & lip care' : /shimmer|oil-blends/.test(product.id) ? 'Body oils' : 'Shea butter',
    feature: 'nkuto-glo-350g',
    picks: ['nkuto-glo-350g', 'nkuto-haven-luxe-shimmer', 'nkuto-haven-box'],
  },
  ama: {
    categories: ['Waakye', 'Rice meals', 'Drinks'],
    group: product => product.name.startsWith('Waakye') ? 'Waakye' : product.name === 'Water' ? 'Drinks' : 'Rice meals',
    picks: ['Waakye Gold Pack', 'Jollof With Grilled Chicken', 'Water'],
  },
  'sips-munchies': {
    categories: ['Juices', 'Yogurt', 'Brukina'],
    group: product => product.name.includes('Juice') ? 'Juices' : product.name.includes('Yogurt') ? 'Yogurt' : 'Brukina',
    picks: ['Tigernut Juice', 'Strawberry Yogurt', 'Brukina'],
  },
};
const params = new URLSearchParams(location.search);
let design = Object.hasOwn(designs, params.get('layout')) ? params.get('layout') : 'shelf';
let store = Object.hasOwn(brandSettings, params.get('store')) ? params.get('store') : 'skin-gourmet';
const baskets = new Map();
let category = '', query = '', sort = 'featured', availability = false, selected = null, phase = 'browse';
const root = document.querySelector('#catalog-preview');
const main = h('main', {id:'storefront', tabIndex:-1});
const chrome = h('header.preview-bar');
const announcement = h('div.sr-only', {role:'status'});
const modal = h('dialog.product-dialog', {'aria-labelledby':'product-title'});
const skip = h('a.skip-link', {href:'#storefront'}, 'Skip to shop');
root.append(skip, chrome, main, announcement, modal);

const price = value => value === null ? 'Price coming soon' : new Intl.NumberFormat('en-GH', {
  style:'currency', currency:'GHS', currencyDisplay:'narrowSymbol', maximumFractionDigits:0,
}).format(value).replace('GH₵', '₵');
const productPrice = product => (product.sourceOnly ? 'From ' : '') + price(product.price);
const keyOf = product => product.id ?? product.name;
const brand = () => accraBrands[store];
const canAdd = product => product.price !== null && !product.unavailable && !product.sourceOnly;
const stockText = product => product.unavailable ? 'Sold out' : product.sourceOnly ? 'Options on source menu' : '';
const media = product => product.images ?? (product.photo ? [product.photo] : []);
const intro = product => nkutoProductDetails[product.id] ?? product.unit;
const basket = () => {
  if (!baskets.has(store)) baskets.set(store, new Map());
  return baskets.get(store);
};
const lines = () => brand().catalog.filter(product => basket().has(keyOf(product)));
const itemCount = () => [...basket().values()].reduce((a, b) => a + b, 0);
const total = () => lines().reduce((sum, product) => sum + product.price * basket().get(keyOf(product)), 0);
const image = (product, classes = '', loading = 'lazy') => {
  const src = media(product)[0];
  return src ? h('img', {loading, decoding:'async', src:catalogThumbnail(src), alt:'', className:classes}) :
    h('div.product-placeholder', {className:'product-placeholder ' + classes}, h('span', brandSettings[store].group(product)));
};
const button = (label, fn, classes = '', attrs = {}) => h('button', {type:'button', className:classes, onclick:fn, ...attrs}, label);
const add = product => {
  if (!canAdd(product)) return;
  const id = keyOf(product), quantity = basket().get(id) ?? 0;
  if (quantity >= 20) { announcement.textContent = 'Maximum of 20 per item.'; return; }
  basket().set(id, quantity + 1);
  announcement.textContent = product.name + ' added. ' + itemCount() + ' in basket.';
  updateBasketControls();
};
const updateBasketControls = () => {
  for (const el of root.querySelectorAll('[data-basket]')) {
    el.textContent = itemCount() ? `Basket (${itemCount()}) · ${price(total())}` : 'Basket (0)';
    el.disabled = !itemCount();
  }
  const count = root.querySelector('.basket-context');
  if (count) count.textContent = itemCount() ? 'Review quantities before placing a practice order.' : 'Explore the catalog and add something to try checkout.';
};
const basketButton = () => button('Basket (0)', () => {
  if (modal.open) modal.close();
  gotoPhase('basket');
}, 'primary', {'data-basket':''});

function updateUrl() {
  const url = new URL(location.href);
  url.searchParams.set('layout', design);
  url.searchParams.set('store', store);
  history.replaceState(null, '', url);
}
function resetBrowse() {
  category = ''; query = ''; sort = 'featured'; availability = false; selected = null; phase = 'browse';
}
function renderChrome() {
  const storeMenu = h('select', {'aria-label':'Store', onchange:event => {
    store = event.target.value; resetBrowse(); updateUrl(); render();
  }}, Object.entries(accraBrands).map(([id, info]) => h('option', {value:id, selected:id===store}, info.name)));
  chrome.replaceChildren(
    h('div.preview-identity', h('a', {href:'./'}, h('img', {src:tradeCityMark,alt:'',width:27,height:27}), 'TradeCity'), h('span', 'Catalog previews')),
    h('nav.layout-switch', {'aria-label':'Catalog layout'}, Object.entries(designs).map(([id, name]) =>
      button(name, event => {
        if (design === id) return;
        chrome.querySelector('.layout-switch [aria-pressed="true"]').setAttribute('aria-pressed','false');
        event.currentTarget.setAttribute('aria-pressed','true');
        design = id; phase = 'browse'; updateUrl(); render();
      }, '', {'aria-pressed':String(id===design)}))),
    storeMenu,
  );
}
function filtered() {
  const group = brandSettings[store].group;
  const terms = query.trim().toLocaleLowerCase('en').split(/\s+/).filter(Boolean);
  const products = brand().catalog.filter(product => {
    const description = [product.name, product.unit, group(product), intro(product)].join(' ').toLocaleLowerCase('en');
    return (!category || group(product) === category) && (!availability || canAdd(product)) &&
      terms.every(term => description.includes(term));
  });
  if (sort === 'name') return products.sort((a,b) => a.name.localeCompare(b.name, 'en'));
  if (sort === 'low' || sort === 'high') return products.sort((a,b) => {
    if (a.price === null || b.price === null) return Number(a.price === null) - Number(b.price === null);
    return sort === 'low' ? a.price-b.price : b.price-a.price;
  });
  return products;
}
function gotoPhase(next) {
  phase = next; render(); main.focus(); window.scrollTo(0,0);
}
function productDialog(product) {
  const photos = media(product);
  const title = h('h2', {id:'product-title'}, product.name);
  const imageView = photos.length ? h('img.product-main-image', {src:catalogImage(photos[0]), alt:product.name}) : image(product);
  const gallery = h('div.detail-gallery', imageView);
  if (photos.length > 1) {
    const thumbnails = h('div.detail-thumbs', photos.map((src,index) =>
      button(h('img', {loading:'lazy', decoding:'async', src:catalogThumbnail(src), alt:''}), event => {
        imageView.src = catalogImage(src);
        gallery.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed','false');
        event.currentTarget.setAttribute('aria-pressed','true');
      }, '', {'aria-label':`Photo ${index+1} of ${photos.length}`,'aria-pressed':String(index===0)})));
    gallery.append(thumbnails);
  }
  modal.replaceChildren(
    h('div.detail-top', h('span', brand().name), button('×', () => modal.close(), 'icon', {'aria-label':'Close product'})),
    h('div.product-detail', gallery, h('div.detail-info',
      h('p.category-text', brandSettings[store].group(product)), title, h('p', product.unit),
      h('p.detail-price', productPrice(product)),
      nkutoProductDetails[product.id] ? h('p.clerk-note', intro(product)) : null,
      listenButton(product), stockText(product) ? h('p.stock', stockText(product)) : null,
      canAdd(product) ? h('div.detail-actions', button('Add to basket', () => add(product), 'primary')) : null,
    )),
    h('footer.detail-footer', basketButton()),
  );
  updateBasketControls();
  modal.showModal();
}
let audio = null;
function stopVoice() { audio?.pause(); audio = null; }
modal.addEventListener('close', stopVoice);
function listenButton(product) {
  const text = nkutoProductDetails[product.id];
  const file = text && soundManifest.clips[talkId(text, 'm', 'nkuto')]?.files[0];
  if (!file || !voiceFiles['./assets/sound/' + file]) return null;
  return button('Hear Nhyira', async event => {
    const trigger = event.currentTarget;
    if (audio && !audio.paused) {
      stopVoice(); trigger.textContent = 'Hear Nhyira'; return;
    }
    trigger.disabled = true;
    try {
      audio = new Audio(voiceFiles['./assets/sound/' + file]);
      audio.onended = () => { trigger.textContent = 'Hear Nhyira'; };
      await audio.play();
      trigger.textContent = 'Pause Nhyira';
    } catch { announcement.textContent = 'Audio is unavailable. The clerk’s reply is shown above.'; }
    finally { trigger.disabled = false; }
  }, 'listen');
}
function tile(product) {
  const id = keyOf(product);
  return h('article.product-tile', {dataset:{product:id}},
    button(image(product), () => productDialog(product), 'product-image', {'aria-label':'Details for '+product.name}),
    h('div.tile-copy', h('p.category-text', brandSettings[store].group(product)),
      h('h3', button(product.name, () => productDialog(product), 'text-button')),
      h('p.tile-unit', product.unit),
      h('div.tile-bottom',
        h('div', h('strong', productPrice(product)),
          stockText(product) ? h('small.stock', stockText(product)) : null),
        canAdd(product) ? button('+', () => add(product), 'quick-add', {'aria-label':'Add '+product.name}) : null,
      ),
    ),
  );
}
function shelf(products) {
  const grid = items => h('div.shelf-grid', items.map(product => tile(product)));
  if (category || query.trim() || sort !== 'featured') return grid(products);
  const settings = brandSettings[store];
  return h('div.shelf-groups', settings.categories.map(name => {
    const items = products.filter(product => settings.group(product) === name);
    return items.length ? h('section.shelf-group', h('h2',name), grid(items)) : null;
  }));
}
function directory(products) {
  const product = products.find(item => keyOf(item) === selected) ?? products[0];
  selected = keyOf(product);
  const entries = h('div.index-list', {role:'list', 'aria-label':'Products'});
  for (const item of products) {
    const id = keyOf(item);
    entries.append(h('div.index-entry', {role:'listitem'},
      button([image(item), h('span.index-item', h('strong',item.name),h('small',item.unit)),
        h('span.index-price', productPrice(item), stockText(item) ? h('small.stock',stockText(item)) : null)], () => {
        selected = id;
        if (matchMedia('(max-width: 730px)').matches) productDialog(item);
        else redrawResults(id);
      }, 'index-row', {'aria-pressed':String(id===selected),'data-index-item':id})));
  }
  return h('div.shop-index', entries,
    h('article.index-detail', image(product, '', 'eager'), h('div',
      h('p.category-text', brandSettings[store].group(product)),
      h('h3', product.name), h('p', intro(product)), h('p.detail-price', productPrice(product)),
      h('div.detail-actions', canAdd(product) ? button('Add to basket', () => add(product), 'primary') : null,
        button('Product details', () => productDialog(product), 'secondary')),
    )),
  );
}
function kiosk(products) {
  if (kioskLobby()) {
    const settings = brandSettings[store];
    const featured = [...new Set([
      ...settings.picks.map(id => products.find(product => keyOf(product) === id && canAdd(product))),
      ...products.filter(canAdd),
    ].filter(Boolean))].slice(0, 4);
    return h('div.kiosk-lobby-content', h('section.kiosk-start', h('h2', 'Shop by category'), h('div.kiosk-categories', settings.categories.map((name, index) => {
      const product = products.find(item => keyOf(item) === settings.picks[index]) ?? products.find(item => settings.group(item) === name);
      const count = products.filter(item => settings.group(item) === name).length;
      return button([image(product, '', 'eager'), h('span.kiosk-category-copy', h('strong', name), h('span', `${count} products`))], () => setCategory(name), 'kiosk-category');
    }))), h('section.kiosk-featured', h('h2', 'Featured products'),
      h('div.kiosk-products', (featured.length ? featured : products.slice(0, 4)).map(product => tile(product)))));
  }
  return h('div.kiosk-products', products.map(product => tile(product)));
}
function kioskLobby() { return design === 'kiosk' && !query.trim() && !category && !availability && sort === 'featured'; }
let results, count, tools;
function redrawResults(focus) {
  const products = filtered();
  tools.classList.toggle('kiosk-lobby', kioskLobby());
  count.hidden = kioskLobby();
  count.textContent = products.length === 1 ? '1 product' : `${products.length} products`;
  const content = products.length ? (design === 'index' ? directory(products) : design === 'kiosk' ? kiosk(products) : shelf(products)) :
    h('div.empty', h('h3','No products match'), h('p','Try a different search or clear your filters.'),
      button('Clear filters', () => {
        category=''; query=''; availability=false; sort='featured'; renderBrowseTools(); redrawResults();
        tools.querySelector('input').focus();
      }, 'secondary'));
  results.replaceChildren(content);
  if (focus) Array.from(results.querySelectorAll('[data-index-item]')).find(el => el.dataset.indexItem === focus)?.focus();
}
function setCategory(name) {
  category = name; selected = null;
  renderBrowseTools(); redrawResults();
  const next = kioskLobby() ? results.querySelector('button') : [...tools.querySelectorAll('.category-button')].find(el => el.dataset.category === name);
  next?.focus({preventScroll:true});
}
function renderBrowseTools() {
  const categories = brandSettings[store].categories;
  const search = h('input', {type:'search', placeholder:'Search products', 'aria-label':'Search products', value:query,
    oninput:event => { query = event.currentTarget.value; redrawResults(); }});
  const order = h('select', {'aria-label':'Sort products', onchange:event => {sort=event.target.value;redrawResults();}},
    Object.entries(sortOptions).map(([id,label]) => h('option',{value:id,selected:sort===id},label)));
  const filter = h('input', {type:'checkbox', checked:availability, onchange:event => {availability=event.target.checked;redrawResults();}});
  tools.replaceChildren(h('div.category-nav', {'aria-label':'Categories'},
    ['', ...categories].map(name => button(name || 'All products', () => setCategory(name),
      'category-button', {'aria-pressed':String(name===category),'data-category':name}))),
    h('div.browse-controls', search, order, h('label.stock-filter',filter,'Available now')),
  );
}
function brandMark() {
  const {logo,logoWide}=brand();
  return logo ? h('img.brand-mark', {src:brandImage(logo), alt:'','data-wide':logoWide}) : null;
}
function renderBrowse() {
  const info = brand();
  const featured = info.catalog.find(product => keyOf(product) === (brandSettings[store].feature ?? brandSettings[store].picks[0]));
  const introCopy = h('div.shop-intro', brandMark(), h('h1',info.name), h('p',info.category));
  let header;
  if (design === 'shelf') header = h('header.shop-header.shelf-header', introCopy,
    button([image(featured, '', 'eager'), h('span', featured.name)], () => productDialog(featured), 'shelf-feature', {'aria-label':'Details for '+featured.name}));
  if (design === 'index') header = h('header.shop-header.index-header', introCopy);
  if (design === 'kiosk') header = h('header.shop-header.kiosk-header', introCopy);
  tools = h('div.catalog-tools');
  results = h('div.results');
  count = h('p.result-count', {role:'status'});
  main.replaceChildren(header, h('section.browse', {'aria-label':'Browse products'}, tools, count, results),
    h('footer.basket-bar', h('div', h('strong','Practice ordering'), h('small.basket-context')), basketButton()));
  renderBrowseTools(); redrawResults(); updateBasketControls();
}
function renderBasket() {
  const products = lines();
  main.replaceChildren(
    h('header.order-head', button('Back to products', () => gotoPhase('browse'), 'secondary'), h('h1','Your basket'), h('p',brand().name)),
    h('div.order-body',
      products.length ? h('ul.order-list', products.map(product => {
        const id = keyOf(product), quantity = basket().get(id);
        const change = amount => {
          const next = basket().get(id) + amount;
          if (next) basket().set(id, next); else basket().delete(id);
          renderBasket();
          const controls = [...main.querySelectorAll('[data-basket-item]')];
          const same = controls.find(el => el.dataset.basketItem === id);
          (same?.querySelector(amount > 0 ? '.increase:not(:disabled)' : '.decrease') ?? controls[0]?.querySelector('button') ?? main.querySelector('.order-head button'))?.focus();
        };
        return h('li', {dataset:{basketItem:id}}, image(product), h('div',h('strong',product.name),h('small',price(product.price)+' each')),
          h('div.quantity-editor',
            button('−',()=>change(-1),'decrease',{'aria-label':'Remove one '+product.name}),
            h('span',quantity),button('+',()=>change(1),'increase',{'aria-label':'Add one '+product.name,disabled:quantity>=20})),
          h('strong.line-total',price(product.price * quantity)));
      })) : h('p.empty','Your basket is empty.'),
      h('aside.order-summary', h('h2','Order summary'), h('p','Counter pickup'), h('div',h('strong','Total'),h('strong',price(total()))),
        h('p','This is a practice order. No payment is taken.'),
        button('Place practice order', () => { basket().clear(); gotoPhase('receipt'); }, 'primary', {disabled:!products.length})),
    ),
  );
}
function render() {
  applyShopIdentity(document.body, shopIdentity({id:store}));
  document.body.dataset.layout = design;
  document.body.dataset.store = store;
  if (!chrome.childElementCount) renderChrome();
  if (phase === 'basket') { renderBasket(); return; }
  if (phase === 'receipt') {
    main.replaceChildren(h('section.receipt', h('h1','Practice order placed'), h('p', `You’ve completed counter pickup checkout at ${brand().name}.`),
      button('Back to products', () => gotoPhase('browse'), 'primary')));
    return;
  }
  renderBrowse();
}

render();
