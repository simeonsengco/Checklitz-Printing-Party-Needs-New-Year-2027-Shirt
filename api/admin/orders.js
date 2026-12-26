import { requireAdmin } from '../_lib/auth.js';
import { readOrders, sanitizeOrder, writeOrders } from '../_lib/store.js';

const VALID_STATUSES = ['pending', 'paid', 'shipped', 'completed', 'cancelled'];

export default function handler(req, res) {
  try {
    const verified = requireAdmin(req, res);
    if (!verified) return;

    const orders = readOrders();

    if (req.method === 'GET') {
      const statusFilter = req.query?.status;
      const methodFilter = req.query?.method;
      const search = req.query?.search || '';
      let filtered = orders;
      if (statusFilter) filtered = filtered.filter((o) => o.status === statusFilter);
      if (methodFilter) {
        filtered = filtered.filter((o) => o.customer?.paymentMethod === methodFilter);
      }
      if (search) {
        const q = String(search).toLowerCase();
        filtered = filtered.filter((o) => {
          const c = o?.customer;
          return [
            o.orderNumber,
            c?.fullName,
            c?.contactNumber,
            c?.referenceNumber,
            c?.email,
            c?.ewalletAccountName,
            c?.bankAccountName,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
            .includes(q);
        });
      }
      return res.json(filtered.map(sanitizeOrder));
    }

    if (req.method === 'POST') {
      const { orderNumber, status } = req.body || {};
      if (!orderNumber || !status || !VALID_STATUSES.includes(status)) {
        return res.status(400).json({ error: 'orderNumber and valid status required.' });
      }
      const idx = orders.findIndex((o) => o.orderNumber === orderNumber);
      if (idx === -1) return res.status(404).json({ error: 'Order not found.' });
      orders[idx] = { ...orders[idx], status };
      writeOrders(orders);
      return res.json({ success: true });
    }

    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (e) {
    return res.status(500).json({ error: 'Internal server error: ' + (e?.message || 'unknown') });
  }
}

export const config = { api: { bodyParser: true } };
