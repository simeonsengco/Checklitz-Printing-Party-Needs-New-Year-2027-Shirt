import { requireAdmin } from '../_lib/auth.js';
import { readDesigns, readOverrides, writeDesigns, writeOverrides } from '../_lib/store.js';

export default function handler(req, res) {
  try {
    const verified = requireAdmin(req, res);
    if (!verified) return;

    const overrides = readOverrides();

    if (req.method === 'GET') {
      return res.json(overrides);
    }

    if (req.method === 'PUT') {
      const { id, patch } = req.body || {};
      if (!id || !patch) return res.status(400).json({ error: 'id and patch required.' });
      const idx = overrides.findIndex((o) => o.id === id);
      if (idx === -1) {
        const newOverride = { id, ...patch };
        writeOverrides([newOverride, ...overrides]);
        return res.json({ success: true, product: newOverride });
      }
      const updated = { ...overrides[idx], ...patch };
      overrides[idx] = updated;
      writeOverrides(overrides);
      return res.json({ success: true, product: updated });
    }

    if (req.method === 'POST') {
      const design = req.body || {};
      if (!design.name || !design.description) {
        return res.status(400).json({ error: 'name and description required.' });
      }
      const id = design.id || `chk-design-${Date.now()}`;
      const slug =
        design.slug ||
        String(design.name)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/-+/g, '-')
          .replace(/^-+|-+$/g, '');
      const productDesign = {
        ...design,
        id,
        slug,
        price: typeof design.price === 'number' ? design.price : 350,
        soldOut: Boolean(design.soldOut),
        images: Array.isArray(design.images) ? design.images : [],
      };
      const designs = readDesigns();
      const existingIdx = designs.findIndex((d) => d.id === id);
      if (existingIdx !== -1) designs[existingIdx] = productDesign;
      else designs.unshift(productDesign);
      writeDesigns(designs);
      return res.status(201).json({ success: true, product: productDesign });
    }

    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (e) {
    return res.status(500).json({ error: 'Internal server error: ' + (e?.message || 'unknown') });
  }
}

export const config = { api: { bodyParser: true } };
