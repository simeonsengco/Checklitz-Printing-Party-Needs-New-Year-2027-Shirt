import { PRODUCTS as BASE_PRODUCTS } from './data.js';

export const OVERRIDES_KEY = 'checklitz_product_overrides_v1';
export const DESIGNS_KEY = 'checklitz_designs_v1';

const listeners = new Set();

function readOverrides() {
  try {
    const raw = localStorage.getItem(OVERRIDES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function readDesigns() {
  try {
    const raw = localStorage.getItem(DESIGNS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function applyOverrides(base, overrides) {
  return base.map((product) => {
    const override = overrides[product.id];
    if (!override) return product;
    return {
      ...product,
      price: typeof override.price === 'number' ? override.price : product.price,
      compareAtPrice:
        typeof override.compareAtPrice === 'number'
          ? override.compareAtPrice
          : product.compareAtPrice,
      tag: typeof override.tag === 'string' ? override.tag : product.tag,
      soldOut:
        typeof override.soldOut === 'boolean'
          ? override.soldOut
          : product.soldOut ?? false,
    };
  });
}

export function getProducts() {
  const overrides = readOverrides();
  const designs = readDesigns();
  const overridden = applyOverrides(BASE_PRODUCTS, overrides);
  const knownIds = new Set(BASE_PRODUCTS.map((product) => product.id));
  const customDesigns = designs
    .filter((design) => design && !knownIds.has(design.id))
    .map((design) => ({ ...design, soldOut: design.soldOut ?? false }));
  return [...overridden, ...customDesigns];
}

export function subscribeProducts(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emitProductsChange() {
  for (const listener of listeners) listener();
}

export function updateProduct(id, updates) {
  const current = readOverrides();
  const next = { ...current, [id]: { ...current[id], ...updates } };
  localStorage.setItem(OVERRIDES_KEY, JSON.stringify(next));
  emitProductsChange();
}

export function addDesign(design) {
  const next = [design, ...readDesigns().filter((d) => d.id !== design.id)];
  localStorage.setItem(DESIGNS_KEY, JSON.stringify(next));
  emitProductsChange();
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === OVERRIDES_KEY || event.key === DESIGNS_KEY) {
      emitProductsChange();
    }
  });
}
