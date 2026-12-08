import dotenv from 'dotenv';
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

  // Se importa después de validar el entorno: el cliente de Supabase lo necesita.
  const { createApp } = await import('./app');

  const { parseOrigins } = await import('./config/security');
  const corsOrigins = parseOrigins(env.CORS_ORIGINS);
  if (corsOrigins.length === 0) {
    logger.warn('CORS_ORIGINS no está definida: se acepta cualquier origen (solo para desarrollo).');
  }

  createApp({ corsOrigins, trustProxy: env.TRUST_PROXY }).listen(env.PORT, '0.0.0.0', () => {
    logger.info(`🚀 QuickMarket Backend running at http://0.0.0.0:${env.PORT}`);
  });
};

process.on('unhandledRejection', (reason) => {
  logger.error({ err: reason }, 'Unhandled promise rejection');
});

start();
