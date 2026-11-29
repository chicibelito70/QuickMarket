import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import salesRoutes from './routes/salesRoutes';
import employeesRoutes from './routes/employeesRoutes';
import cashRoutes from './routes/cashRoutes';
import purchasesRoutes from './routes/purchasesRoutes';
import { requestLogger } from './middleware/requestLogger';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';

/** Crea la app de Express sin abrir el puerto (así se puede probar con supertest). */
export const createApp = () => {
  const app = express();

  app.disable('x-powered-by');
  app.use(requestLogger);
  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: '100kb' }));

  app.get('/', (_req, res) => {
    res.send('QuickMarket API is running. Health check at /health');
  });

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.use('/api/sales', salesRoutes);
  app.use('/api/employees', employeesRoutes);
  app.use('/api/cash', cashRoutes);
  app.use('/api/purchases', purchasesRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
