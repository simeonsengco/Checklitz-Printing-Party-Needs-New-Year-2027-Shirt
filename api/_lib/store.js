import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = '/tmp/checklitz';
export const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');
export const OVERRIDES_FILE = path.join(DATA_DIR, 'products.json');
export const DESIGNS_FILE = path.join(DATA_DIR, 'designs.json');

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

export function readJson(file, fallback) {
  try {
    if (!fs.existsSync(file)) return fallback;
    const raw = fs.readFileSync(file, 'utf8');
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeJson(file, data) {
  ensureDir();
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
}

export function readOrders() {
  const orders = readJson(ORDERS_FILE, []);
  return Array.isArray(orders) ? orders : [];
}

export function writeOrders(orders) {
  writeJson(ORDERS_FILE, orders);
}

export function readOverrides() {
  const overrides = readJson(OVERRIDES_FILE, []);
  return Array.isArray(overrides) ? overrides : [];
}

export function writeOverrides(overrides) {
  writeJson(OVERRIDES_FILE, overrides);
}

export function readDesigns() {
  const designs = readJson(DESIGNS_FILE, []);
  return Array.isArray(designs) ? designs : [];
}

export function writeDesigns(designs) {
  writeJson(DESIGNS_FILE, designs);
}

export function sanitizeOrder(order) {
  const { paymentProofBase64: _proof, ...rest } = order;
  return {
    ...rest,
    customer: rest.customer
      ? { ...rest.customer, paymentProofBase64: undefined }
      : undefined,
  };
}
