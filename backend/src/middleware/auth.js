import { getTokenFromRequest, verifyToken } from '../utils/jwt.js';
import pool from '../config/db.js';

export async function requireAuth(req, res, next) {
  try {
    const token = getTokenFromRequest(req);

    if (!token) {
      return res.status(401).json({ error: 'No autenticado' });
    }

    const payload = verifyToken(token);
    const result = await pool.query(
      'SELECT id, email, name, company_name, avatar_url, created_at FROM users WHERE id = $1',
      [payload.sub],
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Usuario no encontrado' });
    }

    req.user = result.rows[0];
    return next();
  } catch {
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }
}
