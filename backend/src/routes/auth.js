import { Router } from 'express';
import bcrypt from 'bcryptjs';
import passport from '../passport/config.js';
import pool from '../config/db.js';
import {
  clearAuthCookie,
  sanitizeUser,
  setAuthCookie,
  signToken,
} from '../utils/jwt.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateRegisterBody({ email, password, name, company_name }) {
  const errors = [];

  if (!email?.trim() || !EMAIL_REGEX.test(email.trim())) {
    errors.push('Email inválido');
  }

  if (!password || password.length < 8) {
    errors.push('La contraseña debe tener al menos 8 caracteres');
  }

  if (!name?.trim()) {
    errors.push('El nombre es obligatorio');
  }

  if (!company_name?.trim()) {
    errors.push('El nombre de la empresa es obligatorio');
  }

  return errors;
}

router.post('/register', async (req, res) => {
  const { email, password, name, company_name } = req.body;
  const errors = validateRegisterBody({ email, password, name, company_name });

  if (errors.length > 0) {
    return res.status(400).json({ error: errors.join('. ') });
  }

  try {
    const normalizedEmail = email.toLowerCase().trim();
    const passwordHash = await bcrypt.hash(password, 12);

    const result = await pool.query(
      `INSERT INTO users (email, password_hash, name, company_name)
       VALUES ($1, $2, $3, $4)
       RETURNING id, email, name, company_name, avatar_url, created_at`,
      [normalizedEmail, passwordHash, name.trim(), company_name.trim()],
    );

    const user = result.rows[0];
    const token = signToken(user);
    setAuthCookie(res, token);

    return res.status(201).json({
      message: 'Usuario registrado correctamente',
      user: sanitizeUser(user),
      token,
    });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ error: 'El email ya está registrado' });
    }

    console.error('Register error:', error);
    return res.status(500).json({ error: 'Error al registrar usuario' });
  }
});

router.post('/login', (req, res, next) => {
  const { email, password } = req.body;

  if (!email?.trim() || !password) {
    return res.status(400).json({ error: 'Email y contraseña son obligatorios' });
  }

  passport.authenticate('local', { session: false }, (err, user, info) => {
    if (err) {
      console.error('Login error:', err);
      return res.status(500).json({ error: 'Error al iniciar sesión' });
    }

    if (!user) {
      return res.status(401).json({ error: info?.message || 'Credenciales inválidas' });
    }

    const token = signToken(user);
    setAuthCookie(res, token);

    return res.json({
      message: 'Sesión iniciada correctamente',
      user: sanitizeUser(user),
      token,
    });
  })(req, res, next);
});

router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  return res.json({ message: 'Sesión cerrada correctamente' });
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: sanitizeUser(req.user) });
});

export default router;
