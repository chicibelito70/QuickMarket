import dotenv from 'dotenv';
import { supabase } from './lib/supabase';

import salesRoutes from './routes/salesRoutes';
import employeesRoutes from './routes/employeesRoutes';
import cashRoutes from './routes/cashRoutes';
import purchasesRoutes from './routes/purchasesRoutes';

dotenv.config();

import { EnvValidationError, getEnv } from './config/env';
import { logger } from './lib/logger';

const start = async () => {
  let env;
  try {
    env = getEnv();
  } catch (err) {
    if (err instanceof EnvValidationError) {
      logger.fatal(err.message);
      logger.fatal('Revisa backend/.env (usa backend/.env.example como guía).');
    } else {
      logger.fatal({ err }, 'Error al leer la configuración');
    }
    process.exit(1);
  }
// Routes
app.use('/api/sales', salesRoutes);
app.use('/api/employees', employeesRoutes);
app.use('/api/cash', cashRoutes);
app.use('/api/purchases', purchasesRoutes);

  // Se importa después de validar el entorno: el cliente de Supabase lo necesita.
  const { createApp } = await import('./app');

  createApp().listen(env.PORT, '0.0.0.0', () => {
    logger.info(`🚀 QuickMarket Backend running at http://0.0.0.0:${env.PORT}`);
  });
};

process.on('unhandledRejection', (reason) => {
  logger.error({ err: reason }, 'Unhandled promise rejection');
// Global error handler to avoid exposing internal server details
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  const isProduction = process.env.NODE_ENV === 'production';
  console.error('Unhandled Server Error:', isProduction ? err.message : err);

  res.status(err.status || 500).json({
    error: 'Ocurrió un error en el servidor.',
    message: isProduction ? undefined : err.message,
  });
});

start();
