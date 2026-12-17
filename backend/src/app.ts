import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import salesRoutes from './routes/salesRoutes';
import employeesRoutes from './routes/employeesRoutes';
import cashRoutes from './routes/cashRoutes';
import purchasesRoutes from './routes/purchasesRoutes';
import settingsRoutes from './routes/settingsRoutes';
import { requestLogger } from './middleware/requestLogger';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { buildCorsOptions, DEFAULT_RATE_LIMITS, parseOrigins, type RateLimits } from './config/security';

export interface AppOptions {
  /** Orígenes permitidos por CORS. Vacío = cualquiera (solo desarrollo). */
  corsOrigins?: string[];
  rateLimits?: Partial<RateLimits>;
  /** Proxies delante del servidor (Express `trust proxy`). */
  trustProxy?: number;
}

const tooManyRequests = (message: string) => ({ error: message });

/** Crea la app de Express sin abrir el puerto (así se puede probar con supertest). */
export const createApp = (options: AppOptions = {}) => {
  const corsOrigins = options.corsOrigins ?? parseOrigins(process.env.CORS_ORIGINS);
  const limits = { ...DEFAULT_RATE_LIMITS, ...options.rateLimits };
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', options.trustProxy ?? Number(process.env.TRUST_PROXY ?? 0));
  app.use(requestLogger);
  // Es una API JSON: no sirve HTML, scripts ni estilos, así que la CSP lo bloquea todo
  // y prohíbe incrustarla en frames. HSTS solo tiene efecto detrás de HTTPS.
  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'none'"],
      },
    },
    crossOriginResourcePolicy: { policy: 'same-site' },
    referrerPolicy: { policy: 'no-referrer' },
  }));
  app.use(cors(buildCorsOptions(corsOrigins)));
  app.use(express.json({ limit: '100kb' }));

  app.get('/', (_req, res) => {
    res.send('QuickMarket API is running. Health check at /health');
  });

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // Límite general por IP para toda la API; uno más estricto para crear/editar empleados.
  app.use('/api', rateLimit({
    windowMs: limits.windowMs,
    limit: limits.api,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: tooManyRequests('Demasiadas peticiones. Intenta de nuevo en unos minutos.'),
  }));
  const sensitiveLimiter = rateLimit({
    windowMs: limits.windowMs,
    limit: limits.sensitive,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: req => req.method === 'GET' || req.method === 'OPTIONS',
    message: tooManyRequests('Demasiados intentos. Intenta de nuevo en unos minutos.'),
  });

  app.use('/api/sales', salesRoutes);
  app.use('/api/employees', sensitiveLimiter, employeesRoutes);
  app.use('/api/cash', cashRoutes);
  app.use('/api/purchases', purchasesRoutes);
  app.use('/api/settings', settingsRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
