import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import serviceRoutes from './routes/serviceRoutes.js';
import featureRoutes from './routes/featureRoutes.js';
import incidentRoutes from './routes/incidentRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  const allowedOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
  app.use(
    cors({
      origin: allowedOrigin,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
    })
  );

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      data: {
        service: 'servicemap0-api',
        status: 'ok',
        dbState: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/services', serviceRoutes);
  app.use('/api/features', featureRoutes);
  app.use('/api/incidents', incidentRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
