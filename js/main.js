import {
  DEFAULT_COLOR_ID,
  PRODUCTS as BASE_PRODUCTS,
  getColorImages,
  getColorOption,
  getProductColorOptions,
} from './data.js';
import {
  calculateCartTotals,
  removeCartItem,
  updateCartItemQuantity,
  upsertCartItem,
} from './store.js';
import { getProducts, subscribeProducts } from './catalog.js';
import { initReveal, scrollToTop } from './dom.js';
import { mountNavbar } from './components/navbar.js';
import { mountFooter } from './components/footer.js';
import { mountCartDrawer } from './components/cart-drawer.js';
import { mountQuickView } from './components/quick-view.js';
import { mountSizeGuide } from './components/size-guide.js';
import { mountHome } from './views/home.js';
import { mountShop } from './views/shop.js';
import { mountCollection } from './views/collection.js';
import { mountProduct } from './views/product.js';
import { mountCheckout } from './views/checkout.js';
import { mountAbout } from './views/about.js';
import { mountContact } from './views/contact.js';
import { mountAdmin } from './views/admin.js';

const CART_STORAGE_KEY = 'checklitz_cart_v1';
const THEME_STORAGE_KEY = 'checklitz_theme';
const ORDERS_STORAGE_KEY = 'checklitz_orders_v1';

const ROUTE_HASHES = {
  home: '#/',
  shop: '#/shop',
  'collection-2027': '#/collection-2027',
  checkout: '#/checkout',
  about: '#/about',
  contact: '#/contact',
  admin: '#/admin',
};

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be unavailable in restricted contexts.
  }
}

