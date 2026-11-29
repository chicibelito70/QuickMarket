import type { NextFunction, Request, RequestHandler, Response } from 'express';

/**
 * Express 4 no captura los rechazos de funciones async.
 * Este envoltorio pasa cualquier error a `next` para que llegue al error handler.
 */
export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req, res, next).catch(next);
  };
