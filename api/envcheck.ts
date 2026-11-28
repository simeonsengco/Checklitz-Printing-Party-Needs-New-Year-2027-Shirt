export default function handler(req: any, res: any) {
  const keys = Object.keys(process.env).filter((k) => k.startsWith('ADMIN_') || k === 'NODE_ENV');
  return res.status(200).json({ keys, adminEmail: process.env.ADMIN_EMAIL, adminPassLen: (process.env.ADMIN_PASSWORD || '').length });
}
