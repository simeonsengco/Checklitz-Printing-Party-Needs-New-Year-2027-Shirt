import { readOrders, writeOrders } from './_lib/store.js';

const FREE_SHIPPING_THRESHOLD = 1500;
const STANDARD_SHIPPING_FEE = 50;
const DEFAULT_COLOR_ID = 'royal-blue';
const DEFAULT_COLOR_NAME = 'Royal Cobalt Blue';

function isImageHeader(buffer) {
  if (!buffer || buffer.length < 12) return false;
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
  if (buffer.subarray(0, 4).equals(png)) return true;
  const jpg = Buffer.from([0xff, 0xd8, 0xff]);
  if (buffer.subarray(0, 3).equals(jpg)) return true;
  const riff = Buffer.from([0x52, 0x49, 0x46, 0x46]);
  if (buffer.subarray(0, 4).equals(riff)) {
    const webp = Buffer.from([0x57, 0x45, 0x42, 0x50]);
    if (buffer.subarray(8, 12).equals(webp)) return true;
  }
  return false;
}

function parseDataUrl(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:(image\/(png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  return Buffer.from(match[3], 'base64');
}

function generateOrderNumber(existingOrders) {
  const taken = new Set(existingOrders.map((order) => order.orderNumber));
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = `CHK-2027-${Math.floor(1000 + Math.random() * 9000)}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `CHK-2027-${Date.now().toString().slice(-8)}`;
}

export default function handler(req, res) {
  try {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });

    const { cart, form, products, proofBase64 } = req.body || {};
    if (!Array.isArray(cart) || !form || !Array.isArray(products)) {
      return res.status(400).json({ error: 'cart, form, and products are required.' });
    }

    const productMap = new Map(products.filter(Boolean).map((p) => [p.id, p]));
    const validMethods = ['gcash', 'maya', 'cod', 'bank-transfer'];
    const method = validMethods.includes(form.paymentMethod) ? form.paymentMethod : undefined;
    if (!method) return res.status(400).json({ error: 'Invalid payment method.' });

    let itemsCount = 0;
    let subtotal = 0;
    const resolvedItems = [];
    for (const ci of cart) {
      const product = productMap.get(ci?.productId);
      if (!product) return res.status(400).json({ error: `Unknown product ${ci?.productId}.` });
      if (product.soldOut) return res.status(409).json({ error: `${product.name} is sold out.` });
      const colorId =
        typeof ci.colorId === 'string' && ci.colorId.trim()
          ? ci.colorId.trim()
          : DEFAULT_COLOR_ID;
      const colors = Array.isArray(product.colors) ? product.colors : [];
      const selectedColor = colors.find((color) => color && color.id === colorId);
      if (!selectedColor && !(colorId === DEFAULT_COLOR_ID && colors.length === 0)) {
        return res
          .status(400)
          .json({ error: `Invalid color ${colorId} for ${product.name}.` });
      }
      const colorName =
        selectedColor?.name || product.colorName || DEFAULT_COLOR_NAME;
      const qty = Math.min(99, Math.max(1, Math.floor(ci.quantity)));
      const lineTotal = product.price * qty;
      itemsCount += qty;
      subtotal += lineTotal;
      resolvedItems.push({
        product,
        size: ci.size,
        colorId,
        colorName,
        quantity: qty,
        lineTotal,
      });
    }
    if (itemsCount === 0) return res.status(400).json({ error: 'Cart is empty.' });

    const qualifiesForFreeShipping = subtotal >= FREE_SHIPPING_THRESHOLD;
    const shippingFee = qualifiesForFreeShipping ? 0 : STANDARD_SHIPPING_FEE;
    const total = subtotal + shippingFee;

    if (method !== 'cod') {
      const buf = parseDataUrl(proofBase64 ?? null);
      if (!buf) return res.status(400).json({ error: 'Payment proof is required (PNG/JPG/WEBP).' });
      if (!isImageHeader(buf)) {
        return res.status(400).json({ error: 'Invalid image format. Upload PNG, JPG, or WEBP.' });
      }
    }

    const existingOrders = readOrders();
    const orderNumber = generateOrderNumber(existingOrders);
    const order = {
      orderNumber,
      createdAt: new Date().toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' }),
      status: 'pending',
      customer: {
        ...form,
        paymentMethod: method,
        paymentProof: undefined,
        paymentProofBase64: method !== 'cod' ? proofBase64 ?? null : null,
      },
      items: resolvedItems,
      summary: {
        itemsCount,
        subtotal,
        shippingFee,
        total,
        freeShippingRemaining: qualifiesForFreeShipping ? 0 : FREE_SHIPPING_THRESHOLD - subtotal,
        qualifiesForFreeShipping,
      },
    };

    try {
      const nextOrders = [{ ...order, serverCreatedAt: new Date().toISOString() }, ...existingOrders];
      if (nextOrders.length > 2000) nextOrders.length = 2000;
      writeOrders(nextOrders);
    } catch {
      // Persist is best-effort; the order is still returned to the client.
    }

    return res.status(201).json({ orderNumber, order });
  } catch (e) {
    console.error('ORDERS POST ERROR:', e?.message, e?.stack);
    return res.status(500).json({ error: 'Internal server error: ' + (e?.message || 'unknown') });
  }
}

export const config = { api: { bodyParser: true } };
