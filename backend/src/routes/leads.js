import { Router } from 'express';
import pool from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { parseCsv } from '../utils/csv.js';

const router = Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_SOURCES = ['manual', 'csv', 'api'];

function validateLeadBody({ name, email, company }) {
  const errors = [];

  if (!name?.trim()) {
    errors.push('El nombre es obligatorio');
  }

  if (!email?.trim() || !EMAIL_REGEX.test(email.trim())) {
    errors.push('Email inválido');
  }

  if (!company?.trim()) {
    errors.push('La empresa es obligatoria');
  }

  return errors;
}

function normalizeChatHistory(chatHistory) {
  if (!Array.isArray(chatHistory)) {
    return [];
  }
  return chatHistory
    .filter((message) => typeof message === 'string' && message.trim().length > 0)
    .slice(-5);
}

router.use(requireAuth);

router.get('/', async (req, res) => {
  const { company, source } = req.query;
  const conditions = ['user_id = $1'];
  const values = [req.user.id];

  if (company) {
    values.push(`%${company}%`);
    conditions.push(`company ILIKE $${values.length}`);
  }

  if (source) {
    values.push(source);
    conditions.push(`source = $${values.length}`);
  }

  const result = await pool.query(
    `SELECT id, name, email, phone, company, chat_history, raw_data, source, created_at, updated_at
     FROM leads
     WHERE ${conditions.join(' AND ')}
     ORDER BY created_at DESC`,
    values,
  );

  return res.json({ leads: result.rows });
});

router.post('/', async (req, res) => {
  const { name, email, phone, company, chat_history: chatHistory } = req.body;
  const errors = validateLeadBody({ name, email, company });

  if (errors.length > 0) {
    return res.status(400).json({ error: errors.join('. ') });
  }

  const result = await pool.query(
    `INSERT INTO leads (user_id, name, email, phone, company, chat_history, source)
     VALUES ($1, $2, $3, $4, $5, $6, 'manual')
     RETURNING id, name, email, phone, company, chat_history, raw_data, source, created_at, updated_at`,
    [
      req.user.id,
      name.trim(),
      email.trim().toLowerCase(),
      phone?.trim() || null,
      company.trim(),
      JSON.stringify(normalizeChatHistory(chatHistory)),
    ],
  );

  return res.status(201).json({ lead: result.rows[0] });
});

router.post('/bulk', async (req, res) => {
  const { csv } = req.body;

  if (!csv?.trim()) {
    return res.status(400).json({ error: 'El contenido CSV es obligatorio' });
  }

  const rows = parseCsv(csv);
  const inserted = [];
  const skipped = [];

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i];
      const errors = validateLeadBody(row);

      if (errors.length > 0) {
        skipped.push({ row: i + 2, errors });
        continue;
      }

      const chatHistory = row.chat_history
        ? row.chat_history.split('|').map((message) => message.trim())
        : [];

      const result = await client.query(
        `INSERT INTO leads (user_id, name, email, phone, company, chat_history, source)
         VALUES ($1, $2, $3, $4, $5, $6, 'csv')
         RETURNING id, name, email, phone, company, chat_history, raw_data, source, created_at, updated_at`,
        [
          req.user.id,
          row.name.trim(),
          row.email.trim().toLowerCase(),
          row.phone?.trim() || null,
          row.company.trim(),
          JSON.stringify(normalizeChatHistory(chatHistory)),
        ],
      );

      inserted.push(result.rows[0]);
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Bulk leads error:', error);
    return res.status(500).json({ error: 'Error al cargar los leads del CSV' });
  } finally {
    client.release();
  }

  return res.status(201).json({
    message: `${inserted.length} leads cargados, ${skipped.length} omitidos`,
    leads: inserted,
    skipped,
  });
});

router.put('/:id', async (req, res) => {
  const { name, email, phone, company, chat_history: chatHistory } = req.body;
  const errors = validateLeadBody({ name, email, company });

  if (errors.length > 0) {
    return res.status(400).json({ error: errors.join('. ') });
  }

  const result = await pool.query(
    `UPDATE leads
     SET name = $1, email = $2, phone = $3, company = $4, chat_history = $5, updated_at = NOW()
     WHERE id = $6 AND user_id = $7
     RETURNING id, name, email, phone, company, chat_history, raw_data, source, created_at, updated_at`,
    [
      name.trim(),
      email.trim().toLowerCase(),
      phone?.trim() || null,
      company.trim(),
      JSON.stringify(normalizeChatHistory(chatHistory)),
      req.params.id,
      req.user.id,
    ],
  );

  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Lead no encontrado' });
  }

  return res.json({ lead: result.rows[0] });
});

router.delete('/:id', async (req, res) => {
  const result = await pool.query(
    'DELETE FROM leads WHERE id = $1 AND user_id = $2 RETURNING id',
    [req.params.id, req.user.id],
  );

  if (result.rows.length === 0) {
    return res.status(404).json({ error: 'Lead no encontrado' });
  }

  return res.json({ message: 'Lead eliminado correctamente' });
});

export default router;
