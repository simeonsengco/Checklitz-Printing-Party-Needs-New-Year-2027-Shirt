import crypto from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'sengcosimeon1106@gmail.com').trim();
const ADMIN_PASSWORD = (process.env.ADMIN_PASSWORD || '').trim();
const SESSION_TTL_MS = 60 * 60 * 1000;

function deriveSecret(): string {
  const explicit = (process.env.ADMIN_SESSION_SECRET || '').trim();
  if (explicit) return explicit;
  if (ADMIN_PASSWORD) return crypto.createHash('sha256').update(`${ADMIN_PASSWORD}::checklitz`).digest('hex');
  return 'checklitz-fallback-secret';
}
const SESSION_SECRET = deriveSecret();

function scryptHash(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}
function timingSafeEq(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}
function verifyAdminCredentials(email: string, password: string): boolean {
  if (!ADMIN_PASSWORD) return false;
  if ((email || '').trim().toLowerCase() !== ADMIN_EMAIL.toLowerCase()) return false;
  const salt = crypto.createHash('sha256').update(`checklitz::${ADMIN_EMAIL}`).digest('hex');
  return timingSafeEq(scryptHash(password || '', salt), scryptHash(ADMIN_PASSWORD, salt));
}

function hmac(payload: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
}
function issueSession(email: string): { token: string; email: string; expiresAt: number } {
  const exp = Date.now() + SESSION_TTL_MS;
  const payload = { email, exp, jti: crypto.randomBytes(16).toString('hex') };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return { token: `${body}.${hmac(body)}`, email, expiresAt: exp };
}

export default function handler(req: VercelRequest & { body: { action?: string; email?: string; password?: string } }, res: VercelResponse) {
  try {
    const { action, email, password } = req.body || {};
    if (action === 'login') {
      if (!ADMIN_PASSWORD) return res.status(503).json({ error: 'Admin not configured. Set ADMIN_PASSWORD env var.' });
      if (!verifyAdminCredentials(email || '', password || '')) return res.status(401).json({ error: 'Invalid email or password.' });
      const { token, expiresAt } = issueSession(email || '');
      return res.json({ token, email, expiresAt });
    }
    if (action === 'logout') {
      return res.json({ success: true });
    }
    if (action === 'status') {
      const m = (req.headers.authorization || '').match(/^Bearer\s+(.+)$/i);
      if (!m) return res.status(401).json({ error: 'Missing Bearer token.' });
      const parts = m[1].split('.');
      if (parts.length !== 2 || !timingSafeEq(parts[1], hmac(parts[0]))) {
        return res.status(401).json({ error: 'Invalid or revoked session.' });
      }
      let payload: any;
      try { payload = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')); } catch { return res.status(401).json({ error: 'Invalid session.' }); }
      if (!payload || typeof payload.exp !== 'number' || payload.exp < Date.now()) {
        return res.status(401).json({ error: 'Session expired.' });
      }
      return res.json({ email: payload.email });
    }
    res.status(400).json({ error: 'Unknown action.' });
  } catch (e: any) {
    return res.status(500).json({ error: 'Internal server error: ' + (e?.message || 'unknown') });
  }
}

export const config = { api: { bodyParser: true } };