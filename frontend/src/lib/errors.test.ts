import { describe, it, expect } from 'vitest';
import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';
import { getErrorMessage } from './errors';

const axiosErrorWith = (status: number, data: unknown) => {
  const config = { headers: new AxiosHeaders() };
  const response = { status, data, statusText: '', headers: {}, config } as AxiosResponse;
  return new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config, null, response);
};

describe('getErrorMessage', () => {
  it('lee { message } de la respuesta de la API', () => {
    expect(getErrorMessage(axiosErrorWith(400, { message: 'Stock insuficiente' }))).toBe('Stock insuficiente');
  });

  it('lee { error } como en las respuestas 401 del backend', () => {
    expect(getErrorMessage(axiosErrorWith(401, { error: 'Token inválido o expirado' })))
      .toBe('Token inválido o expirado');
  });

  it('agrega el primer detalle de validación con el nombre del campo en español', () => {
    const err = axiosErrorWith(400, {
      error: 'Validación de entrada inválida',
      details: [{ path: 'password', message: 'debe tener al menos 8 caracteres' }, { path: 'email', message: 'correo inválido' }],
    });
    expect(getErrorMessage(err)).toBe('Validación de entrada inválida: contraseña: debe tener al menos 8 caracteres');
  });

  it('usa la ruta tal cual si el campo no tiene nombre conocido', () => {
    const err = axiosErrorWith(400, { error: 'Validación de entrada inválida', details: [{ path: 'items.0.quantity', message: 'debe ser mayor que 0' }] });
    expect(getErrorMessage(err)).toBe('Validación de entrada inválida: productos: debe ser mayor que 0');
  });

  it('usa el código de estado si la respuesta no trae mensaje', () => {
    expect(getErrorMessage(axiosErrorWith(502, '<html>Bad gateway</html>'))).toBe('Error del servidor (502)');
  });

  it('indica error de conexión si no hubo respuesta', () => {
    expect(getErrorMessage(new AxiosError('Network Error', 'ERR_NETWORK'))).toBe('Error de conexión con el servidor');
  });

  it('lee el message de los errores de Supabase, que son objetos planos', () => {
    expect(getErrorMessage({ message: 'duplicate key value', code: '23505' })).toBe('duplicate key value');
  });

  it('lee el message de un Error', () => {
    expect(getErrorMessage(new Error('boom'))).toBe('boom');
  });

  it('usa el mensaje por defecto para valores desconocidos', () => {
    expect(getErrorMessage(null, 'Falló')).toBe('Falló');
    expect(getErrorMessage({ message: '' }, 'Falló')).toBe('Falló');
  });
});
