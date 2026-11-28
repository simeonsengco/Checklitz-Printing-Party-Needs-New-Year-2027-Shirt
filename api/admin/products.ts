import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';

const DATA_DIR = '/tmp/checklitz';
const OVERRIDES_FILE = path.join(DATA_DIR, 'products.json');
const DESIGNS_FILE = path.join(DATA_DIR, 'designs.json');

const ADMIN_PASSWORD = (process.env.ADMIN_PASSWORD || '').trim();
const SESSION_SECRET = (process.env.ADMIN_SESSION_SECRET || (ADMIN_PASSWORD ? crypto.createHash('sha256').update(`${ADMIN_PASSWORD}::checklitz`).digest('hex') : 'checklitz-fallback-secret'));

function timingSafeEq(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}
function hmac(payload: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
}
function authenticateBearer(token: string): { email: string } | null {
  if (!token || token.indexOf('.') === -1) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  if (!timingSafeEq(parts[1], hmac(parts[0]))) return null;
  let payload: any;
  try { payload = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')); } catch { return null; }
  if (!payload || typeof payload.exp !== 'number' || payload.exp < Date.now()) return null;
  return { email: payload.email };
}

function ensureDir() { if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true }); }
function readJson<T>(file: string, fallback: T): T { try { if (!fs.existsSync(file)) return fallback; const raw = fs.readFileSync(file, 'utf8'); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; } }
function writeJson(file: string, data: unknown) { ensureDir(); fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8'); }

interface Override { id: string; price?: number; compareAtPrice?: number; tag?: string; soldOut?: boolean; }

export default function handler(req: VercelRequest & { body: any }, res: VercelResponse) {
  try {
    const m = (req.headers.authorization || '').match(/^Bearer\s+(.+)$/i);
    if (!m) return res.status(401).json({ error: 'Missing Bearer token.' });
    const verified = authenticateBearer(m[1]);
    if (!verified) return res.status(401).json({ error: 'Invalid or revoked session.' });

    const overrides = readJson<Override[]>(OVERRIDES_FILE, []) as Override[];

    if (req.method === 'GET') {
      return res.json(overrides);
    }
    if (req.method === 'PUT') {
      const { id, patch } = req.body || {};
      if (!id || !patch) return res.status(400).json({ error: 'id and patch required.' });
      const idx = overrides.findIndex((o) => o.id === id);
      if (idx === -1) {
        const newOv: Override = { id, ...patch };
        overrides.unshift(newOv);
        writeJson(OVERRIDES_FILE, overrides);
        return res.json({ success: true, product: newOv });
      }
      const updated = { ...overrides[idx], ...patch };
      overrides[idx] = updated;
      writeJson(OVERRIDES_FILE, overrides);
      return res.json({ success: true, product: updated });
    }
    if (req.method === 'POST') {
      // Create a brand-new design product.
      const design = req.body || {};
      if (!design.name || !design.description) {
        return res.status(400).json({ error: 'name and description required.' });
      }
      const id = design.id || `chk-design-${Date.now()}`;
      const slug = design.slug || String(design.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-+/g, '-').replace(/^-+|-+$/g, '');
      const productsDesign = {
        ...design,
        id,
        slug,
        price: typeof design.price === 'number' ? design.price : 350,
        soldOut: !!design.soldOut,
        images: Array.isArray(design.images) ? design.images : [],
      };
      const designs = readJson<Record<string, unknown>[]>(DESIGNS_FILE, []) as Record<string, unknown>[];
      const existsIdx = designs.findIndex((d) => (d as any).id === id);
      if (existsIdx !== -1) {
        designs[existsIdx] = productsDesign;
      } else {
        designs.unshift(productsDesign);
      }
      writeJson(DESIGNS_FILE, designs);
      return res.status(201).json({ success: true, product: productsDesign });
    }

    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (e: any) {
    return res.status(500).json({ error: 'Internal server error: ' + (e?.message || 'unknown') });
  }
}

export const config = { api: { bodyParser: true } };
