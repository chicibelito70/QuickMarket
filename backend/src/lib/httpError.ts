/**
 * Error con código HTTP y un mensaje pensado para el cliente.
 * El error handler devuelve `message` tal cual; cualquier otro error se responde
 * con un mensaje genérico y el detalle solo va al log.
 */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    /** Error original, solo para el log. Nunca se envía al cliente. */
    public readonly detail?: unknown,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export const badRequest = (message: string) => new HttpError(400, message);
export const unauthorized = (message = 'No autenticado') => new HttpError(401, message);
export const notFound = (message = 'Recurso no encontrado') => new HttpError(404, message);
export const conflict = (message: string, detail?: unknown) => new HttpError(409, message, detail);
