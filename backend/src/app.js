import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import './passport/config.js';
import authRoutes from './routes/auth.js';
import leadsRoutes from './routes/leads.js';
import classifyRoutes from './routes/classify.js';

dotenv.config();

const app = express();

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json());
app.use(cookieParser());

app.use((req, res, next) => {
  const start = Date.now();
  const originalJson = res.json.bind(res);

  res.json = (body) => {
    const elapsedMs = Date.now() - start;
    console.log(
      `[backend] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${elapsedMs}ms)`,
      JSON.stringify(body),
    );
    return originalJson(body);
  };

  next();
});



app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/auth', authRoutes);
app.use('/leads', leadsRoutes);
app.use('/', classifyRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

export default app;