function loadTheme() {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function parseHash() {
  let raw = '';
  try {
    raw = window.location.hash.replace(/^#\/?/, '').trim();
  } catch {
    raw = '';
  }
  if (!raw) return { route: 'home', productId: null, colorId: null };

  const [pathPart, queryPart = ''] = raw.split('?');
  const [first, ...rest] = pathPart.split('/');
  const second = rest.join('/');
  const params = new URLSearchParams(queryPart);
  const decode = (value) => {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  };

  if (first === 'product' && second) {
    return {
      route: 'product',
      productId: decode(second),
      colorId: params.get('color') || null,
    };
  }
  if (first === 'shop') return { route: 'shop', productId: null };
  if (first === 'collection-2027') return { route: 'collection-2027', productId: null };
  if (first === 'checkout') return { route: 'checkout', productId: null };
  if (first === 'about') return { route: 'about', productId: null };
  if (first === 'contact') return { route: 'contact', productId: null };
  if (first === 'admin') return { route: 'admin', productId: null };
  return { route: 'home', productId: null };
}

const state = {
  route: 'home',
  productId: null,
  colorId: null,
  products: getProducts(),
  cart: readJson(CART_STORAGE_KEY, []),
  orders: readJson(ORDERS_STORAGE_KEY, []),
  lastOrder: null,
  theme: loadTheme(),
  searchQuery: '',
};

const headerEl = document.getElementById('site-header');
const mainEl = document.getElementById('main');
const footerEl = document.getElementById('site-footer');
const overlaysEl = document.getElementById('overlays');

let currentView = null;
let navbar = null;
let drawer = null;
let quickView = null;
let sizeGuide = null;

function cartSummary() {
  return calculateCartTotals(state.cart, state.products);
}

function getProduct(id) {
  return state.products.find((product) => product.id === id) ?? null;
}

function persistCart() {
  writeJson(CART_STORAGE_KEY, state.cart);
}

function persistOrders() {
  writeJson(ORDERS_STORAGE_KEY, state.orders);
}

function updateCartUI() {
  navbar?.update();
  drawer?.update();
  if (state.route === 'checkout') currentView?.refresh?.();
}

function handleSelectProduct(id, colorId = null) {
  if (!id) return;
  state.lastOrder = null;
  const colorQuery =
    colorId && colorId !== DEFAULT_COLOR_ID
      ? `?color=${encodeURIComponent(colorId)}`
      : '';
  const target = `#/product/${encodeURIComponent(id)}${colorQuery}`;
  if (window.location.hash === target) {
    applyRoute(parseHash());
  } else {
    window.location.hash = target;
  }
}

const ctx = {
  state,
  navigate,
  openProduct: handleSelectProduct,
  openQuickView(id, colorId = DEFAULT_COLOR_ID) {
    quickView?.open(id, colorId);
  },
  quickAdd(product, size, colorId = DEFAULT_COLOR_ID) {
    state.cart = upsertCartItem(state.cart, product.id, size, 1, colorId);
    persistCart();
    updateCartUI();
  },
  addToCart(product, size, quantity = 1, colorId = DEFAULT_COLOR_ID) {
    state.cart = upsertCartItem(state.cart, product.id, size, quantity, colorId);
    persistCart();
    updateCartUI();
    drawer?.open();
  },
  buyNow(product, size, quantity, colorId = DEFAULT_COLOR_ID) {
    state.cart = upsertCartItem(state.cart, product.id, size, quantity, colorId);
    persistCart();
    state.lastOrder = null;
    drawer?.close();
    updateCartUI();
    navigate('checkout');
    scrollToTop();
  },
  updateQuantity(productId, size, nextQuantity, colorId = DEFAULT_COLOR_ID) {
    state.cart = updateCartItemQuantity(
      state.cart,
      productId,
      size,
      nextQuantity,
      colorId
    );
    persistCart();
    updateCartUI();
  },
  removeItem(productId, size, colorId = DEFAULT_COLOR_ID) {
    state.cart = removeCartItem(state.cart, productId, size, colorId);
    persistCart();
    updateCartUI();
  },
  cartSummary,
  getProduct,
  cartCount() {
    return cartSummary().itemsCount;
  },
  openCart() {
    drawer?.open();
  },
  openSizeGuide() {
    sizeGuide?.open();
  },
  toggleTheme() {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.classList.toggle('dark', state.theme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, state.theme);
    } catch {
      // ignore
    }
    navbar?.update();
  },
  setSearchQuery(query) {
    state.searchQuery = query;
  },
  searchSubmit(query) {
    state.searchQuery = query;
    if (state.route === 'shop' && currentView) {
      navbar?.update();
      currentView.refresh?.();
      scrollToTop();
    } else {
      navigate('shop');
    }
  },
  onCheckoutFromCart() {
    state.lastOrder = null;
    navigate('checkout');
  },
  onOrderComplete(receipt) {
    state.lastOrder = receipt;
    state.orders = [receipt, ...state.orders].slice(0, 500);
    persistOrders();
    state.cart = [];
    persistCart();
    updateCartUI();
    currentView?.refresh?.();
    scrollToTop();
  },
  updateLocalOrderStatus(orderNumber, status) {
    state.orders = state.orders.map((order) =>
      order.orderNumber === orderNumber ? { ...order, status } : order
    );
    persistOrders();
  },
};

function navigate(route) {
  if (route !== 'checkout') state.lastOrder = null;
  const hash = ROUTE_HASHES[route] ?? '#/';
  const same =
    window.location.hash === hash ||
    (route === 'home' && (window.location.hash === '' || window.location.hash === '#'));

  if (same) {
    if (state.route === 'checkout') currentView?.refresh?.();
    scrollToTop();
    return;
  }
  window.location.hash = hash;
}

function applyRoute(parsed) {
  if (parsed.route !== 'checkout') state.lastOrder = null;
  state.route = parsed.route;
  state.productId = parsed.productId ?? null;
  state.colorId = parsed.colorId ?? null;

  if (currentView?.destroy) currentView.destroy();
  currentView = null;

  switch (state.route) {
    case 'shop':
      currentView = mountShop(mainEl, ctx);
      break;
    case 'collection-2027':
      currentView = mountCollection(mainEl, ctx);
      break;
    case 'product':
      currentView = mountProduct(mainEl, ctx, state.productId, state.colorId);
      break;
    case 'checkout':
      currentView = mountCheckout(mainEl, ctx);
      break;
    case 'about':
      currentView = mountAbout(mainEl, ctx);
      break;
    case 'contact':
      currentView = mountContact(mainEl, ctx);
      break;
    case 'admin':
      currentView = mountAdmin(mainEl, ctx);
      break;
    case 'home':
    default:
      currentView = mountHome(mainEl, ctx);
      break;
  }

  navbar?.update();
  initReveal(mainEl);
  scrollToTop();
}

function handleHashChange() {
  applyRoute(parseHash());
}

document.documentElement.classList.toggle('dark', state.theme === 'dark');

navbar = mountNavbar(headerEl, ctx);
mountFooter(footerEl, ctx);
drawer = mountCartDrawer(overlaysEl, ctx);
quickView = mountQuickView(overlaysEl, ctx);
sizeGuide = mountSizeGuide(overlaysEl, ctx);

function handleCardColor(button) {
  const card = button.closest('.product-card');
  const product = getProduct(button.dataset.id);
  if (!card || !product) return;
  const colorId = button.dataset.cardColor;
  const color = getColorOption(product, colorId);
  const images = getColorImages(product, colorId);
  const frontImg = card.querySelector('.product-img-front');
  const backImg = card.querySelector('.product-img-back');

  if (frontImg && images[0]) {
    frontImg.src = images[0].src;
    frontImg.alt = `${product.name} — ${color.name} — ${images[0].label}`;
  }
  if (backImg && images[1]) {
    backImg.src = images[1].src;
    backImg.alt = `${product.name} — ${color.name} — ${images[1].label}`;
  }

  card.dataset.selectedColor = color.id;
  card.querySelectorAll('[data-card-color]').forEach((dot) => {
    const active = dot.dataset.cardColor === color.id;
    dot.classList.toggle('is-active', active);
    dot.setAttribute('aria-pressed', String(active));
  });

  const sub = card.querySelector('.product-sub');
  if (sub) {
    const colors = getProductColorOptions(product);
    sub.textContent = `${
      colors.length > 1 ? color.name : colors[0].name
    } · XS–2XL`;
  }
}

const addTimers = new WeakMap();
mainEl.addEventListener('click', (event) => {
  const cardColorButton = event.target.closest('[data-card-color]');
  if (cardColorButton) {
    handleCardColor(cardColorButton);
    return;
  }

  const button = event.target.closest('[data-action]');
  if (!button) return;
  const { action, id } = button.dataset;
  if (!id) return;
  const product = getProduct(id);
  if (!product) return;
  const card = button.closest('.product-card');
  const cardColorId = card?.dataset.selectedColor || DEFAULT_COLOR_ID;

  if (action === 'select-product') {
    handleSelectProduct(id, cardColorId);
    return;
  }
  if (action === 'quick-view') {
    quickView?.open(id, cardColorId);
    return;
  }
  if (action === 'quick-add') {
    if (product.soldOut) return;
    ctx.quickAdd(product, 'M', cardColorId);
    const label = button.querySelector('.add-label');
    if (label) label.textContent = 'Added (M)';
    button.classList.add('is-added');
    window.clearTimeout(addTimers.get(button));
    addTimers.set(
      button,
      window.setTimeout(() => {
        button.classList.remove('is-added');
        if (label) label.textContent = 'Add to Cart';
      }, 1200)
    );
  }
});

subscribeProducts(() => {
  state.products = getProducts();
  if (!state.products.length) state.products = [...BASE_PRODUCTS];
  navbar?.update();
  currentView?.refresh?.();
  drawer?.update();
  initReveal(mainEl);
});

window.addEventListener('hashchange', handleHashChange);
window.addEventListener('storage', (event) => {
  if (event.key === CART_STORAGE_KEY) {
    state.cart = readJson(CART_STORAGE_KEY, []);
    updateCartUI();
  } else if (event.key === ORDERS_STORAGE_KEY) {
    state.orders = readJson(ORDERS_STORAGE_KEY, []);
  } else if (event.key === THEME_STORAGE_KEY) {
    state.theme = loadTheme();
    document.documentElement.classList.toggle('dark', state.theme === 'dark');
    navbar?.update();
  }
});

applyRoute(parseHash());
