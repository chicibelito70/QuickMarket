/**
 * Error con código HTTP y un mensaje pensado para el cliente.
 * El error handler devuelve `message` (y `details`, si hay) tal cual; cualquier otro
 * error se responde con un mensaje genérico y el detalle solo va al log.
 */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    /** Error original, solo para el log. Nunca se envía al cliente. */
    public readonly detail?: unknown,
    /** Información segura para el cliente, por ejemplo los campos inválidos. */
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export const badRequest = (message: string, details?: unknown) => new HttpError(400, message, undefined, details);
export const unauthorized = (message = 'No autenticado') => new HttpError(401, message);
export const forbidden = (message = 'No tiene permisos para realizar esta acción') => new HttpError(403, message);
export const notFound = (message = 'Recurso no encontrado') => new HttpError(404, message);
export const conflict = (message: string, detail?: unknown) => new HttpError(409, message, detail);
