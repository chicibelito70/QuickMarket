import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios';

const getSession = vi.fn();

vi.mock('./supabase', () => ({
  supabase: { auth: { getSession: () => getSession() } },
}));

vi.mock('./config', () => ({ API_URL: 'http://api.test' }));

const { api } = await import('./api');

/** Adapter falso: no hace red y devuelve la configuración que recibió. */
const captureAdapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) =>
  ({ data: config, status: 200, statusText: 'OK', headers: {}, config }) as AxiosResponse;

const sendRequest = async () => {
  const res = await api.get<InternalAxiosRequestConfig>('/api/ping', { adapter: captureAdapter });
  return res.data;
};

describe('api client', () => {
  beforeEach(() => {
    getSession.mockReset();
  });

  it('agrega el Bearer token cuando hay sesión', async () => {
    getSession.mockResolvedValue({ data: { session: { access_token: 'abc.123' } } });

    const config = await sendRequest();

    expect(config.headers.get('Authorization')).toBe('Bearer abc.123');
  });

  it('no agrega Authorization cuando no hay sesión', async () => {
    getSession.mockResolvedValue({ data: { session: null } });

    const config = await sendRequest();

    expect(config.headers.has('Authorization')).toBe(false);
  });

  it('usa la URL base configurada', async () => {
    getSession.mockResolvedValue({ data: { session: null } });

    const config = await sendRequest();

    expect(config.baseURL).toBe('http://api.test');
    expect(config.url).toBe('/api/ping');
  });
});
