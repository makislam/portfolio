import { handle } from './_lattes-core.js';

// GET  /api/lattes?sort=best|new   the wall
// POST /api/lattes { name, image, parts }   save a latte
// DELETE /api/lattes?id=...   remove one (needs LATTE_ADMIN_TOKEN)
export default async function handler(req, res) {
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress;
  const { status, json } = await handle({
    method: req.method,
    query: req.query,
    body: req.body,
    ip,
    auth: req.headers.authorization,
  });
  res.setHeader('Cache-Control', req.method === 'GET' && status === 200 ? 's-maxage=10, stale-while-revalidate=60' : 'no-store');
  res.status(status).json(json);
}
