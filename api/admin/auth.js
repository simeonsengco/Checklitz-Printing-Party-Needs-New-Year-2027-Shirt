import {
  isAdminConfigured,
  issueSession,
  readBearerToken,
  verifyAdminCredentials,
  verifySessionToken,
} from '../_lib/auth.js';

export default function handler(req, res) {
  try {
    const { action, email, password } = req.body || {};

    if (action === 'login') {
      if (!isAdminConfigured()) {
        return res.status(503).json({ error: 'Admin not configured. Set ADMIN_PASSWORD env var.' });
      }
      if (!verifyAdminCredentials(email || '', password || '')) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }
      const { token, expiresAt } = issueSession(email || '');
      return res.json({ token, email, expiresAt });
    }

    if (action === 'logout') {
      return res.json({ success: true });
    }

    if (action === 'status') {
      const token = readBearerToken(req);
      if (!token) return res.status(401).json({ error: 'Missing Bearer token.' });
      const result = verifySessionToken(token);
      if (!result.ok) return res.status(401).json({ error: result.error });
      return res.json({ email: result.email });
    }

    return res.status(400).json({ error: 'Unknown action.' });
  } catch (e) {
    return res.status(500).json({ error: 'Internal server error: ' + (e?.message || 'unknown') });
  }
}

export const config = { api: { bodyParser: true } };
