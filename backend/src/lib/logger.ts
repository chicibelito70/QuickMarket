import pino from 'pino';

const nodeEnv = process.env.NODE_ENV ?? 'development';
const defaultLevel = nodeEnv === 'test' ? 'silent' : nodeEnv === 'production' ? 'info' : 'debug';

/**
 * Logger de la aplicación. En desarrollo usa pino-pretty (dependencia de desarrollo);
 * en producción escribe JSON a stdout.
 */
export const logger = pino({
  level: process.env.LOG_LEVEL ?? defaultLevel,
  redact: {
    paths: ['req.headers.authorization', 'req.headers.cookie', 'password', '*.password'],
    censor: '[REDACTED]',
  },
  ...(nodeEnv === 'development'
    ? { transport: { target: 'pino-pretty', options: { colorize: true, translateTime: 'SYS:HH:MM:ss' } } }
    : {}),
});
