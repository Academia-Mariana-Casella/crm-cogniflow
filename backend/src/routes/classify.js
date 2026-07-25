import { Router } from 'express';
import pool from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { classifyLead } from '../services/classification.js';

const router = Router();

router.use(requireAuth);

router.post('/classify/single', async (req, res) => {
  const { lead_id: leadId } = req.body;

  if (!leadId) {
    return res.status(400).json({ error: 'lead_id es obligatorio' });
  }

  const leadResult = await pool.query(
    'SELECT id, name, company, chat_history FROM leads WHERE id = $1 AND user_id = $2',
    [leadId, req.user.id],
  );

  if (leadResult.rows.length === 0) {
    return res.status(404).json({ error: 'Lead no encontrado' });
  }

  let classification;
  try {
    classification = await classifyLead(leadResult.rows[0]);
  } catch (error) {
    console.error('Classification error:', error);
    return res.status(502).json({ error: 'Error al clasificar el lead con IA' });
  }

  const result = await pool.query(
    `INSERT INTO classifications (lead_id, user_id, temperature, confidence, reasoning, tokens_used, model_used)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, lead_id, temperature, confidence, reasoning, tokens_used, model_used, created_at`,
    [
      leadId,
      req.user.id,
      classification.temperature,
      classification.confidence,
      classification.reasoning,
      classification.tokensUsed,
      classification.modelUsed,
    ],
  );

  return res.status(201).json({ classification: result.rows[0] });
});

router.get('/classifications/:leadId', async (req, res) => {
  const result = await pool.query(
    `SELECT id, lead_id, temperature, confidence, reasoning, tokens_used, model_used, created_at
     FROM classifications
     WHERE lead_id = $1 AND user_id = $2
     ORDER BY created_at DESC`,
    [req.params.leadId, req.user.id],
  );

  return res.json({ classifications: result.rows });
});

export default router;
