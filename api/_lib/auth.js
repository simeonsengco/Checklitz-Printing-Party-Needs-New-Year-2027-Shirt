import crypto from 'node:crypto';

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'sengcosimeon1106@gmail.com').trim();
const ADMIN_PASSWORD = (process.env.ADMIN_PASSWORD || '').trim();
export const SESSION_TTL_MS = 60 * 60 * 1000;

function deriveSecret() {
  const explicit = (process.env.ADMIN_SESSION_SECRET || '').trim();
  if (explicit) return explicit;
  if (ADMIN_PASSWORD) {
    return crypto.createHash('sha256').update(`${ADMIN_PASSWORD}::checklitz`).digest('hex');
  }
  return 'checklitz-fallback-secret';
}

const SESSION_SECRET = deriveSecret();

function scryptHash(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

export function timingSafeEq(a, b) {
  const ba = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

export function isAdminConfigured() {
  return Boolean(ADMIN_PASSWORD);
}

export function verifyAdminCredentials(email, password) {
  if (!ADMIN_PASSWORD) return false;
  if ((email || '').trim().toLowerCase() !== ADMIN_EMAIL.toLowerCase()) return false;
  const salt = crypto.createHash('sha256').update(`checklitz::${ADMIN_EMAIL}`).digest('hex');
  return timingSafeEq(scryptHash(password || '', salt), scryptHash(ADMIN_PASSWORD, salt));
}

export function hmac(payload) {
  return crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
}

export function issueSession(email) {
  const exp = Date.now() + SESSION_TTL_MS;
  const payload = { email, exp, jti: crypto.randomBytes(16).toString('hex') };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return { token: `${body}.${hmac(body)}`, email, expiresAt: exp };
}

export function readBearerToken(req) {
  const match = (req.headers?.authorization || '').match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : null;
}

export function verifySessionToken(token) {
  if (!token) return { ok: false, error: 'Missing Bearer token.' };
  if (!token.includes('.')) return { ok: false, error: 'Invalid or revoked session.' };
  const parts = token.split('.');
  if (parts.length !== 2 || !timingSafeEq(parts[1], hmac(parts[0]))) {
    return { ok: false, error: 'Invalid or revoked session.' };
  }
  let payload;
  try {
    payload = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
  } catch {
    return { ok: false, error: 'Invalid session.' };
  }
  if (!payload || typeof payload.exp !== 'number' || payload.exp < Date.now()) {
    return { ok: false, error: 'Session expired.' };
  }
  return { ok: true, email: payload.email };
}

export function requireAdmin(req, res) {
  const token = readBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Missing Bearer token.' });
    return null;
  }
  const result = verifySessionToken(token);
  if (!result.ok) {
    res.status(401).json({ error: result.error === 'Missing Bearer token.' ? 'Invalid or revoked session.' : result.error });
    return null;
  }
  return { email: result.email };
}
